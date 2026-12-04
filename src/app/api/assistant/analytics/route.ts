import { dbConnect } from "@/backend/config/database";
import { requireAuth, jsonOk, fromServiceError } from "@/backend/lib/http";
import { AssistantAction, AssistantLog, KnowledgeDoc, KnowledgeChunk } from "@/backend/models/Chat";
import { assistantService } from "@/backend/services/assistant.service";
import { ClassModel } from "@/backend/models/Class";
import { Syllabus } from "@/backend/models/ELearning";
import { academicYearNow } from "@/backend/services/elearning.service";

/** Admin-only feedback loop for improving the school-owned assistant. */
export async function GET() {
  const { error } = await requireAuth(["admin"]);
  if (error) return error;
  try {
    await dbConnect();
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [total, answeredByAi, rules, failedCount, negativeCount, modelFailureCount, failed, negative, modelFailures, slow, requests, docs, actions] = await Promise.all([
      AssistantLog.countDocuments({ createdAt: { $gte: since } }),
      AssistantLog.countDocuments({ createdAt: { $gte: since }, mode: "ai", ok: true }),
      AssistantLog.countDocuments({ createdAt: { $gte: since }, mode: "rules", ok: true }),
      AssistantLog.countDocuments({ createdAt: { $gte: since }, $or: [{ skill: "fallback" }, { ok: false }] }),
      AssistantLog.countDocuments({ createdAt: { $gte: since }, helpful: false }),
      AssistantLog.countDocuments({ createdAt: { $gte: since }, aiAttempt: { $in: ["failed", "empty"] } }),
      AssistantLog.find({ createdAt: { $gte: since }, $or: [{ skill: "fallback" }, { ok: false }] }).select("question role createdAt skill").sort({ createdAt: -1 }).limit(20).lean(),
      AssistantLog.find({ createdAt: { $gte: since }, helpful: false }).select("question role createdAt skill").sort({ createdAt: -1 }).limit(20).lean(),
      AssistantLog.find({ createdAt: { $gte: since }, aiAttempt: { $in: ["failed", "empty"] } }).select("question role createdAt aiAttempt aiError").sort({ createdAt: -1 }).limit(20).lean(),
      AssistantLog.aggregate<{ avg: number }>([{ $match: { createdAt: { $gte: since }, ok: true } }, { $group: { _id: null, avg: { $avg: "$ms" } } }]),
      AssistantLog.aggregate<{ _id: string; count: number }>([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: "$skill", count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 10 }]),
      KnowledgeDoc.find().select("title fileName pages words audience classId subjectId published createdAt").sort({ createdAt: -1 }).limit(100).lean(),
      AssistantAction.find().select("actionId kind label requestedRole status expiresAt confirmedAt completedAt result error createdAt").sort({ createdAt: -1 }).limit(100).lean(),
    ]);
    const chunks = await KnowledgeChunk.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$docId", count: { $sum: 1 } } }]);
    const indexed = new Map(chunks.map((item) => [String(item._id), item.count]));
    // Curriculum intelligence is class-and-subject specific. A generic uploaded
    // document must never be mistaken for material that a student can use.
    const [classes, syllabi, curriculumDocs] = await Promise.all([
      ClassModel.find().select("name section subjects").populate("subjects", "name").lean<{ _id: unknown; name: string; section?: string; subjects: { _id: unknown; name: string }[] }[]>(),
      Syllabus.find().select("classId subjectId published academicYear").lean<{ classId: unknown; subjectId: unknown; published?: boolean; academicYear?: string }[]>(),
      KnowledgeDoc.find({ classId: { $exists: true, $ne: null }, subjectId: { $exists: true, $ne: null }, path: { $ne: "pending" } }).select("classId subjectId published").lean<{ classId: unknown; subjectId: unknown; published?: boolean }[]>(),
    ]);
    const currentYear = academicYearNow();
    const syllabusReady = new Set(syllabi.filter((item) => item.academicYear === currentYear && item.published).map((item) => `${item.classId}:${item.subjectId}`));
    const sourceCounts = new Map<string, { total: number; published: number }>();
    for (const doc of curriculumDocs) {
      const key = `${doc.classId}:${doc.subjectId}`;
      const prior = sourceCounts.get(key) || { total: 0, published: 0 };
      prior.total++;
      if (doc.published) prior.published++;
      sourceCounts.set(key, prior);
    }
    const curriculum = classes.flatMap((item) => (item.subjects || []).map((subject) => {
      const key = `${item._id}:${subject._id}`;
      const sources = sourceCounts.get(key) || { total: 0, published: 0 };
      return { className: `${item.name}${item.section ? `-${item.section}` : ""}`, subject: subject.name, syllabus: syllabusReady.has(key), sourceCount: sources.total, publishedSources: sources.published };
    })).sort((a, b) => Number(a.syllabus) - Number(b.syllabus) || a.className.localeCompare(b.className) || a.subject.localeCompare(b.subject));
    return jsonOk({
      status: await assistantService.status(),
      range: "Last 7 days",
      summary: { total, answeredByAi, rules, failed: failedCount, negative: negativeCount, modelFailures: modelFailureCount, avgMs: Math.round(slow[0]?.avg || 0) },
      unanswered: failed.map((item) => ({ question: item.question, role: item.role, at: item.createdAt })),
      negative: negative.map((item) => ({ question: item.question, role: item.role, at: item.createdAt, skill: item.skill })),
      modelFailures: modelFailures.map((item) => ({ question: item.question, role: item.role, at: item.createdAt, status: item.aiAttempt, error: item.aiError || "No usable model response" })),
      requests: requests.map((item) => ({ skill: item._id || "unclassified", count: item.count })),
      documents: docs.map((doc) => ({ id: String(doc._id), title: doc.title, pages: doc.pages || 0, words: doc.words || 0, chunks: indexed.get(String(doc._id)) || 0, audience: doc.audience, curriculum: Boolean(doc.classId && doc.subjectId), published: Boolean(doc.published), at: doc.createdAt })),
      curriculum: { year: currentYear, total: curriculum.length, ready: curriculum.filter((item) => item.syllabus && item.publishedSources > 0).length, rows: curriculum },
      actions: actions.map((action) => ({ id: action.actionId, kind: action.kind, label: action.label, role: action.requestedRole, status: action.status, expiresAt: action.expiresAt, confirmedAt: action.confirmedAt, completedAt: action.completedAt, result: action.result, error: action.error, at: action.createdAt })),
    });
  } catch (cause) {
    return fromServiceError(cause);
  }
}
