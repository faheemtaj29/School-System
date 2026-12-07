import { z } from "zod";
import { dbConnect } from "@/backend/config/database";
import { requireAuth, jsonOk, jsonError, fromServiceError } from "@/backend/lib/http";
import { resolveStudent } from "@/backend/lib/portal";
import { AcademicArtifact } from "@/backend/models/AcademicArtifact";
import { ClassModel } from "@/backend/models/Class";
import { activeAssessmentFor } from "@/backend/services/assessment.service";

type OnlinePaper = {
  _id: unknown;
  title: string;
  onlineContent: { minutes?: number; sections: { title: string; instructions: string; questions: { text: string; options?: string[]; answer?: string; marks: number }[] }[] };
};

async function access(session: NonNullable<Awaited<ReturnType<typeof requireAuth>>["session"]>) {
  await dbConnect();
  const student = await resolveStudent(session);
  const cls = student?.classId ? await ClassModel.findById(student.classId).select("subjects").lean() : null;
  if (!student || !cls) return null;
  return {
    studentId: String(student._id),
    filter: { classId: String(cls._id), subjectId: { $in: cls.subjects.map(String) }, kind: "paper", onlineContent: { $exists: true } },
  };
}

export async function GET() {
  const { session, error } = await requireAuth(["student"]);
  if (error) return error;
  try {
    const scope = await access(session!);
    if (!scope) return jsonOk({ papers: [] });
    const papers = await AcademicArtifact.find(scope.filter).select("title onlineContent.sections").limit(50).lean<OnlinePaper[]>();
    const attempts = await AcademicArtifact.db.collection<{ _id: string; obtainedMarks?: number; autoMarkedTotal?: number; pendingReview?: number; finalMarks?: number; status?: string; startedAt?: Date }>("academicPaperAttempts").find({
      _id: { $in: papers.map((paper) => scope.studentId + ":" + String(paper._id)) },
      status: { $in: ["submitted", "reviewed"] },
    }, { projection: { _id: 1, obtainedMarks: 1, autoMarkedTotal: 1, pendingReview: 1, finalMarks: 1 } }).toArray();
    const submitted = new Map(attempts.map((attempt) => [String(attempt._id), attempt]));
    const active = await activeAssessmentFor(session!);
    return jsonOk({ activePaperId: active?.paperId ? String(active.paperId) : null, activeStartedAt: active?.startedAt || null, papers: papers.map((paper) => ({
      id: String(paper._id), title: paper.title, submitted: submitted.has(scope.studentId + ":" + String(paper._id)),
      result: submitted.get(scope.studentId + ":" + String(paper._id)),
      timeLimitMinutes: Math.max(1, Math.min(240, Number(paper.onlineContent.minutes) || 60)),
      sections: paper.onlineContent.sections.map(({ title, instructions, questions }) => ({
        title, instructions, questions: questions.map(({ text, options, marks }) => ({ text, options, marks })),
      })),
    })) });
  } catch (cause) {
    return fromServiceError(cause);
  }
}
export async function POST(req: Request) {
  const { session, error } = await requireAuth(["student"]);
  if (error) return error;
  try {
    const input = z.discriminatedUnion("action", [
      z.object({ action: z.literal("start"), id: z.string().regex(/^[a-f0-9]{24}$/i) }),
      z.object({ action: z.literal("submit"), id: z.string().regex(/^[a-f0-9]{24}$/i), answers: z.array(z.string().max(5000)).max(2000) }),
    ]).safeParse(await req.json());
    if (!input.success) return jsonError("Invalid paper submission");
    const scope = await access(session!);
    if (!scope) return jsonError("Paper unavailable", 404);
    const paper = await AcademicArtifact.findOne({ ...scope.filter, _id: input.data.id }).select("onlineContent.sections").lean<OnlinePaper>();
    if (!paper) return jsonError("Paper unavailable", 404);
    const attempts = AcademicArtifact.db.collection<{ _id: string; status: string; startedAt?: Date; obtainedMarks?: number; autoMarkedTotal?: number; pendingReview?: number }>("academicPaperAttempts");
    if (input.data.action === "start") {
      const active = await activeAssessmentFor(session!);
      if (active && String(active.paperId) !== input.data.id) return jsonError("Finish your current online paper before starting another one", 409);
      await attempts.updateOne(
        { _id: scope.studentId + ":" + input.data.id, status: { $ne: "submitted" } },
        { $set: { paperId: input.data.id, studentId: scope.studentId, status: "in_progress", startedAt: new Date() } },
        { upsert: true },
      );
      const attempt = await attempts.findOne({ _id: scope.studentId + ":" + input.data.id }, { projection: { startedAt: 1 } });
      return jsonOk({ started: true, startedAt: attempt?.startedAt || new Date(), timeLimitMinutes: Math.max(1, Math.min(240, Number(paper.onlineContent.minutes) || 60)) });
    }
    const submission = input.data;
    if (submission.action !== "submit") return jsonError("Invalid paper action");
    if (paper.onlineContent.sections.reduce((sum, section) => sum + section.questions.length, 0) !== submission.answers.length) {
      return jsonError("Answer count does not match this paper");
    }
    const existing = await attempts.findOne({ _id: scope.studentId + ":" + input.data.id }, { projection: { startedAt: 1 } });
    if (!existing?.startedAt) return jsonError("Start the online paper before submitting", 409);
    const timeLimitMinutes = Math.max(1, Math.min(240, Number(paper.onlineContent.minutes) || 60));
    if (Date.now() > new Date(existing.startedAt).getTime() + timeLimitMinutes * 60_000) {
      return jsonError("The time limit for this paper has ended. Contact your teacher for assistance.", 409);
    }
    const questions = paper.onlineContent.sections.flatMap((section) => section.questions);
    let obtainedMarks = 0;
    let autoMarkedTotal = 0;
    let pendingReview = 0;
    const normalize = (value: string) => value.trim().toLowerCase();
    questions.forEach((question, index) => {
      const key = question.answer?.trim();
      if (!key || !question.options?.some((option) => normalize(option) === normalize(key))) {
        pendingReview++;
        return;
      }
      autoMarkedTotal += question.marks;
      if (normalize(submission.answers[index]) === normalize(key)) obtainedMarks += question.marks;
    });
    const finalMarks = pendingReview ? undefined : obtainedMarks;
    await attempts.updateOne(
      { _id: scope.studentId + ":" + input.data.id },
      { $set: { paperId: submission.id, studentId: scope.studentId, status: pendingReview ? "submitted" : "reviewed", answers: submission.answers, obtainedMarks, autoMarkedTotal, pendingReview, finalMarks, submittedAt: new Date(), ...(pendingReview ? {} : { reviewedAt: new Date(), reviewNote: "Automatically marked objective paper" }) } },
      { upsert: true },
    );
    const saved = await attempts.findOne({ _id: scope.studentId + ":" + input.data.id },
      { projection: { _id: 0, obtainedMarks: 1, autoMarkedTotal: 1, pendingReview: 1, finalMarks: 1 } });
    return jsonOk({ submitted: true, result: saved });
  } catch (cause) {
    return fromServiceError(cause);
  }
}
