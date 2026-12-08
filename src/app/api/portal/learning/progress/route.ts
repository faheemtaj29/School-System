import { z } from "zod";
import { dbConnect } from "@/backend/config/database";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { resolveStudent } from "@/backend/lib/portal";
import { KnowledgeDoc } from "@/backend/models/Chat";
import { VisualLesson } from "@/backend/models/ELearning";
import { LearningProgress } from "@/backend/models/LearningProgress";
import { ClassModel } from "@/backend/models/Class";
import { lessonQuestions } from "@/lib/lessonQuiz";

const resourceId = z.string().regex(/^[a-f0-9]{24}$/i);
const body = z.union([
  z.object({ resourceId, answers: z.array(z.string().max(120)).min(1).max(10) }),
  z.object({
    resourceId,
    activity: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("typing"), accuracy: z.number().int().min(0).max(100), wpm: z.number().int().min(0).max(300) }),
      z.object({ kind: z.literal("reading"), pagesRead: z.number().int().min(1).max(20) }),
      z.object({ kind: z.literal("tracing") }),
      z.object({ kind: z.literal("game"), won: z.boolean() }),
    ]),
  }),
  z.object({ resourceId, completed: z.boolean() }),
]);
export async function POST(req: Request) {
  const { session, error } = await requireAuth(["student"]);
  if (error) return error;
  try {
    const input = body.safeParse(await req.json());
    if (!input.success) return jsonError("Invalid learning progress update");
    await dbConnect();
    const student = await resolveStudent(session!);
    if (!student?.classId) return jsonError("Your account has no class assignment", 400);
    if ("answers" in input.data) {
      const { answers } = input.data;
      const lesson = await VisualLesson.findOne({ _id: input.data.resourceId, classId: student.classId, status: "published" })
        .select("subjectId interactive updatedAt").lean<{ subjectId: unknown; interactive?: Parameters<typeof lessonQuestions>[0]; updatedAt: Date }>();
      if (!lesson || !await ClassModel.exists({ _id: student.classId, subjects: lesson.subjectId })) return jsonError("Learning resource not found", 404);
      const questions = lessonQuestions(lesson.interactive);
      if (!questions.length || answers.length !== questions.length || questions.some((question, index) => !question.choices.includes(answers[index]))) {
        return jsonError("The quiz changed or the attempt is incomplete. Reload the lesson.");
      }
      const correct = questions.map((question, index) => answers[index] === question.correctChoice);
      await LearningProgress.updateOne(
        { studentId: student._id, resourceId: input.data.resourceId },
        { $set: { classId: student.classId, subjectId: lesson.subjectId, quiz: { lessonUpdatedAt: lesson.updatedAt, correct } } },
        { upsert: true },
      );
      return jsonOk({ saved: true, correct });
    }
    if ("activity" in input.data) {
      const { activity } = input.data;
      const lesson = await VisualLesson.findOne({ _id: input.data.resourceId, classId: student.classId, status: "published" })
        .select("subjectId interactive").lean<{ subjectId: unknown; interactive?: { typing?: unknown[]; reading?: string[]; tracing?: boolean; memory?: boolean; matching?: unknown[] } }>();
      if (!lesson || !await ClassModel.exists({ _id: student.classId, subjects: lesson.subjectId })) return jsonError("Learning resource not found", 404);
      const now = new Date();
      const base = { classId: student.classId, subjectId: lesson.subjectId };
      let update: Record<string, unknown>;
      if (activity.kind === "typing") {
        if (!lesson.interactive?.typing?.length) return jsonError("This lesson has no typing practice");
        update = {
          $set: { ...base, "activity.typing.accuracy": activity.accuracy, "activity.typing.wpm": activity.wpm, "activity.typing.at": now },
          $max: { "activity.typing.bestAccuracy": activity.accuracy, "activity.typing.bestWpm": activity.wpm },
          $inc: { "activity.typing.attempts": 1 },
        };
      } else if (activity.kind === "reading") {
        if (!lesson.interactive?.reading?.length || activity.pagesRead > lesson.interactive.reading.length) return jsonError("This lesson has no reading pages");
        update = { $set: { ...base, "activity.reading.pagesRead": activity.pagesRead, "activity.reading.at": now } };
      } else if (activity.kind === "game") {
        if (!lesson.interactive?.memory || (lesson.interactive.matching?.length ?? 0) < 2) return jsonError("This lesson has no memory game");
        update = {
          $set: { ...base, "activity.games.at": now },
          $inc: { "activity.games.played": 1, "activity.games.won": activity.won ? 1 : 0 },
        };
      } else {
        if (!lesson.interactive?.tracing) return jsonError("This lesson has no tracing activity");
        update = { $set: { ...base, "activity.tracingAt": now } };
      }
      await LearningProgress.updateOne({ studentId: student._id, resourceId: input.data.resourceId }, update, { upsert: true });
      return jsonOk({ saved: true });
    }
    const resource = await KnowledgeDoc.findOne({ _id: input.data.resourceId, classId: student.classId, published: true }).select("subjectId").lean<{ subjectId?: unknown } | null>()
      || await VisualLesson.findOne({ _id: input.data.resourceId, classId: student.classId, status: "published" }).select("subjectId").lean<{ subjectId?: unknown } | null>();
    if (!resource?.subjectId) return jsonError("Learning resource not found", 404);
    const progress = await LearningProgress.findOneAndUpdate(
      { studentId: student._id, resourceId: input.data.resourceId },
      { $set: { classId: student.classId, subjectId: resource.subjectId, status: input.data.completed ? "completed" : "started", ...(input.data.completed ? { completedAt: new Date() } : {}) }, ...(input.data.completed ? {} : { $unset: { completedAt: "" } }), $setOnInsert: { startedAt: new Date() } },
      { upsert: true, new: true },
    ).lean();
    return jsonOk({ id: String(progress._id), status: progress.status });
  } catch (cause) { return fromServiceError(cause); }
}
