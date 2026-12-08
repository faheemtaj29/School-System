import { z } from "zod";
import { dbConnect } from "@/backend/config/database";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { canSeeStudent } from "@/backend/lib/portal";
import { KnowledgeDoc } from "@/backend/models/Chat";
import { ClassModel } from "@/backend/models/Class";
import { VisualLesson } from "@/backend/models/ELearning";
import { Homework, HomeworkSubmission } from "@/backend/models/Homework";
import { LearningProgress } from "@/backend/models/LearningProgress";
import { Student } from "@/backend/models/Student";
import { buildJourney, validTimeZone, type JourneyProgress } from "@/lib/learningJourney";

const query = z.object({ studentId: z.string().regex(/^[a-f0-9]{24}$/i), tz: z.string().max(60).optional() });

/** Read-only learner journey: lesson, typing, reading, tracing and game records for one student. */
export async function GET(req: Request) {
  const { session, error } = await requireAuth(["admin", "staff", "teacher", "student", "parent"]);
  if (error) return error;
  try {
    const params = query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!params.success) return jsonError("Choose a student");
    await dbConnect();
    if (!await canSeeStudent(session!, params.data.studentId)) return jsonError("Student not found", 404);
    const student = await Student.findById(params.data.studentId).select("firstName lastName admissionNo classId learnerType").lean<{ firstName: string; lastName?: string; admissionNo?: string; classId?: unknown; learnerType?: string } | null>();
    if (!student) return jsonError("Student not found", 404);
    const name = [student.firstName, student.lastName].filter(Boolean).join(" ");
    const cls = student.classId
      ? await ClassModel.findById(student.classId).select("name section subjects").populate("subjects", "name").lean<{ _id: unknown; name: string; section?: string; subjects: { _id: unknown; name: string }[] } | null>()
      : null;
    if (!cls) {
      return jsonOk({ student: { id: params.data.studentId, name, admissionNo: student.admissionNo, className: "", external: student.learnerType === "external" }, journey: buildJourney({ progress: [], resources: [], subjects: [] }) });
    }
    const scope = { classId: cls._id, subjectId: { $in: cls.subjects.map((subject) => subject._id) } };
    const [lessons, docs, progress] = await Promise.all([
      VisualLesson.find({ ...scope, status: "published" }).select("subjectId topic interactive.reading").lean<{ _id: unknown; subjectId: unknown; topic: string; interactive?: { reading?: string[] } }[]>(),
      KnowledgeDoc.find({ ...scope, published: true }).select("subjectId title").lean<{ _id: unknown; subjectId: unknown; title: string }[]>(),
      LearningProgress.find({ studentId: params.data.studentId, classId: cls._id }).select("resourceId subjectId status completedAt updatedAt quiz.correct activity").lean<JourneyProgress[]>(),
    ]);
    const journey = buildJourney({
      timeZone: validTimeZone(params.data.tz),
      subjects: cls.subjects.map((subject) => ({ id: String(subject._id), name: subject.name })),
      resources: [
        ...lessons.map((lesson) => ({ id: String(lesson._id), subjectId: String(lesson.subjectId), title: lesson.topic, readingPages: lesson.interactive?.reading?.length ?? 0 })),
        ...docs.map((doc) => ({ id: String(doc._id), subjectId: String(doc.subjectId), title: doc.title })),
      ],
      progress: progress.map((row) => ({ ...row, resourceId: String(row.resourceId), subjectId: String(row.subjectId) })),
    });
    // Homework completion, read from Homework & Diary: tasks set in the last 90 days for this class against this student's hand-ins.
    const since = new Date(Date.now() - 90 * 86400000);
    const tasks = await Homework.find({ kind: "homework", classId: cls._id, assignedDate: { $gte: since } }).select("_id").lean<{ _id: unknown }[]>();
    const handedIn = tasks.length ? await HomeworkSubmission.countDocuments({ studentId: params.data.studentId, homeworkId: { $in: tasks.map((task) => task._id) } }) : 0;
    return jsonOk({
      homework: { assigned: tasks.length, submitted: handedIn },
      student: { id: params.data.studentId, name, admissionNo: student.admissionNo, className: [cls.name, cls.section].filter(Boolean).join(" "), external: student.learnerType === "external" },
      journey,
    });
  } catch (cause) {
    return fromServiceError(cause);
  }
}
