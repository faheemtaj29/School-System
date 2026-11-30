import { z } from "zod";
import { dbConnect } from "@/backend/config/database";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { resolveTeacher } from "@/backend/lib/portal";
import { ClassModel } from "@/backend/models/Class";
import { VisualLesson } from "@/backend/models/ELearning";

const id = z.string().regex(/^[a-f0-9]{24}$/i);
const bodySchema = z.object({
  id: id.optional(), classId: id, subjectId: id, unit: z.string().max(200).optional(), topic: z.string().min(2).max(200),
  ageBand: z.enum(["early", "primary", "middle", "senior"]), language: z.enum(["english", "urdu", "bilingual"]),
  summary: z.string().min(10).max(4000), videoUrl: z.string().url().max(2000).optional().or(z.literal("")), visualUrl: z.string().url().max(2000).optional().or(z.literal("")),
  transcript: z.string().max(12000).optional(), practice: z.array(z.object({ prompt: z.string().min(1).max(1000), answer: z.string().max(1000).optional() })).max(15), status: z.enum(["draft", "published"]),
  interactive: z.object({ symbol: z.string().max(40), word: z.string().max(120), sentence: z.string().max(500).optional(), spelling: z.string().max(200).optional(), prompt: z.string().max(500).optional(), choices: z.array(z.string().max(120)).max(6).optional(), correctChoice: z.string().max(120).optional() }).optional(),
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
      current.revisions = [...(current.revisions || []), { changedAt: new Date(), changedBy: session!.id as never, snapshot: current.toObject() }];
      current.set(snapshot); await current.save(); return jsonOk({ restored: true });
    }
    if (!parsed.success) return jsonError("Check lesson fields and video links");
    if (!await allowed(session!, parsed.data.classId, parsed.data.subjectId)) return jsonError("Class and subject are not assigned to you", 403);
    if (!await ClassModel.exists({ _id: parsed.data.classId, subjects: parsed.data.subjectId })) return jsonError("Subject is not assigned to this class");
    const fields = { ...parsed.data, videoUrl: parsed.data.videoUrl || undefined, visualUrl: parsed.data.visualUrl || undefined, createdBy: session!.id };
    const lesson = parsed.data.id
      ? await VisualLesson.findOneAndUpdate(
        { _id: parsed.data.id, ...(session!.role === "admin" ? {} : { createdBy: session!.id }) },
        [{ $set: { revisions: { $concatArrays: [{ $ifNull: ["$revisions", []] }, [{ changedAt: "$$NOW", changedBy: session!.id, snapshot: "$$ROOT" }]] } } }, { $set: fields }],
        { new: true },
      )
      : await VisualLesson.create(fields);
    return lesson ? jsonOk({ lesson }) : jsonError("Lesson was not found", 404);
  } catch (cause) { return fromServiceError(cause); }
}
