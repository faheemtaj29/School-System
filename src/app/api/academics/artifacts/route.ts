import { z } from "zod";
import { dbConnect } from "@/backend/config/database";
import { jsonError, jsonOk, requireAuth, fromServiceError } from "@/backend/lib/http";
import { AcademicArtifact } from "@/backend/models/AcademicArtifact";
import { resolveTeacher } from "@/backend/lib/portal";
import type { SessionUser } from "@/backend/types";
import { ClassModel } from "@/backend/models/Class";
import { Student } from "@/backend/models/Student";
import { Exam } from "@/backend/models/Exam";
import { gradeOf } from "@/backend/lib/grading";

const id = z.string().regex(/^[a-f0-9]{24}$/i);
const text = z.string().max(5000);
const lines = z.array(text).max(100);
const count = z.number().int().nonnegative();
const scope = z.object({ classId: id, subjectId: id });
const record = scope.extend({ id: id.optional() }).and(z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("lesson"),
    content: z.object({
      topic: text.trim().min(1), className: text, subject: text, minutes: count,
      unit: text, objectives: lines, materials: lines, assessment: lines,
      answers: lines, homework: text, differentiation: text,
      steps: z.array(z.object({ min: count, title: text, detail: text })).max(100),
    }),
  }),
  z.object({
    kind: z.literal("paper"),
    content: z.object({
      school: text, className: text, subject: text, term: text, minutes: count,
      totalMarks: count, seed: z.number(), fromBank: count, generated: count,
      sections: z.array(z.object({
        title: text, instructions: text,
        questions: z.array(z.object({
          text, options: lines.optional(), answer: text.optional(), marks: count, source: text,
        })).max(200),
      })).max(10),
    }),
  }),
]));

async function assigned(session: SessionUser, classId: string, subjectId: string) {
  if (session.role === "admin") return true;
  const teacher = await resolveTeacher(session);
  return Boolean(teacher?.classes?.some((id: unknown) => String(id) === classId) &&
    teacher.subjects?.some((id: unknown) => String(id) === subjectId));
}

export async function GET(req: Request) {
  const { session, error } = await requireAuth(["admin", "teacher"]);
  if (error) return error;
  const parsed = scope.extend({ kind: z.enum(["lesson", "paper"]) }).safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return jsonError("Select a class and subject");
  try {
    await dbConnect();
    if (!await assigned(session!, parsed.data.classId, parsed.data.subjectId)) return jsonError("Class and subject are not assigned to you", 403);
    const paperId = new URL(req.url).searchParams.get("attempts");
    if (paperId) {
      if (!id.safeParse(paperId).success) return jsonError("Invalid paper");
      const paper = await AcademicArtifact.exists({ ...parsed.data, kind: "paper", ...(session!.role === "admin" ? {} : { ownerId: session!.id }), _id: paperId });
      if (!paper) return jsonError("Paper not found", 404);
      const attempts = await AcademicArtifact.db.collection<{ studentId: string; answers: string[]; submittedAt: Date; obtainedMarks?: number; autoMarkedTotal?: number; pendingReview?: number; manualMarks?: number; finalMarks?: number; reviewNote?: string; checkedScript?: { name: string; size: number; uploadedAt: Date } }>("academicPaperAttempts").find({ paperId }, { projection: { studentId: 1, answers: 1, submittedAt: 1, obtainedMarks: 1, autoMarkedTotal: 1, pendingReview: 1, manualMarks: 1, finalMarks: 1, reviewNote: 1, checkedScript: 1 } }).sort({ submittedAt: -1 }).limit(100).toArray();
      const students = await Student.find({ _id: { $in: attempts.map((attempt) => attempt.studentId) } }).select("firstName lastName admissionNo rollNumber").lean();
      const names = new Map(students.map((student) => [String(student._id), `${student.firstName} ${student.lastName || ""}`.trim() + ` (${student.admissionNo})`]));
      return jsonOk({ attempts: attempts.map((attempt) => ({ ...attempt, studentName: names.get(String(attempt.studentId)) || "Student" })) });
    }
    const insightId = new URL(req.url).searchParams.get("insights");
    if (insightId) {
      if (!id.safeParse(insightId).success) return jsonError("Invalid paper");
      const paper = await AcademicArtifact.findOne({ ...parsed.data, kind: "paper", ...(session!.role === "admin" ? {} : { ownerId: session!.id }), _id: insightId }).select("title content.sections").lean<{ title: string; content: { sections: { title: string; questions: { text: string; options?: string[]; answer?: string; marks: number }[] }[] } } | null>();
      if (!paper) return jsonError("Paper not found", 404);
      const attempts = await AcademicArtifact.db.collection<{ answers?: string[]; status?: string }>("academicPaperAttempts").find({ paperId: insightId, status: { $in: ["submitted", "reviewed"] } }, { projection: { answers: 1 } }).toArray();
      const normalize = (value: string) => value.trim().toLowerCase();
      let cursor = 0;
      const questions = paper.content.sections.flatMap((section) => section.questions.map((question) => ({ ...question, section: section.title, index: cursor++ })));
      const objective = questions.filter((question) => question.answer && question.options?.some((option) => normalize(option) === normalize(question.answer!))).map((question) => {
        const correct = attempts.filter((attempt) => normalize(String(attempt.answers?.[question.index] || "")) === normalize(question.answer!)).length;
        const percent = attempts.length ? Math.round((correct / attempts.length) * 100) : 0;
        return { section: question.section, question: question.text, marks: question.marks, correct, attempts: attempts.length, percent, reteach: attempts.length > 0 && percent < 60 };
      });
      return jsonOk({ title: paper.title, submitted: attempts.length, objective, weakTopics: objective.filter((question) => question.reteach) });
    }
    const records = await AcademicArtifact.find({ ...parsed.data, ownerId: session!.id })
      .sort({ updatedAt: -1 }).limit(50).lean();
    return jsonOk({ records });
  } catch (cause) {
    return fromServiceError(cause);
  }
}

export async function POST(req: Request) {
  const { session, error } = await requireAuth(["admin", "teacher"]);
  if (error) return error;
  try {
    const body = await req.json();
    if (body?.postResults) {
      const parsed = scope.extend({ postResults: id }).safeParse(body);
      if (!parsed.success) return jsonError("Select a saved paper and its class and subject");
      await dbConnect();
      if (!await assigned(session!, parsed.data.classId, parsed.data.subjectId)) return jsonError("Class and subject are not assigned to you", 403);
      const paper = await AcademicArtifact.findOne({ _id: parsed.data.postResults, ...(session!.role === "admin" ? {} : { ownerId: session!.id }), kind: "paper", classId: parsed.data.classId, subjectId: parsed.data.subjectId }).select("title content.totalMarks").lean<{ title: string; content: { totalMarks?: number } } | null>();
      if (!paper) return jsonError("Paper not found", 404);
      const maxMarks = Number(paper.content?.totalMarks) || 0;
      if (maxMarks <= 0) return jsonError("Paper total marks are missing", 400);
      const attempts = await AcademicArtifact.db.collection<{ studentId: string; finalMarks?: number }>("academicPaperAttempts").find({ paperId: parsed.data.postResults, status: "reviewed" }, { projection: { studentId: 1, finalMarks: 1 } }).toArray();
      if (!attempts.length) return jsonError("Review at least one student submission before posting marks", 409);
      const results = attempts.filter((attempt) => Number.isFinite(attempt.finalMarks)).map((attempt) => ({ studentId: attempt.studentId, marks: Math.min(maxMarks, Math.max(0, Number(attempt.finalMarks))), grade: gradeOf((Number(attempt.finalMarks) / maxMarks) * 100) }));
      const exam = await Exam.findOneAndUpdate(
        { sourceKey: `online-paper:${parsed.data.postResults}` },
        { $set: { title: `${paper.title} (Online paper)`, examType: "quiz", classId: parsed.data.classId, subjectId: parsed.data.subjectId, date: new Date(), maxMarks, results, sourceKey: `online-paper:${parsed.data.postResults}` } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );
      return jsonOk({ posted: true, examId: String(exam._id), students: results.length });
    }
    if (body?.review) {
      const parsed = scope.extend({ review: id, studentId: id, manualMarks: z.number().min(0).max(10000), reviewNote: z.string().max(3000).optional() }).safeParse(body);
      if (!parsed.success) return jsonError("Check paper, student and marks");
      await dbConnect();
      if (!await assigned(session!, parsed.data.classId, parsed.data.subjectId)) return jsonError("Class and subject are not assigned to you", 403);
      const paper = await AcademicArtifact.exists({ _id: parsed.data.review, ...(session!.role === "admin" ? {} : { ownerId: session!.id }), kind: "paper", classId: parsed.data.classId, subjectId: parsed.data.subjectId });
      if (!paper) return jsonError("Paper not found", 404);
      const attempts = AcademicArtifact.db.collection<{ obtainedMarks?: number }>("academicPaperAttempts");
      const attempt = await attempts.findOne({ paperId: parsed.data.review, studentId: parsed.data.studentId, status: "submitted" });
      if (!attempt) return jsonError("Student submission not found", 404);
      const finalMarks = (attempt.obtainedMarks || 0) + parsed.data.manualMarks;
      await attempts.updateOne({ paperId: parsed.data.review, studentId: parsed.data.studentId }, { $set: { manualMarks: parsed.data.manualMarks, finalMarks, reviewNote: parsed.data.reviewNote || "", reviewedAt: new Date(), reviewedBy: session!.id, status: "reviewed" } });
      return jsonOk({ reviewed: true, finalMarks });
    }
    if (body?.publish) {
      const parsed = scope.extend({ publish: id }).safeParse(body);
      if (!parsed.success) return jsonError("Select a saved paper");
      const { publish, classId, subjectId } = parsed.data;
      await dbConnect();
      if (!await assigned(session!, classId, subjectId)) return jsonError("Class and subject are not assigned to you", 403);
      if (!await ClassModel.exists({ _id: classId, subjects: subjectId })) return jsonError("Choose a subject assigned to this class");
      const result = await AcademicArtifact.updateOne(
        { _id: publish, ...(session!.role === "admin" ? {} : { ownerId: session!.id }), kind: "paper", classId, subjectId },
        [{ $set: { onlineContent: "$content" } }],
      );
      return result.modifiedCount ? jsonOk({ published: true }) : jsonError("Paper unavailable", 404);
    }
    const parsed = record.safeParse(body);
    if (!parsed.success) return jsonError("Check the selected class, subject and document fields");
    const { id: savedId, kind, classId, subjectId, content } = parsed.data;
    await dbConnect();
    if (!await assigned(session!, classId, subjectId)) return jsonError("Class and subject are not assigned to you", 403);
    if (!await ClassModel.exists({ _id: classId, subjects: subjectId })) {
      return jsonError("Choose a subject assigned to this class");
    }
    const artifactScope = { ownerId: session!.id, kind, classId, subjectId };
    const fields = { content, title: "topic" in content ? content.topic : content.term || content.subject };
    const saved = savedId
      ? await AcademicArtifact.findOneAndUpdate({ ...artifactScope, _id: savedId }, { $set: fields }, { new: true, runValidators: true })
      : await AcademicArtifact.create({ ...artifactScope, ...fields });
    return saved ? jsonOk({ record: saved }) : jsonError("Saved document not found", 404);
  } catch (cause) {
    return fromServiceError(cause);
  }
}
