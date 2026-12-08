import { z } from "zod";
import { Types } from "mongoose";
import { dbConnect } from "@/backend/config/database";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { resolveTeacher } from "@/backend/lib/portal";
import { ClassModel } from "@/backend/models/Class";
import { VisualLesson } from "@/backend/models/ELearning";
import { Student } from "@/backend/models/Student";
import { LearningProgress } from "@/backend/models/LearningProgress";
import { lessonQuestions } from "@/lib/lessonQuiz";

const id = z.string().regex(/^[a-f0-9]{24}$/i);
const question = z.object({
  prompt: z.string().trim().min(1).max(500),
  choices: z.array(z.string().trim().min(1).max(120)).min(2).max(6),
  correctChoice: z.string().trim().min(1).max(120),
}).refine(
  ({ choices, correctChoice }) => new Set(choices).size === choices.length && choices.includes(correctChoice),
  "Use distinct choices and select a correct answer from the list",
);
const mediaUrl = z.string().trim().max(2000).refine(
  (value) => value === "" || /^https?:\/\//i.test(value) || value.startsWith("/api/uploads/files/"),
  "Use an http(s) link or an uploaded file",
);
const flashcard = z.object({ front: z.string().trim().min(1).max(300), back: z.string().trim().min(1).max(1000) });
const matchPair = z.object({ left: z.string().trim().min(1).max(300), right: z.string().trim().min(1).max(300) });
const bodySchema = z.object({
  id: id.optional(), classId: id, subjectId: id, unit: z.string().max(200).optional(), topic: z.string().min(2).max(200),
  ageBand: z.enum(["early", "primary", "middle", "senior"]), language: z.enum(["english", "urdu", "bilingual"]),
  summary: z.string().min(10).max(4000), videoUrl: mediaUrl.optional(), visualUrl: mediaUrl.optional(), audioUrl: mediaUrl.optional(),
  transcript: z.string().max(12000).optional(), practice: z.array(z.object({ prompt: z.string().min(1).max(1000), answer: z.string().max(1000).optional() })).max(15), status: z.enum(["draft", "published"]),
  interactive: z.object({
    symbol: z.string().max(40), word: z.string().max(120), sentence: z.string().max(500).optional(), spelling: z.string().max(200).optional(), prompt: z.string().max(500).optional(), choices: z.array(z.string().max(120)).max(6).optional(), correctChoice: z.string().max(120).optional(), additionalQuestions: z.array(question).max(9).optional(),
    flashcards: z.array(flashcard).max(20).refine(cards => new Set(cards.map((card) => card.front.toLowerCase())).size === cards.length, "Use each flashcard front once").optional(),
    matching: z.array(matchPair).max(12).refine(pairs => new Set(pairs.map((pair) => pair.left.toLowerCase())).size === pairs.length && new Set(pairs.map((pair) => pair.right.toLowerCase())).size === pairs.length, "Use each matching item once").optional(),
    typing: z.array(z.object({ target: z.string().trim().min(1).max(200), hint: z.string().trim().max(120).optional() })).max(10).optional(),
    reading: z.array(z.string().trim().min(1).max(2000)).max(20).optional(),
    rhyme: z.object({ title: z.string().trim().min(1).max(120), lines: z.array(z.string().trim().min(1).max(200)).min(1).max(40) }).optional(),
    tracing: z.boolean().optional(),
    memory: z.boolean().optional(),
  }).optional(),
});
async function allowed(session: NonNullable<Awaited<ReturnType<typeof requireAuth>>["session"]>, classId: string, subjectId: string) {
  if (session.role === "admin") return true;
  const teacher = await resolveTeacher(session);
  return Boolean(teacher?.classes?.some((item: unknown) => String(item) === classId) && teacher.subjects?.some((item: unknown) => String(item) === subjectId));
}
export async function GET(req: Request) {
  const { session, error } = await requireAuth(["admin", "teacher"]); if (error) return error;
  const query = new URL(req.url).searchParams; const classId = query.get("classId"); const subjectId = query.get("subjectId");
  if (!id.safeParse(classId).success || !id.safeParse(subjectId).success) return jsonError("Choose class and subject");
  try { await dbConnect(); if (!await allowed(session!, classId!, subjectId!)) return jsonError("Class and subject are not assigned to you", 403);
    const progressId = query.get("progress");
    if (progressId) {
      if (!id.safeParse(progressId).success) return jsonError("Invalid lesson");
      const lesson = await VisualLesson.findOne({ _id: progressId, classId, subjectId }).select("interactive updatedAt topic").lean();
      if (!lesson) return jsonError("Lesson not found", 404);
      const studentIds = await Student.find({ classId, status: "active" }).distinct("_id");
      const progress = await LearningProgress.find({ classId, subjectId, resourceId: progressId, studentId: { $in: studentIds } }).select("status quiz").lean();
      const questions = lessonQuestions(lesson.interactive);
      const attempts = progress.filter(row => row.quiz?.lessonUpdatedAt?.getTime() === lesson.updatedAt.getTime() && row.quiz?.correct?.length === questions.length);
      return jsonOk({
        topic: lesson.topic,
        students: studentIds.length,
        completed: progress.filter(row => row.status === "completed").length,
        attempted: attempts.length,
        questions: questions.map((item, index) => ({
          prompt: item.prompt,
          incorrect: attempts.filter(row => row.quiz?.correct?.[index] === false).length,
        })),
      });
    }
    const historyId = query.get("history");
    if (historyId) {
      if (!id.safeParse(historyId).success) return jsonError("Invalid lesson");
      const lesson = await VisualLesson.findOne({ _id: historyId, classId, subjectId }).select("revisions updatedAt").lean<{ revisions?: { changedAt: Date; changedBy?: unknown; snapshot?: { topic?: string; status?: string } }[]; updatedAt: Date } | null>();
      if (!lesson) return jsonError("Lesson not found", 404);
      return jsonOk({ history: (lesson.revisions || []).map((revision, index) => ({ index, changedAt: revision.changedAt, changedBy: revision.changedBy ? String(revision.changedBy) : null, topic: revision.snapshot?.topic || "Lesson", status: revision.snapshot?.status || "draft" })).reverse(), updatedAt: lesson.updatedAt });
    }
    return jsonOk({ lessons: await VisualLesson.find({ classId, subjectId }).sort({ updatedAt: -1 }).lean() });
  } catch (cause) { return fromServiceError(cause); }
}
export async function POST(req: Request) {
  const { session, error } = await requireAuth(["admin", "teacher"]); if (error) return error;
  const raw = await req.json();
  const restore = z.object({ restoreId: id, revisionIndex: z.number().int().nonnegative(), classId: id, subjectId: id }).safeParse(raw);
  const parsed = bodySchema.safeParse(raw); if (!restore.success && !parsed.success) return jsonError("Check lesson fields and video links");
  try { await dbConnect();
    if (restore.success) {
      if (!await allowed(session!, restore.data.classId, restore.data.subjectId)) return jsonError("Class and subject are not assigned to you", 403);
      const current = await VisualLesson.findOne({ _id: restore.data.restoreId, classId: restore.data.classId, subjectId: restore.data.subjectId });
      const snapshot = current?.revisions?.[restore.data.revisionIndex]?.snapshot;
      if (!current || !snapshot) return jsonError("Previous version not found", 404);
      const { revisions: previousRevisions, ...previousContent } = current.toObject();
      const { _id: _snapshotId, revisions: _oldRevisions, classId: _class, subjectId: _subject, createdBy: _owner, updatedAt: _updated, createdAt: _created, __v: _version, ...restoredContent } = snapshot;
      current.set(restoredContent);
      current.revisions = [...(previousRevisions || []), { changedAt: new Date(), changedBy: new Types.ObjectId(session!.id), snapshot: previousContent }];
      await current.save(); return jsonOk({ restored: true });
    }
    if (!parsed.success) return jsonError("Check lesson fields and video links");
    if (!await allowed(session!, parsed.data.classId, parsed.data.subjectId)) return jsonError("Class and subject are not assigned to you", 403);
    if (!await ClassModel.exists({ _id: parsed.data.classId, subjects: parsed.data.subjectId })) return jsonError("Subject is not assigned to this class");
    const { id: lessonId, classId, subjectId, ...fields } = parsed.data;
    const edited = { ...fields, videoUrl: fields.videoUrl || null, visualUrl: fields.visualUrl || null, audioUrl: fields.audioUrl || null, interactive: fields.interactive ?? null };
    const literalFields = Object.fromEntries(Object.entries(edited).map(([key, value]) => [key, { $literal: value }]));
    const lesson = lessonId
      ? await VisualLesson.findOneAndUpdate(
        { _id: lessonId, classId, subjectId, ...(session!.role === "admin" ? {} : { createdBy: session!.id }) },
        [
          { $set: { revisions: { $concatArrays: [{ $ifNull: ["$revisions", []] }, [{
            changedAt: "$$NOW", changedBy: new Types.ObjectId(session!.id),
            snapshot: { $arrayToObject: { $filter: { input: { $objectToArray: "$$ROOT" }, cond: { $ne: ["$$this.k", "revisions"] } } } },
          }]] } } },
          { $set: literalFields },
        ],
        { returnDocument: "after", updatePipeline: true },
      )
      : await VisualLesson.create({ ...fields, classId, subjectId, createdBy: session!.id });
    return lesson ? jsonOk({ lesson }) : jsonError("Lesson was not found", 404);
  } catch (cause) { return fromServiceError(cause); }
}

/** Remove one lesson. Administrators can remove any lesson; a teacher only their own, for a class and subject assigned to them. */
export async function DELETE(req: Request) {
  const { session, error } = await requireAuth(["admin", "teacher"]); if (error) return error;
  const query = new URL(req.url).searchParams;
  const check = z.object({ id, classId: id, subjectId: id }).safeParse({ id: query.get("id"), classId: query.get("classId"), subjectId: query.get("subjectId") });
  if (!check.success) return jsonError("Invalid lesson");
  try {
    await dbConnect();
    if (!await allowed(session!, check.data.classId, check.data.subjectId)) return jsonError("Class and subject are not assigned to you", 403);
    const removed = await VisualLesson.findOneAndDelete({ _id: check.data.id, classId: check.data.classId, subjectId: check.data.subjectId, ...(session!.role === "admin" ? {} : { createdBy: session!.id }) });
    if (!removed) return jsonError("Lesson was not found", 404);
    await LearningProgress.deleteMany({ resourceId: check.data.id }).catch(() => undefined);
    return jsonOk({ deleted: true });
  } catch (cause) { return fromServiceError(cause); }
}
