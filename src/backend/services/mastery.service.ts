/**
 * Topic mastery, class heat map and parent weekly summary. Built only from data the
 * system already stores (quiz attempts, enrolments, attendance); the rules live in
 * src/lib/mastery.mjs so they can be tested without a database.
 */
import { dbConnect } from "@/backend/config/database";
import { Course, Enrollment, Quiz, QuizAttempt } from "@/backend/models/ELearning";
import { Attendance } from "@/backend/models/Attendance";
import { Student } from "@/backend/models/Student";
import { ClassModel } from "@/backend/models/Class";
import { buildHeatMap, summarizeAttempts, weeklySummary } from "@/lib/mastery.mjs";

const weekMs = 7 * 24 * 60 * 60 * 1000;

type AttemptRow = { quizId: unknown; studentId: unknown; percent: number; passed?: boolean; submittedAt: Date };

export const masteryService = {
  /** One student: a mastery level for each quiz they have attempted. */
  async forStudent(studentId: string) {
    await dbConnect();
    const attempts = (await QuizAttempt.find({ studentId }).select("quizId percent submittedAt").lean()) as AttemptRow[];
    const quizIds = [...new Set(attempts.map((a) => String(a.quizId)))];
    const quizzes = await Quiz.find({ _id: { $in: quizIds } }).select("title courseId").populate("courseId", "title code").lean();
    const topics = quizzes.map((quiz: { _id: unknown; title: string; courseId?: { title?: string; code?: string } | null }) => ({
      quizId: String(quiz._id),
      title: quiz.title,
      course: quiz.courseId?.title ?? "",
      ...summarizeAttempts(attempts.filter((a) => String(a.quizId) === String(quiz._id))),
    }));
    topics.sort((a: { level: string }, b: { level: string }) => a.level.localeCompare(b.level));
    return { studentId, topics };
  },

  /** One course: every enrolled student against every quiz, plus the weakest quizzes. */
  async forCourse(courseId: string) {
    await dbConnect();
    const course = await Course.findById(courseId).select("title code").lean();
    if (!course) return null;
    const quizzes = await Quiz.find({ courseId, active: true }).select("title").lean();
    const enrollments = await Enrollment.find({ courseId, status: { $in: ["active", "completed"] } }).select("studentId").lean();
    const students = await Student.find({ _id: { $in: enrollments.map((e: { studentId: unknown }) => e.studentId) } })
      .select("firstName lastName admissionNo")
      .lean();
    const attempts = (await QuizAttempt.find({
      quizId: { $in: quizzes.map((q: { _id: unknown }) => q._id) },
      studentId: { $in: students.map((s: { _id: unknown }) => s._id) },
    }).select("quizId studentId percent submittedAt").lean()) as AttemptRow[];
    const map = buildHeatMap(
      quizzes.map((q: { _id: unknown; title: string }) => ({ id: String(q._id), title: q.title })),
      students.map((s: { _id: unknown; firstName: string; lastName: string }) => ({ id: String(s._id), name: `${s.firstName} ${s.lastName}` })),
      attempts.map((a) => ({ ...a, quizId: String(a.quizId), studentId: String(a.studentId) })),
    );
    const weakest = [...map.topics]
      .filter((t: { studentsStarted: number }) => t.studentsStarted > 0)
      .sort((a: { weakShare: number }, b: { weakShare: number }) => b.weakShare - a.weakShare)
      .slice(0, 5);
    return { course: { id: String(course._id), title: course.title, code: course.code }, ...map, weakest };
  },

  /** A child's last seven days, ready to show or send to a parent. */
  async weekly(studentId: string, now = new Date()) {
    await dbConnect();
    const since = new Date(now.getTime() - weekMs);
    const student = await Student.findById(studentId).select("firstName lastName classId").lean();
    if (!student) return null;
    const attempts = (await QuizAttempt.find({ studentId, submittedAt: { $gte: since, $lte: now } })
      .select("percent passed submittedAt").lean()) as AttemptRow[];
    const sheets = student.classId
      ? await Attendance.find({ classId: student.classId, date: { $gte: since, $lte: now } }).select("records").lean()
      : [];
    const statuses: string[] = [];
    for (const sheet of sheets as { records: { studentId: unknown; status: string }[] }[]) {
      const record = sheet.records.find((r) => String(r.studentId) === String(studentId));
      if (record) statuses.push(record.status);
    }
    const className = student.classId ? (await ClassModel.findById(student.classId).select("name section").lean())?.name ?? "" : "";
    return {
      student: { id: String(student._id), name: `${student.firstName} ${student.lastName}`, className },
      from: since.toISOString(),
      to: now.toISOString(),
      ...weeklySummary(attempts, statuses),
    };
  },
};
