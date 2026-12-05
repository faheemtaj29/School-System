import { Types } from "mongoose";
import { dbConnect } from "@/backend/config/database";
import { Homework, HomeworkSubmission, type IHomework } from "@/backend/models/Homework";
import { ClassModel } from "@/backend/models/Class";
import { Course, Enrollment, Lecture } from "@/backend/models/ELearning";
import { Student } from "@/backend/models/Student";
import { parseOptionalDate } from "@/backend/lib/http";
import { canAccessClass, resolveChildren, resolveStudent, resolveTeacher } from "@/backend/lib/portal";
import { ServiceError, type SessionUser } from "@/backend/types";

export type HomeworkInput = {
  kind: "homework" | "diary";
  title: string;
  details?: string;
  classId?: string | null;
  subjectId?: string | null;
  courseId?: string | null;
  lectureId?: string | null;
  assignedDate?: string;
  dueDate?: string | null;
};

type Attachment = { url: string; name: string; size: number };

function validate(data: HomeworkInput) {
  if (data.classId && !Types.ObjectId.isValid(data.classId)) throw new ServiceError("VALIDATION", "Select a valid class", 400);
  if (!data.classId && !data.courseId) throw new ServiceError("VALIDATION", "Choose a class or a distance course", 400);
  if (data.subjectId && !Types.ObjectId.isValid(data.subjectId)) throw new ServiceError("VALIDATION", "Invalid subject", 400);
  if (data.courseId && !Types.ObjectId.isValid(data.courseId)) throw new ServiceError("VALIDATION", "Choose a valid distance course", 400);
  if (data.lectureId && (!data.courseId || !Types.ObjectId.isValid(data.lectureId))) throw new ServiceError("VALIDATION", "Choose a lesson from the selected course", 400);
  if (data.kind === "diary" && (data.courseId || data.lectureId)) throw new ServiceError("VALIDATION", "Daily diary entries cannot be course assignments", 400);
  const assigned = parseOptionalDate(data.assignedDate) ?? new Date();
  const due = data.kind === "homework" ? parseOptionalDate(data.dueDate ?? undefined) : undefined;
  if (data.dueDate && data.kind === "homework" && !due) throw new ServiceError("VALIDATION", "Due date is invalid", 400);
  if (due && due.getTime() < new Date(assigned.toDateString()).getTime()) throw new ServiceError("VALIDATION", "Due date cannot be before the day it is given", 400);
  return { assigned, due };
}

function dueAtEndOfDay(value?: Date | null) {
  if (!value) return null;
  const end = new Date(value);
  end.setHours(23, 59, 59, 999);
  return end;
}

async function canReview(entry: Pick<IHomework, "classId" | "courseId">, actor: SessionUser) {
  if (actor.role === "admin") return true;
  if (actor.role !== "teacher") return false;
  const [classAllowed, courseAllowed] = await Promise.all([
    entry.classId ? canAccessClass(actor, String(entry.classId)) : Promise.resolve(false),
    entry.courseId ? (async () => {
      const teacher = await resolveTeacher(actor);
      return Boolean(teacher && await Course.exists({ _id: entry.courseId, teacherId: teacher._id }));
    })() : Promise.resolve(false),
  ]);
  return classAllowed || courseAllowed;
}

async function canStudentAccess(entry: Pick<IHomework, "classId" | "courseId" | "kind">, studentId: Types.ObjectId) {
  if (entry.kind !== "homework") return false;
  if (entry.courseId) return Boolean(await Enrollment.exists({ courseId: entry.courseId, studentId, status: { $in: ["active", "completed"] } }));
  if (!entry.classId) return false;
  const student = await Student.findById(studentId).select("classId status").lean();
  return Boolean(student && student.status === "active" && String(student.classId) === String(entry.classId));
}

async function learnerAssignmentScope(studentIds: Types.ObjectId[], classIds: Types.ObjectId[]) {
  const courseIds = await Enrollment.find({ studentId: { $in: studentIds }, status: { $in: ["active", "completed"] } }).distinct("courseId");
  return [
    { courseId: { $in: courseIds } },
    { courseId: null, classId: { $in: classIds } },
  ];
}

export const homeworkService = {
  /** Existing class homework and distance-course tasks share one catalogue. */
  async list(filters: { assignmentId?: string | null; classId?: string | null; courseId?: string | null; kind?: string | null; from?: string | null; to?: string | null; reviewCounts?: boolean }, session: SessionUser) {
    await dbConnect();
    const query: Record<string, unknown> = {};
    if (filters.assignmentId) {
      if (!Types.ObjectId.isValid(filters.assignmentId)) return [];
      query._id = new Types.ObjectId(filters.assignmentId);
    }
    if (filters.classId && Types.ObjectId.isValid(filters.classId)) query.classId = new Types.ObjectId(filters.classId);
    if (filters.courseId) {
      if (!Types.ObjectId.isValid(filters.courseId)) return [];
      query.courseId = new Types.ObjectId(filters.courseId);
    }

    let childIds: Types.ObjectId[] = [];
    if (session.role === "student" || session.role === "parent") {
      const children = await resolveChildren(session);
      childIds = children.map((child) => child._id as Types.ObjectId);
      if (!childIds.length) return [];
      const classIds = [...new Set(children.map((child) => String(child.classId)).filter(Types.ObjectId.isValid))].map((id) => new Types.ObjectId(id));
      query.$or = await learnerAssignmentScope(childIds, classIds);
    } else if (session.role === "teacher") {
      const teacher = await resolveTeacher(session);
      if (!teacher) return [];
      const classes = await ClassModel.find({ classTeacher: teacher._id }).distinct("_id");
      const classIds = [...new Set([...(teacher.classes || []).map(String), ...classes.map(String)])]
        .filter(Types.ObjectId.isValid).map((id) => new Types.ObjectId(id));
      const courseIds = await Course.find({ teacherId: teacher._id }).distinct("_id");
      query.$or = [{ courseId: { $in: courseIds } }, { courseId: null, classId: { $in: classIds } }];
    }
    if (filters.kind === "homework" || filters.kind === "diary") query.kind = filters.kind;
    const from = parseOptionalDate(filters.from ?? undefined);
    const to = parseOptionalDate(filters.to ?? undefined);
    if (from || to) {
      const range: Record<string, Date> = {};
      if (from) range.$gte = from;
      if (to) range.$lt = new Date(to.getTime() + 86_400_000);
      query.assignedDate = range;
    }
    const entries = await Homework.find(query)
      .populate("classId", "name section")
      .populate("subjectId", "name")
      .populate("courseId", "code title")
      .populate("lectureId", "title order")
      .sort({ assignedDate: -1, createdAt: -1 }).limit(300).lean();
    if (!entries.length) return entries;
    if (filters.reviewCounts && (session.role === "admin" || session.role === "teacher")) {
      const taskIds = entries.filter(entry => entry.kind === "homework").map(entry => entry._id);
      const counts = taskIds.length ? await HomeworkSubmission.aggregate<{ _id: Types.ObjectId; count: number }>([
        { $match: { homeworkId: { $in: taskIds }, status: { $in: ["submitted", "late"] } } },
        { $group: { _id: "$homeworkId", count: { $sum: 1 } } },
      ]) : [];
      const byTask = new Map(counts.map(row => [String(row._id), row.count]));
      return entries.map(entry => ({ ...entry, pendingReview: byTask.get(String(entry._id)) ?? 0 }));
    }
    if (!childIds.length) return entries;
    const submissions = await HomeworkSubmission.find({ homeworkId: { $in: entries.map((entry) => entry._id) }, studentId: { $in: childIds } })
      .populate("studentId", "firstName lastName admissionNo")
      .lean();
    return entries.map((entry) => {
      const ownSubmissions = submissions.filter((submission) => String(submission.homeworkId) === String(entry._id));
      return { ...entry, submissions: ownSubmissions, mySubmission: childIds.length === 1 ? ownSubmissions[0] || null : undefined };
    });
  },

  /** The caller has already checked access to this learner's profile. */
  async pendingAssignments(student: { _id: Types.ObjectId; classId?: Types.ObjectId | null; status?: string }) {
    const classIds = student.status === "active" && student.classId ? [student.classId] : [];
    const scope = await learnerAssignmentScope([student._id], classIds);
    return Homework.aggregate<{ _id: Types.ObjectId; title: string; dueDate: Date }>([
      { $match: { $or: scope, kind: "homework", dueDate: { $type: "date" }, assignedDate: { $lte: new Date() } } },
      { $sort: { dueDate: 1, _id: 1 } },
      { $lookup: {
        from: HomeworkSubmission.collection.name,
        localField: "_id",
        foreignField: "homeworkId",
        pipeline: [{ $match: { studentId: student._id } }, { $project: { _id: 1 } }, { $limit: 1 }],
        as: "submission",
      } },
      { $match: { "submission.0": { $exists: false } } },
      { $limit: 6 },
      { $project: { title: 1, dueDate: 1 } },
    ]);
  },

  async create(data: HomeworkInput, actor: SessionUser) {
    await dbConnect();
    const { assigned, due } = validate(data);
    if (data.classId && !(await ClassModel.exists({ _id: data.classId }))) throw new ServiceError("NOT_FOUND", "Class not found", 404);
    if (data.courseId && !(await Course.exists({ _id: data.courseId }))) throw new ServiceError("NOT_FOUND", "Distance course not found", 404);
    if (data.lectureId && !(await Lecture.exists({ _id: data.lectureId, courseId: data.courseId }))) throw new ServiceError("VALIDATION", "Lesson must belong to the selected course", 400);
    const candidate = { classId: data.classId ? new Types.ObjectId(data.classId) : undefined, courseId: data.courseId ? new Types.ObjectId(data.courseId) : undefined };
    if (!(await canReview(candidate, actor))) throw new ServiceError("FORBIDDEN", "You are not assigned to the selected class or course", 403);
    return Homework.create({ ...data, classId: candidate.classId, courseId: candidate.courseId, lectureId: data.lectureId || undefined, subjectId: data.subjectId || undefined, assignedDate: assigned, dueDate: due, createdBy: Types.ObjectId.isValid(actor.id) ? actor.id : undefined, createdByName: actor.name });
  },

  async update(id: string, data: HomeworkInput, actor: SessionUser) {
    await dbConnect();
    const existing = await Homework.findById(id);
    if (!existing) throw new ServiceError("NOT_FOUND", "Entry not found", 404);
    this.assertOwner(existing, actor);
    if (!(await canReview(existing, actor))) throw new ServiceError("FORBIDDEN", "You are no longer assigned to this class or course", 403);
    const { assigned, due } = validate(data);
    if (data.classId && !(await ClassModel.exists({ _id: data.classId }))) throw new ServiceError("NOT_FOUND", "Class not found", 404);
    if (data.courseId && !(await Course.exists({ _id: data.courseId }))) throw new ServiceError("NOT_FOUND", "Distance course not found", 404);
    if (data.lectureId && !(await Lecture.exists({ _id: data.lectureId, courseId: data.courseId }))) throw new ServiceError("VALIDATION", "Lesson must belong to the selected course", 400);
    const candidate = { classId: data.classId ? new Types.ObjectId(data.classId) : undefined, courseId: data.courseId ? new Types.ObjectId(data.courseId) : undefined };
    if (!(await canReview(candidate, actor))) throw new ServiceError("FORBIDDEN", "You are not assigned to the selected class or course", 403);
    if ((String(existing.classId || "") !== String(candidate.classId || "") || String(existing.courseId || "") !== String(candidate.courseId || "")) && await HomeworkSubmission.exists({ homeworkId: existing._id })) {
      throw new ServiceError("CONFLICT", "This task already has student submissions; its class/course cannot be changed", 409);
    }
    existing.set({ kind: data.kind, title: data.title, details: data.details || undefined, classId: candidate.classId, courseId: candidate.courseId, lectureId: data.lectureId || undefined, subjectId: data.subjectId || undefined, assignedDate: assigned, dueDate: due });
    await existing.save();
    return existing;
  },

  async remove(id: string, actor: SessionUser) {
    await dbConnect();
    const existing = await Homework.findById(id);
    if (!existing) throw new ServiceError("NOT_FOUND", "Entry not found", 404);
    this.assertOwner(existing, actor);
    if (!(await canReview(existing, actor))) throw new ServiceError("FORBIDDEN", "You are no longer assigned to this class or course", 403);
    if (await HomeworkSubmission.exists({ homeworkId: existing._id })) throw new ServiceError("CONFLICT", "This task has student work and cannot be deleted", 409);
    await existing.deleteOne();
    return { ok: true };
  },

  assertOwner(entry: { createdBy?: unknown }, actor: SessionUser) {
    if (actor.role === "admin") return;
    if (!entry.createdBy || String(entry.createdBy) !== actor.id) throw new ServiceError("FORBIDDEN", "You can only change entries you posted", 403);
  },

  async submit(id: string, data: { requestId: string; responseText: string; attachments: Attachment[] }, actor: SessionUser) {
    await dbConnect();
    if (actor.role !== "student") throw new ServiceError("FORBIDDEN", "Only a student can submit this work", 403);
    const homework = await Homework.findById(id);
    if (!homework || homework.kind !== "homework") throw new ServiceError("NOT_FOUND", "Homework task not found", 404);
    const student = await resolveStudent(actor);
    if (!student) throw new ServiceError("FORBIDDEN", "Student profile is not linked", 403);
    if (!(await canStudentAccess(homework, student._id))) throw new ServiceError("FORBIDDEN", "This homework is outside your class or enrolled courses", 403);
    const responseText = data.responseText.trim();
    if (!responseText && !data.attachments.length) throw new ServiceError("VALIDATION", "Write an answer or attach your completed work", 400);
    for (const file of data.attachments) {
      const prefix = `/api/uploads/files/submissions/${id}/${student._id}/`;
      if (!file.url.startsWith(prefix) || file.url.includes("..")) throw new ServiceError("VALIDATION", "Remove an invalid attachment and upload it again", 400);
    }
    const dueEnd = dueAtEndOfDay(homework.dueDate);
    const status = dueEnd && Date.now() > dueEnd.getTime() ? "late" : "submitted";
    const duplicate = await HomeworkSubmission.findOne({ homeworkId: homework._id, studentId: student._id, "attempts.requestId": data.requestId });
    if (duplicate) return duplicate;
    const current = await HomeworkSubmission.findOne({ homeworkId: homework._id, studentId: student._id });
    if (current && current.status !== "graded") throw new ServiceError("CONFLICT", "Your work is already submitted. You can resubmit after the teacher reviews it", 409);
    const attempt = { requestId: data.requestId, responseText, attachments: data.attachments, submittedAt: new Date() };
    try {
      return await HomeworkSubmission.findOneAndUpdate(
        { homeworkId: homework._id, studentId: student._id, "attempts.requestId": { $ne: data.requestId }, $or: [{ status: "graded" }, { status: { $exists: false } }] },
        {
          $setOnInsert: { homeworkId: homework._id, studentId: student._id },
          $set: { status },
          $unset: { grade: 1, feedback: 1, gradedBy: 1, gradedAt: 1 },
          $push: { attempts: attempt },
        },
        { upsert: true, returnDocument: "after", runValidators: true }
      );
    } catch (error) {
      if ((error as { code?: number })?.code !== 11000) throw error;
      const raced = await HomeworkSubmission.findOne({ homeworkId: homework._id, studentId: student._id });
      if (raced?.attempts.some((saved: { requestId: string }) => saved.requestId === data.requestId)) return raced;
      throw new ServiceError("CONFLICT", "Your submission changed in another request. Refresh and try again", 409);
    }
  },

  async submissionUploadOwner(homeworkId: string, actor: SessionUser) {
    await dbConnect();
    if (actor.role !== "student" || !Types.ObjectId.isValid(homeworkId)) throw new ServiceError("FORBIDDEN", "Only a student can upload work for an assigned task", 403);
    const [homework, student] = await Promise.all([Homework.findById(homeworkId), resolveStudent(actor)]);
    if (!homework || homework.kind !== "homework" || !student || !(await canStudentAccess(homework, student._id))) {
      throw new ServiceError("FORBIDDEN", "This homework is outside your class or enrolled courses", 403);
    }
    return String(student._id);
  },

  async listSubmissions(homeworkId: string, actor: SessionUser) {
    await dbConnect();
    if (!Types.ObjectId.isValid(homeworkId)) throw new ServiceError("VALIDATION", "Invalid homework task", 400);
    const homework = await Homework.findById(homeworkId).lean();
    if (!homework) throw new ServiceError("NOT_FOUND", "Homework task not found", 404);
    if (!(await canReview(homework, actor))) throw new ServiceError("FORBIDDEN", "You are not assigned to review this task", 403);
    return HomeworkSubmission.find({ homeworkId: homework._id }).populate("studentId", "firstName lastName admissionNo classId").sort({ updatedAt: -1 }).lean();
  },

  async gradedMarksSource(homeworkId: string, actor: SessionUser) {
    const homework = await Homework.findOne({ _id: homeworkId, kind: "homework" })
      .select("title classId subjectId courseId").lean();
    if (!homework) throw new ServiceError("NOT_FOUND", "Assignment not found", 404);
    if (!(await canReview(homework, actor))) throw new ServiceError("FORBIDDEN", "You are not assigned to review this task", 403);
    return homework;
  },

  async grade(submissionId: string, data: { grade: string; feedback: string }, actor: SessionUser) {
    await dbConnect();
    if (!Types.ObjectId.isValid(submissionId)) throw new ServiceError("VALIDATION", "Invalid submission", 400);
    const submission = await HomeworkSubmission.findById(submissionId);
    if (!submission) throw new ServiceError("NOT_FOUND", "Submission not found", 404);
    const homework = await Homework.findById(submission.homeworkId).lean();
    if (!homework || !(await canReview(homework, actor))) throw new ServiceError("FORBIDDEN", "You are not assigned to review this submission", 403);
    const latestAttempt = submission.attempts[submission.attempts.length - 1];
    if (latestAttempt) {
      latestAttempt.grade = data.grade.trim();
      latestAttempt.feedback = data.feedback.trim();
      latestAttempt.gradedAt = new Date();
    }
    submission.set({ grade: data.grade.trim(), feedback: data.feedback.trim(), gradedBy: Types.ObjectId.isValid(actor.id) ? actor.id : undefined, gradedAt: new Date(), status: "graded" });
    await submission.save();
    return submission;
  },

  async canReadSubmissionFile(url: string, actor: SessionUser) {
    await dbConnect();
    const submission = await HomeworkSubmission.findOne({ "attempts.attachments.url": url }).populate("studentId", "_id").lean();
    if (!submission) return false;
    if (actor.role === "admin") return true;
    const homework = await Homework.findById(submission.homeworkId).lean();
    if (!homework) return false;
    if (actor.role === "teacher") return canReview(homework, actor);
    const submissionStudentId = submission.studentId && typeof submission.studentId === "object" && "_id" in submission.studentId
      ? String((submission.studentId as { _id: unknown })._id)
      : String(submission.studentId);
    if (actor.role === "student") {
      const student = await resolveStudent(actor);
      return Boolean(student && String(student._id) === submissionStudentId);
    }
    if (actor.role === "parent") return (await resolveChildren(actor)).some((child) => String(child._id) === submissionStudentId);
    return false;
  },
};
