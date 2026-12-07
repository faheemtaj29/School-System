import { dbConnect } from "@/backend/config/database";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { resolveChildren } from "@/backend/lib/portal";
import { KnowledgeDoc } from "@/backend/models/Chat";
import { ClassModel } from "@/backend/models/Class";
import { Syllabus, VisualLesson } from "@/backend/models/ELearning";
import { LearningProgress } from "@/backend/models/LearningProgress";
import { academicYearNow } from "@/backend/services/elearning.service";
import { homeworkService } from "@/backend/services/homework.service";
import { withoutAnswers, type InteractiveContent } from "@/lib/lessonQuiz";

export async function GET(req: Request) {
  const { session, error } = await requireAuth(["student", "parent"]);
  if (error) return error;
  try {
    await dbConnect();
    const child = (await resolveChildren(session!)).find((student) =>
      String(student._id) === new URL(req.url).searchParams.get("child")
    );
    if (!child) return jsonError("Student not found", 404);
    const [cls, assignments] = await Promise.all([
      child.classId ? ClassModel.findById(child.classId)
        .select("name section subjects").populate("subjects", "name")
        .lean<{ _id: unknown; name: string; section?: string; subjects: { _id: unknown; name: string }[] } | null>() : null,
      homeworkService.pendingAssignments(child),
    ]);
    if (!cls) return jsonOk({ className: "", assignments, subjects: [] });
    const scope = { classId: cls._id, subjectId: { $in: cls.subjects.map((subject) => subject._id) } };
    const [syllabuses, materials, visualLessons, progress] = await Promise.all([
      Syllabus.find({ ...scope, published: true, academicYear: academicYearNow() }).select("subjectId title units notes board textbook").lean(),
      KnowledgeDoc.find({ ...scope, published: true }).select("subjectId title pages").sort({ title: 1 }).lean(),
      VisualLesson.find({ ...scope, status: "published" }).select("subjectId unit topic ageBand language summary videoUrl visualUrl audioUrl transcript practice interactive").sort({ updatedAt: -1 }).lean(),
      LearningProgress.find({ studentId: child._id, classId: cls._id }).select("resourceId status").lean(),
    ]);
    const complete = new Set(progress.filter((item) => item.status === "completed").map((item) => String(item.resourceId)));
    return jsonOk({
      className: [cls.name, cls.section].filter(Boolean).join(" "),
      assignments,
      subjects: cls.subjects.map((subject) => ({
        id: String(subject._id), name: subject.name,
        syllabus: syllabuses.find((item) => String(item.subjectId) === String(subject._id)),
        visualLessons: visualLessons.filter((item) => String(item.subjectId) === String(subject._id)).map((item) => ({
          ...item,
          interactive: item.interactive
            ? (session!.role === "student" ? withoutAnswers(item.interactive as InteractiveContent) : item.interactive)
            : item.interactive,
          completed: complete.has(String(item._id)),
        })),
        materials: materials.filter((item) => String(item.subjectId) === String(subject._id)).map((item) => ({ ...item, completed: complete.has(String(item._id)) })),
      })),
    });
  } catch (cause) {
    return fromServiceError(cause);
  }
}
