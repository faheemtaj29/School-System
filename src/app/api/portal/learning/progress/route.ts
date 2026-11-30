import { z } from "zod";
import { dbConnect } from "@/backend/config/database";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { resolveStudent } from "@/backend/lib/portal";
import { KnowledgeDoc } from "@/backend/models/Chat";
import { VisualLesson } from "@/backend/models/ELearning";
import { LearningProgress } from "@/backend/models/LearningProgress";

const body = z.object({ resourceId: z.string().regex(/^[a-f0-9]{24}$/i), completed: z.boolean() });
export async function POST(req: Request) {
  const { session, error } = await requireAuth(["student"]);
  if (error) return error;
  try {
    const input = body.safeParse(await req.json());
    if (!input.success) return jsonError("Invalid learning progress update");
    await dbConnect();
    const student = await resolveStudent(session!);
    if (!student?.classId) return jsonError("Your account has no class assignment", 400);
    const resource = await KnowledgeDoc.findOne({ _id: input.data.resourceId, classId: student.classId, published: true }).select("subjectId").lean<{ subjectId?: unknown } | null>()
      || await VisualLesson.findOne({ _id: input.data.resourceId, classId: student.classId, status: "published" }).select("subjectId").lean<{ subjectId?: unknown } | null>();
    if (!resource?.subjectId) return jsonError("Learning resource not found", 404);
    const progress = await LearningProgress.findOneAndUpdate(
      { studentId: student._id, resourceId: input.data.resourceId },
      { $set: { classId: student.classId, subjectId: resource.subjectId, status: input.data.completed ? "completed" : "started", completedAt: input.data.completed ? new Date() : undefined }, $setOnInsert: { startedAt: new Date() } },
      { upsert: true, new: true },
    ).lean();
    return jsonOk({ id: String(progress._id), status: progress.status });
  } catch (cause) { return fromServiceError(cause); }
}
