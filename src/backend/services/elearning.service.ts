/**
 * Distance learning business logic (courses, lectures, enrollments, diplomas).
 */
import { dbConnect } from "@/backend/config/database";
import { formatAcademicClassLabel } from "@/backend/lib/academicClassLabel";
import { EARLY_PACK, defaultSourceFor, earlyYearsLevel, earlyYearsSubjectKey, type EarlySubjectKey } from "@/backend/data/earlyYears";
import { appendSyllabusRevision, normaliseAcademicYear, restorableSyllabusFields, summariseSyllabusRevision } from "@/backend/lib/syllabusHistory";
import { calculateCourseProgress, type CourseProgressFacts, type LearningChapter } from "@/backend/lib/courseProgress";
import { calculateProgramProgress, type ProgramCourseProgress } from "@/backend/lib/programProgress";
import { Course, Lecture, Enrollment, Diploma, Program, ProgramAward, Quiz, QuizAttempt, Material, CourseProgress, Question, Syllabus, VisualLesson, type ICourseVideoProgress, type IEnrollment, type IProgram, type ISyllabusRevision, type ISyllabusUnit } from "@/backend/models/ELearning";
import { Student } from "@/backend/models/Student";
import { Homework, HomeworkSubmission } from "@/backend/models/Homework";
import { randomUUID } from "node:crypto";
import { unlink } from "fs/promises";
import path from "path";
import { Fee } from "@/backend/models/Fee";
import { parseOptionalDate } from "@/backend/lib/http";
import { ServiceError, type SessionUser } from "@/backend/types";
import { accountingService } from "@/backend/services/accounting.service";
import { resolveChildren, resolveStudent, resolveTeacher } from "@/backend/lib/portal";
import { letterhead } from "@/backend/lib/letterhead";
import type { z } from "zod";
import { Types, isValidObjectId, type HydratedDocument } from "mongoose";
import type {
  courseSchema,
  lectureSchema,
  materialSchema,
  enrollmentSchema,
  diplomaSchema,
  programSchema,
  programAwardSchema,
  quizSchema,
  quizAttemptSchema,
} from "@/backend/validators/modules.validator";
import { KB, bandOf, familyOf, searchKb, unitsFor, type Band, type Family, type KbUnit } from "@/backend/data/curriculum";
import { ClassModel } from "@/backend/models/Class";
import { ExamSchedule, ExamTerm } from "@/backend/models/ExamWorkflow";
import { Settings } from "@/backend/models/Settings";
import { Subject } from "@/backend/models/Subject";
import { KnowledgeDoc } from "@/backend/models/Chat";

type CourseInput = z.infer<typeof courseSchema>;
type LectureInput = z.infer<typeof lectureSchema>;
type MaterialInput = z.infer<typeof materialSchema>;

/** Deletes an uploaded material file; links and files elsewhere are left alone. */
async function removeMaterialFile(url: string) {
  const privateFile = /^\/api\/uploads\/files\/materials\/([\w-][\w.-]*)$/.exec(url);
  if (privateFile) {
    await unlink(path.join(process.cwd(), "storage", "uploads", "materials", privateFile[1])).catch(() => undefined);
    return;
  }
  if (!/^\/uploads\/materials\/[\w-][\w.-]*$/.test(url)) return;
  await unlink(path.join(process.cwd(), "public", url)).catch(() => undefined);
}
type EnrollmentInput = z.infer<typeof enrollmentSchema>;
type DiplomaInput = z.infer<typeof diplomaSchema>;
type ProgramInput = z.infer<typeof programSchema>;
type ProgramAwardInput = z.infer<typeof programAwardSchema>;
type QuizInput = z.infer<typeof quizSchema>;
type QuizAttemptInput = z.infer<typeof quizAttemptSchema>;
type CourseOutline = NonNullable<CourseInput["outline"]>;
type ProgramProgressResult = {
  program: {
    _id: string; code: string; title: string; description: string; status: string;
    credentialType: "certificate" | "diploma"; issuerRoles: ("admin" | "teacher")[];
    audience: string; level: string; thumbnail: string; branchCode: string;
  };
  courses: ProgramCourseProgress[];
  studentId?: string | null;
  selected?: boolean;
  total: number;
  completed: number;
  percent: number;
  eligible: boolean;
  remaining: string[];
  learners?: { studentId: string; completed: number; percent: number; eligible: boolean }[];
};

function stableId() {
  return randomUUID().replace(/-/g, "");
}

function normalizeOutline(outline: CourseOutline, previous: CourseOutline = []): CourseOutline {
  return outline.map((chapter, chapterIndex) => {
    const oldChapter = previous.find((item) => item.id && item.id === chapter.id) || previous[chapterIndex];
    const chapterId = chapter.id || oldChapter?.id || stableId();
    const topics = (chapter.topics || []).map((topic, topicIndex) => {
      const oldTopic = oldChapter?.topics?.find((item) => item.id && item.id === topic.id) || oldChapter?.topics?.[topicIndex];
      const topicId = topic.id || oldTopic?.id || stableId();
      const items = (topic.items || []).map((item, itemIndex) => {
        const oldItem = oldTopic?.items?.find((entry) => entry.id && entry.id === item.id) || oldTopic?.items?.[itemIndex];
        return { ...item, id: item.id || oldItem?.id || stableId() };
      });
      return { ...topic, id: topicId, items };
    });
    return { ...chapter, id: chapterId, topics };
  });
}

function assertUniqueOutlineIds(outline: CourseOutline) {
  const ids = new Set<string>();
  const add = (id?: string) => {
    if (!id) throw new ServiceError("VALIDATION", "Every chapter, topic, and learning item needs a stable ID", 400);
    if (ids.has(id)) throw new ServiceError("VALIDATION", `Duplicate course outline ID: ${id}`, 400);
    ids.add(id);
  };
  for (const chapter of outline) {
    add(chapter.id);
    for (const topic of chapter.topics || []) {
      add(topic.id);
      for (const item of topic.items || []) add(item.id);
    }
  }
}

async function validateOutlineReferences(courseId: string | null, outline: CourseOutline) {
  for (const chapter of outline) {
    for (const topic of chapter.topics || []) {
      for (const item of topic.items || []) {
        if (item.type === "video") {
          if (item.lectureId) {
            const lecture = await Lecture.findOne({ _id: item.lectureId, courseId, type: "recorded", status: { $ne: "cancelled" } })
              .select("durationMin recordingUrl")
              .lean();
            if (!lecture?.recordingUrl) throw new ServiceError("VALIDATION", `Video "${item.title}" must use a recorded lecture from this course`, 400);
            item.videoDurationSeconds = item.videoDurationSeconds || Math.max(1, lecture.durationMin * 60);
            item.url = item.url || lecture.recordingUrl;
          }
          if (!item.url && !item.lectureId) throw new ServiceError("VALIDATION", `Add a video URL or lecture to "${item.title}"`, 400);
          if (!item.videoDurationSeconds) throw new ServiceError("VALIDATION", `Set a video duration for "${item.title}"`, 400);
        }
        if (item.type === "pdf" && !item.url && !item.materialId) {
          throw new ServiceError("VALIDATION", `Add a PDF link or study material to "${item.title}"`, 400);
        }
        if (item.type === "quiz" && !item.quizId) {
          throw new ServiceError("VALIDATION", `Link a quiz to "${item.title}"`, 400);
        }
        if ((item.type === "assignment" || item.type === "project") && !item.homeworkId) {
          throw new ServiceError("VALIDATION", `Link a Homework task to "${item.title}"`, 400);
        }
        if (item.materialId) {
          const material = await Material.findOne({ _id: item.materialId, courseId }).select("url").lean();
          if (!material) throw new ServiceError("VALIDATION", `Study material for "${item.title}" is outside this course`, 400);
          item.url = item.url || material.url;
        }
        if (item.quizId && !(await Quiz.exists({ _id: item.quizId, courseId }))) {
          throw new ServiceError("VALIDATION", `Quiz for "${item.title}" is outside this course`, 400);
        }
        if (item.homeworkId && !(await Homework.exists({ _id: item.homeworkId, courseId }))) {
          throw new ServiceError("VALIDATION", `Homework task for "${item.title}" is outside this course`, 400);
        }
      }
    }
  }
}

async function computeEnrollmentProgress(enrollment: HydratedDocument<IEnrollment>) {
  const course = await Course.findById(enrollment.courseId).lean();
  if (!course) throw new ServiceError("NOT_FOUND", "Course not found", 404);
  const chapters = (course.outline || []) as unknown as LearningChapter[];
  const allItems = chapters.flatMap((chapter) => (chapter.topics || []).flatMap((topic) => topic.items || []));
  const progressRecord = await CourseProgress.findOne({ enrollmentId: enrollment._id }).lean();
  const quizIds = [...new Set(allItems.flatMap((item) => item.quizId ? [String(item.quizId)] : []))];
  const homeworkIds = [...new Set(allItems.flatMap((item) => item.homeworkId ? [String(item.homeworkId)] : []))];
  const attempts = quizIds.length
    ? await QuizAttempt.find({ studentId: enrollment.studentId, quizId: { $in: quizIds } })
      .select("quizId passed status")
      .lean<{ quizId: unknown; passed: boolean; status: string }[]>()
    : [];
  const submissions = homeworkIds.length
    ? await HomeworkSubmission.find({ studentId: enrollment.studentId, homeworkId: { $in: homeworkIds } })
      .select("homeworkId status")
      .lean<{ homeworkId: unknown; status: "submitted" | "late" | "graded" }[]>()
    : [];
  const videos = (progressRecord?.videos || []) as { itemId: string; positionSeconds: number; durationSeconds: number; watchedSeconds: number }[];
  const videoPercentByItemId = new Map<string, number>(videos.map((video) => [
    video.itemId,
    video.durationSeconds > 0 ? Math.min(100, Math.round((video.watchedSeconds / video.durationSeconds) * 100)) : 0,
  ]));
  const facts: CourseProgressFacts = {
    completedItemIds: new Set<string>(progressRecord?.completedItemIds || []),
    openedItemIds: new Set<string>(progressRecord?.lastItemId ? [progressRecord.lastItemId] : []),
    videoPercentByItemId,
    passedQuizIds: new Set<string>(attempts.filter((attempt) => attempt.passed && attempt.status === "submitted").map((attempt) => String(attempt.quizId))),
    attemptedQuizIds: new Set<string>(attempts.map((attempt) => String(attempt.quizId))),
    homeworkStatusById: new Map<string, "submitted" | "late" | "graded">(submissions.map((submission) => [String(submission.homeworkId), submission.status])),
    assignmentRule: course.assignmentRule || "grading",
  };
  const progress = calculateCourseProgress(
    chapters,
    facts,
    course.credentialType || "none",
    course.minimumProgressPercent ?? 100,
  );
  const studentId = enrollment.populated("studentId")
    ? String((enrollment.studentId as unknown as { _id: unknown })._id)
    : String(enrollment.studentId);
  const hasStructuredItems = allItems.length > 0;
  if (hasStructuredItems) {
    enrollment.progress = progress.progress.percent;
    enrollment.status = progress.progress.percent === 100 ? "completed" : "active";
    await enrollment.save();
  }
  const lastActivityAt = progressRecord?.lastActivityAt || enrollment.updatedAt;
  return {
    enrollmentId: String(enrollment._id),
    courseId: String(course._id),
    studentId,
    courseTitle: course.title,
    progress: progress.progress,
    completedChapters: progress.completedChapters,
    totalChapters: chapters.length,
    remainingRequiredItems: progress.remainingRequiredItems,
    nextRequiredItem: progress.nextRequiredItem,
    chapters: progress.chapters,
    credential: progress.credential,
    lastTopicId: progressRecord?.lastTopicId || null,
    lastItemId: progressRecord?.lastItemId || null,
    lastActivityAt,
    videos: videos.map((video) => ({
      itemId: video.itemId,
      positionSeconds: video.positionSeconds,
      durationSeconds: video.durationSeconds,
      watchedSeconds: video.watchedSeconds,
    })),
  };
}

/** Post paid distance-learning fees to Accounting and keep the student fee voucher in sync. */
async function syncEnrollmentFinance(
  enrollment: {
    _id: { toString(): string };
    studentId: unknown;
    feePaid: number;
    status: string;
  },
  course: { code?: string; title?: string; fee?: number; branchCode?: string } | null
) {
  const id = String(enrollment._id);
  const paid = enrollment.feePaid || 0;
  const title = `Distance: ${course?.code || "COURSE"} — ${course?.title || "Enrollment"}`;

  if (paid > 0) {
    await accountingService.upsertLinked({
      type: "income",
      category: "Distance Learning",
      title,
      amount: paid,
      date: new Date(),
      method: "online",
      reference: `EL-${id.slice(-6).toUpperCase()}`,
      notes: "Auto-posted from distance enrollment",
      branchCode: course?.branchCode,
      sourceType: "elearning",
      sourceId: id,
    });
  } else {
    await accountingService.removeBySource("elearning", id);
  }

  const existing = await Fee.findOne({ notes: `EL-${id}` });
  const courseFee = course?.fee ?? paid;
  if (courseFee <= 0 && !existing) return;
  const feePayload = {
    studentId: enrollment.studentId,
    title,
    amount: courseFee,
    dueDate: new Date(),
    status: (paid >= courseFee ? "paid" : paid > 0 ? "partial" : "pending") as
      | "paid"
      | "partial"
      | "pending",
    paidAmount: paid,
    paymentDate: paid > 0 ? new Date() : undefined,
    method: paid > 0 ? "online" as const : undefined,
    notes: `EL-${id}`,
    branchCode: course?.branchCode,
  };
  if (existing) {
    await Fee.findByIdAndUpdate(existing._id, feePayload);
    await accountingService.removeBySource("fee", String(existing._id));
  } else {
    const fee = await Fee.create(feePayload);
    /** Avoid double-counting: fee voucher exists for student view; ledger is elearning source. */
    await accountingService.removeBySource("fee", String(fee._id));
  }
}

export const elearningService = {
  async stats(scope?: { teacherId?: string; studentId?: string; studentIds?: string[] }) {
    await dbConnect();
    if (scope?.teacherId) {
      const courseIds = (
        await Course.find({ teacherId: scope.teacherId }).select("_id").lean()
      ).map((c) => c._id);
      const [courses, lectures, enrollments, diplomas, liveNow] = await Promise.all([
        Course.countDocuments({ teacherId: scope.teacherId }),
        Lecture.countDocuments({
          $or: [{ teacherId: scope.teacherId }, { courseId: { $in: courseIds } }],
        }),
        Enrollment.countDocuments({ courseId: { $in: courseIds }, status: "active" }),
        Diploma.countDocuments({ courseId: { $in: courseIds }, status: "issued" }),
        Lecture.countDocuments({
          type: "live",
          status: "live",
          $or: [{ teacherId: scope.teacherId }, { courseId: { $in: courseIds } }],
        }),
      ]);
      return { courses, lectures, enrollments, diplomas, liveNow };
    }
    const studentIds = scope?.studentIds?.length ? scope.studentIds : scope?.studentId ? [scope.studentId] : [];
    if (scope && ("studentIds" in scope || "studentId" in scope)) {
      if (!studentIds.length) return { courses: 0, lectures: 0, enrollments: 0, diplomas: 0, liveNow: 0 };
      const enrollments = await Enrollment.find({
        studentId: { $in: studentIds },
        status: { $in: ["active", "completed"] },
      })
        .select("courseId")
        .lean();
      const courseIds = enrollments.map((e) => e.courseId);
      const [lectures, diplomas, liveNow] = await Promise.all([
        Lecture.countDocuments({ courseId: { $in: courseIds } }),
        Diploma.countDocuments({ studentId: { $in: studentIds }, status: "issued" }),
        Lecture.countDocuments({ courseId: { $in: courseIds }, type: "live", status: "live" }),
      ]);
      return {
        courses: courseIds.length,
        lectures,
        enrollments: enrollments.length,
        diplomas,
        liveNow,
      };
    }
    const [courses, lectures, enrollments, diplomas, liveNow] = await Promise.all([
      Course.countDocuments(),
      Lecture.countDocuments(),
      Enrollment.countDocuments({ status: "active" }),
      Diploma.countDocuments({ status: "issued" }),
      Lecture.countDocuments({ type: "live", status: "live" }),
    ]);
    return { courses, lectures, enrollments, diplomas, liveNow };
  },

  async scopeFor(session: SessionUser) {
    if (session.role === "teacher") {
      const teacher = await resolveTeacher(session);
      return {
        role: "teacher" as const,
        teacherId: teacher ? String(teacher._id) : null,
        name: session.name,
        learnerType: null,
      };
    }
    if (session.role === "student") {
      const student = await resolveStudent(session);
      const studentId = student ? String(student._id) : null;
      return {
        role: "student" as const,
        studentId,
        studentIds: studentId ? [studentId] : [],
        learnerType: student?.learnerType === "external" ? ("external" as const) : ("school" as const),
        studentName: student ? `${student.firstName} ${student.lastName || ""}`.trim() : session.name,
        admissionNo: student?.admissionNo || "",
        name: session.name,
        children: [],
      };
    }
    if (session.role === "parent") {
      const students = await resolveChildren(session);
      return {
        role: "student" as const,
        studentId: null,
        studentIds: students.map((student) => String(student._id)),
        learnerType: null,
        studentName: session.name,
        admissionNo: "",
        name: session.name,
        children: students.map((student) => ({
          id: String(student._id),
          name: `${student.firstName} ${student.lastName || ""}`.trim(),
          admissionNo: student.admissionNo || "",
          learnerType: student.learnerType === "external" ? "external" : "school",
        })),
      };
    }
    return { role: "admin" as const, teacherId: null, name: session.name, learnerType: null, children: [] };
  },

  /** A teacher may only change the course the office assigned to them. */
  async teacherOwnsCourse(courseId: string, teacherId: string) {
    await dbConnect();
    return Boolean(await Course.exists({ _id: courseId, teacherId }));
  },

  // —— Courses ——
  async listCourses(scope?: { teacherId?: string; studentId?: string; studentIds?: string[] }) {
    await dbConnect();
    if (scope?.teacherId) {
      return Course.find({ teacherId: scope.teacherId })
        .populate("teacherId", "firstName lastName employeeId")
        .sort({ createdAt: -1 })
        .lean();
    }
    const studentIds = scope?.studentIds?.length ? scope.studentIds : scope?.studentId ? [scope.studentId] : [];
    if (scope && ("studentIds" in scope || "studentId" in scope)) {
      if (!studentIds.length) return [];
      const enrolled = await Enrollment.find({
        studentId: { $in: studentIds },
        status: { $ne: "dropped" },
      })
        .select("courseId")
        .lean();
      const ids = enrolled.map((e) => e.courseId);
      return Course.find({ _id: { $in: ids } })
        .populate("teacherId", "firstName lastName employeeId")
        .sort({ createdAt: -1 })
        .lean();
    }
    return Course.find()
      .populate("teacherId", "firstName lastName employeeId")
      .sort({ createdAt: -1 })
      .lean();
  },

  async listExternalLearners() {
    await dbConnect();
    return Student.find({ learnerType: "external" })
      .select("admissionNo firstName lastName email phone status branchCode user createdAt")
      .sort({ firstName: 1, lastName: 1 })
      .lean();
  },

  async createExternalLearner(data: { firstName: string; lastName: string; email: string; phone?: string; branchCode?: string }) {
    await dbConnect();
    const email = data.email.trim().toLowerCase();
    if (await Student.exists({ email })) {
      throw new ServiceError("CONFLICT", "A learner profile already uses this email", 409);
    }
    let admissionNo = "";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      admissionNo = `EXT-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
      if (!await Student.exists({ admissionNo })) break;
      admissionNo = "";
    }
    if (!admissionNo) throw new ServiceError("CONFLICT", "Could not allocate an external learner ID. Retry.", 409);
    try {
      return await Student.create({
        admissionNo,
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        email,
        phone: data.phone?.trim() || undefined,
        branchCode: data.branchCode?.trim().toUpperCase() || undefined,
        learnerType: "external",
        status: "active",
      });
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        throw new ServiceError("CONFLICT", "An external learner profile already uses this email or ID", 409);
      }
      throw error;
    }
  },

  async createCourse(data: CourseInput) {
    await dbConnect();
    const outline = normalizeOutline(data.outline);
    assertUniqueOutlineIds(outline);
    await validateOutlineReferences(null, outline);
    return Course.create({
      ...data,
      branchCode: data.branchCode ? data.branchCode.toUpperCase() : undefined,
      teacherId: data.teacherId || undefined,
      startDate: parseOptionalDate(data.startDate ?? undefined),
      endDate: parseOptionalDate(data.endDate ?? undefined),
      outline,
    });
  },

  async updateCourse(id: string, data: CourseInput) {
    await dbConnect();
    const existing = await Course.findById(id).select("outline").lean();
    if (!existing) throw new ServiceError("NOT_FOUND", "Course not found", 404);
    const outline = normalizeOutline(data.outline, existing.outline as CourseOutline);
    assertUniqueOutlineIds(outline);
    await validateOutlineReferences(id, outline);
    const item = await Course.findByIdAndUpdate(
      id,
      {
        ...data,
        branchCode: data.branchCode ? data.branchCode.toUpperCase() : undefined,
        teacherId: data.teacherId || null,
        startDate: parseOptionalDate(data.startDate ?? undefined),
        endDate: parseOptionalDate(data.endDate ?? undefined),
        outline,
      },
      { new: true }
    ).populate("teacherId", "firstName lastName employeeId");
    if (!item) throw new ServiceError("NOT_FOUND", "Course not found", 404);
    return item;
  },

  /** Upsert research-backed project / maker course library with weekly outlines. */
  async seedProjectLibrary() {
    await dbConnect();
    const { PROJECT_COURSE_TEMPLATES } = await import("@/backend/data/courseOutlines");
    let created = 0;
    let updated = 0;
    for (const template of PROJECT_COURSE_TEMPLATES) {
      const existing = await Course.findOne({ code: template.code });
      if (existing) {
        const outline = normalizeOutline(template.outline as CourseOutline, existing.outline as CourseOutline);
        await Course.findByIdAndUpdate(existing._id, {
          title: template.title,
          description: template.description,
          mode: template.mode,
          level: template.level,
          durationWeeks: template.durationWeeks,
          fee: template.fee,
          maxSeats: template.maxSeats,
          outline,
          status: existing.status === "draft" ? "open" : existing.status,
        });
        updated += 1;
      } else {
        await Course.create({
          ...template,
          outline: normalizeOutline(template.outline as CourseOutline),
          status: "open",
        });
        created += 1;
      }
    }
    return { created, updated, total: PROJECT_COURSE_TEMPLATES.length };
  },

  async removeCourse(id: string) {
    await dbConnect();
    const item = await Course.findByIdAndDelete(id);
    if (!item) throw new ServiceError("NOT_FOUND", "Course not found", 404);
    await Lecture.deleteMany({ courseId: id });
    await Enrollment.deleteMany({ courseId: id });
    const materials = await Material.find({ courseId: id }).select("url").lean();
    for (const m of materials) await removeMaterialFile(m.url);
    await Material.deleteMany({ courseId: id });
    return { ok: true };
  },

  // —— Course catalogue (students browse and join) ——
  /** Courses open for joining, with seats left and, for a student, whether they have joined. */
  async catalogue(studentId?: string | string[] | null) {
    await dbConnect();
    const courses = await Course.find({ status: { $in: ["open", "ongoing"] } })
      .populate("teacherId", "firstName lastName")
      .sort({ startDate: 1, createdAt: -1 })
      .lean();
    const learnerIds = studentId ? (Array.isArray(studentId) ? studentId : [studentId]) : [];
    const learnerTypes = learnerIds.length
      ? await Student.find({ _id: { $in: learnerIds } }).select("_id learnerType").lean()
      : [];
    const audiences = new Set(learnerTypes.map((student) => student.learnerType === "external" ? "external" : "school"));
    const visibleCourses = learnerIds.length
      ? courses.filter((course) => audiences.has(course.audience === "external" ? "external" : "school") || course.audience === "both")
      : courses;
    const ids = visibleCourses.map((c) => c._id);
    const [seats, lectures, materials, mine] = await Promise.all([
      Enrollment.aggregate<{ _id: unknown; n: number }>([
        { $match: { courseId: { $in: ids }, status: { $in: ["pending", "active"] } } },
        { $group: { _id: "$courseId", n: { $sum: 1 } } },
      ]),
      Lecture.aggregate<{ _id: unknown; n: number }>([{ $match: { courseId: { $in: ids } } }, { $group: { _id: "$courseId", n: { $sum: 1 } } }]),
      Material.aggregate<{ _id: unknown; n: number }>([{ $match: { courseId: { $in: ids } } }, { $group: { _id: "$courseId", n: { $sum: 1 } } }]),
      studentId ? Enrollment.find({ studentId: { $in: Array.isArray(studentId) ? studentId : [studentId] }, courseId: { $in: ids } }).select("courseId status").lean() : Promise.resolve([]),
    ]);
    const n = (list: { _id: unknown; n: number }[], id: unknown) => list.find((x) => String(x._id) === String(id))?.n || 0;
    return visibleCourses.map((c) => {
      const t = c.teacherId as unknown as { firstName?: string; lastName?: string } | null;
      return {
        _id: String(c._id),
        code: c.code,
        title: c.title,
        description: c.description || "",
        mode: c.mode,
        level: c.level,
        fee: c.fee || 0,
        audience: c.audience || "school",
        credentialType: c.credentialType || "none",
        thumbnail: c.thumbnail || "",
        durationWeeks: c.durationWeeks,
        startDate: c.startDate || null,
        status: c.status,
        teacher: t?.firstName ? `${t.firstName} ${t.lastName || ""}`.trim() : "",
        seatsLeft: Math.max(0, (c.maxSeats || 0) - n(seats, c._id)),
        lectures: n(lectures, c._id),
        materials: n(materials, c._id),
        weeks: (c.outline || []).length,
        myStatus: (mine as { courseId: unknown; status: string }[]).find((e) => String(e.courseId) === String(c._id))?.status || null,
      };
    });
  },

  /** A student joins a course: free courses start at once; paid ones wait for the office (fee). */
  async selfEnroll(studentId: string, courseId: string) {
    await dbConnect();
    const [course, student] = await Promise.all([
      Course.findById(courseId).select("status fee title audience").lean(),
      Student.findById(studentId).select("status learnerType").lean(),
    ]);
    if (!course || !["open", "ongoing"].includes(course.status)) {
      throw new ServiceError("VALIDATION", "This course is not open for joining", 400);
    }
    if (!student || student.status !== "active") throw new ServiceError("FORBIDDEN", "An active learner profile is required to join this course", 403);
    const learnerType = student.learnerType === "external" ? "external" : "school";
    if (course.audience !== "both" && course.audience !== learnerType) {
      throw new ServiceError("FORBIDDEN", "This course is not open to this learner type", 403);
    }
    const existing = await Enrollment.findOne({ studentId, courseId }).lean();
    if (existing && existing.status !== "dropped") {
      throw new ServiceError("CONFLICT", existing.status === "pending" ? "Your request is already waiting for approval" : "You are already in this course", 409);
    }
    if (existing) await Enrollment.deleteOne({ _id: existing._id });
    const status = (course.fee || 0) > 0 ? "pending" : "active";
    const enrollment = await this.enroll({ courseId, studentId, status, progress: 0, feePaid: 0 });
    return { enrollment, status };
  },

  // —— Study materials ——
  /** A teacher sees materials of the courses they teach; a student those of their enrolled courses. */
  async listMaterials(courseId?: string | null, scope?: { teacherId?: string; studentId?: string; studentIds?: string[] }) {
    await dbConnect();
    const filter: Record<string, unknown> = {};
    if (courseId) filter.courseId = courseId;
    if (scope?.teacherId) {
      const mine = (await Course.find({ teacherId: scope.teacherId }).select("_id").lean()).map((c) => c._id);
      filter.courseId = courseId ? { $in: mine.filter((c) => String(c) === courseId) } : { $in: mine };
    }
    const studentIds = scope?.studentIds?.length ? scope.studentIds : scope?.studentId ? [scope.studentId] : [];
    if (scope && ("studentIds" in scope || "studentId" in scope)) {
      if (!studentIds.length) return Material.find({ _id: { $exists: false } }).lean();
      const enrolled = (
        await Enrollment.find({ studentId: { $in: studentIds }, status: { $in: ["active", "completed"] } }).select("courseId").lean()
      ).map((e) => e.courseId);
      filter.courseId = courseId ? { $in: enrolled.filter((c) => String(c) === courseId) } : { $in: enrolled };
    }
    return Material.find(filter)
      .populate("courseId", "code title")
      .populate("lectureId", "title")
      .sort({ createdAt: -1 })
      .lean();
  },

  async createMaterial(data: MaterialInput, userId?: string, scope?: { teacherId?: string }) {
    await dbConnect();
    const course = await Course.findById(data.courseId).select("teacherId").lean();
    if (!course) throw new ServiceError("NOT_FOUND", "Course not found", 404);
    if (scope?.teacherId && String(course.teacherId) !== scope.teacherId) {
      throw new ServiceError("FORBIDDEN", "You can add materials only to your own courses", 403);
    }
    return Material.create({ ...data, lectureId: data.lectureId || undefined, createdBy: userId || undefined });
  },

  async removeMaterial(id: string, scope?: { teacherId?: string }) {
    await dbConnect();
    const item = await Material.findById(id).populate("courseId", "teacherId").lean();
    if (!item) throw new ServiceError("NOT_FOUND", "Material not found", 404);
    const owner = (item.courseId as unknown as { teacherId?: unknown } | null)?.teacherId;
    if (scope?.teacherId && String(owner) !== scope.teacherId) {
      throw new ServiceError("FORBIDDEN", "You can remove materials only from your own courses", 403);
    }
    await Material.deleteOne({ _id: id });
    await removeMaterialFile(item.url);
    return { ok: true };
  },

  // —— Lectures ——
  async listLectures(
    courseId?: string | null,
    scope?: { teacherId?: string; studentId?: string; studentIds?: string[] }
  ) {
    await dbConnect();
    const filter: Record<string, unknown> = {};
    if (courseId) filter.courseId = courseId;
    if (scope?.teacherId) {
      const courseIds = (
        await Course.find({ teacherId: scope.teacherId }).select("_id").lean()
      ).map((c) => c._id);
      filter.$or = [{ teacherId: scope.teacherId }, { courseId: { $in: courseIds } }];
    }
    const studentIds = scope?.studentIds?.length ? scope.studentIds : scope?.studentId ? [scope.studentId] : [];
    if (scope && ("studentIds" in scope || "studentId" in scope)) {
      if (!studentIds.length) return Lecture.find({ _id: { $exists: false } }).lean();
      const enrolled = await Enrollment.find({
        studentId: { $in: studentIds },
        status: { $in: ["active", "completed"] },
      })
        .select("courseId")
        .lean();
      filter.courseId = { $in: enrolled.map((e) => e.courseId) };
    }
    return Lecture.find(filter)
      .populate("courseId", "code title")
      .populate("teacherId", "firstName lastName")
      .sort({ order: 1, scheduledAt: -1 })
      .lean();
  },

  async createLecture(data: LectureInput) {
    await dbConnect();
    return Lecture.create({
      ...data,
      teacherId: data.teacherId || undefined,
      scheduledAt: parseOptionalDate(data.scheduledAt ?? undefined),
    });
  },

  async updateLecture(id: string, data: LectureInput) {
    await dbConnect();
    const item = await Lecture.findByIdAndUpdate(
      id,
      {
        ...data,
        teacherId: data.teacherId || null,
        scheduledAt: parseOptionalDate(data.scheduledAt ?? undefined),
      },
      { new: true }
    )
      .populate("courseId", "code title")
      .populate("teacherId", "firstName lastName");
    if (!item) throw new ServiceError("NOT_FOUND", "Lecture not found", 404);
    return item;
  },

  async removeLecture(id: string) {
    await dbConnect();
    const item = await Lecture.findByIdAndDelete(id);
    if (!item) throw new ServiceError("NOT_FOUND", "Lecture not found", 404);
    return { ok: true };
  },

  // —— Enrollments ——
  async listEnrollments(
    courseId?: string | null,
    scope?: { teacherId?: string; studentId?: string; studentIds?: string[] }
  ) {
    await dbConnect();
    const filter: Record<string, unknown> = {};
    if (courseId) filter.courseId = courseId;
    if (scope?.studentIds?.length) filter.studentId = { $in: scope.studentIds };
    else if (scope?.studentId) filter.studentId = scope.studentId;
    if (scope?.teacherId) {
      const courseIds = (
        await Course.find({ teacherId: scope.teacherId }).select("_id").lean()
      ).map((c) => c._id);
      filter.courseId = courseId || { $in: courseIds };
    }
    return Enrollment.find(filter)
      .populate("courseId", "code title fee level mode branchCode thumbnail credentialType minimumProgressPercent audience")
      .populate("studentId", "firstName lastName admissionNo learnerType")
      .sort({ enrolledAt: -1 })
      .lean();
  },

  async enroll(data: EnrollmentInput) {
    await dbConnect();
    const [course, student] = await Promise.all([
      Course.findById(data.courseId),
      Student.findById(data.studentId).select("learnerType status"),
    ]);
    if (!course) throw new ServiceError("NOT_FOUND", "Course not found", 404);
    if (!student || student.status !== "active") throw new ServiceError("VALIDATION", "Choose an active learner", 400);
    const learnerType = student.learnerType === "external" ? "external" : "school";
    if (course.audience !== "both" && course.audience !== learnerType) {
      throw new ServiceError("VALIDATION", "This course is not open to the selected learner type", 400);
    }
    const count = await Enrollment.countDocuments({
      courseId: data.courseId,
      status: { $in: ["pending", "active"] },
    });
    if (count >= course.maxSeats) {
      throw new ServiceError("CONFLICT", "Course is full — no seats left", 409);
    }
    try {
      const enrollment = await Enrollment.create({
        ...data,
        enrolledAt: new Date(),
      });
      await syncEnrollmentFinance(enrollment, course);
      return enrollment;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("duplicate") || msg.includes("E11000")) {
        throw new ServiceError("CONFLICT", "Student already enrolled in this course", 409);
      }
      throw e;
    }
  },

  async updateEnrollment(id: string, data: EnrollmentInput) {
    await dbConnect();
    const item = await Enrollment.findByIdAndUpdate(id, data, { new: true })
      .populate("courseId", "code title fee level mode branchCode")
      .populate("studentId", "firstName lastName admissionNo");
    if (!item) throw new ServiceError("NOT_FOUND", "Enrollment not found", 404);
    const course =
      typeof item.courseId === "object" && item.courseId && "code" in item.courseId
        ? item.courseId
        : await Course.findById(data.courseId);
    await syncEnrollmentFinance(item, course as { code?: string; title?: string; fee?: number; branchCode?: string } | null);
    return item;
  },

  /** Student-safe progress update: only toggles a lecture on their own enrollment. */
  async markLectureComplete(
    enrollmentId: string,
    studentId: string,
    lectureId: string,
    completed: boolean
  ) {
    await dbConnect();
    const enrollment = await Enrollment.findOne({
      _id: enrollmentId,
      studentId,
      status: { $in: ["active", "completed"] },
    });
    if (!enrollment) {
      throw new ServiceError("NOT_FOUND", "Enrollment not found", 404);
    }
    const course = await Course.findById(enrollment.courseId).select("outline").lean();
    const courseChapters = (course?.outline || []) as unknown as LearningChapter[];
    if (courseChapters.some((chapter) => (chapter.topics || []).some((topic) => (topic.items || []).length))) {
      throw new ServiceError("VALIDATION", "This course uses topic completion rules. Use the My Course player to update progress.", 400);
    }
    const lecture = await Lecture.findOne({
      _id: lectureId,
      courseId: enrollment.courseId,
      status: { $ne: "cancelled" },
      $or: [
        { type: "recorded", recordingUrl: { $nin: [null, ""] } },
        { type: "live", status: "completed" },
      ],
    }).select("_id");
    if (!lecture) {
      throw new ServiceError("NOT_FOUND", "Lecture is not part of this course", 404);
    }

    const lectureIds = new Set<string>(
      ((enrollment.completedLectureIds || []) as Types.ObjectId[]).map(
        (value: Types.ObjectId) => String(value)
      )
    );
    if (completed) lectureIds.add(String(lecture._id));
    else lectureIds.delete(String(lecture._id));

    const totalLectures = await Lecture.countDocuments({
      courseId: enrollment.courseId,
      status: { $ne: "cancelled" },
      $or: [
        { type: "recorded", recordingUrl: { $nin: [null, ""] } },
        { type: "live", status: "completed" },
      ],
    });
    const validCompleted = await Lecture.countDocuments({
      _id: { $in: [...lectureIds] },
      courseId: enrollment.courseId,
      status: { $ne: "cancelled" },
      $or: [
        { type: "recorded", recordingUrl: { $nin: [null, ""] } },
        { type: "live", status: "completed" },
      ],
    });
    const progress =
      totalLectures > 0 ? Math.round((validCompleted / totalLectures) * 100) : 0;

    enrollment.completedLectureIds = [...lectureIds].map((id) => new Types.ObjectId(id));
    enrollment.progress = progress;
    enrollment.status = progress === 100 ? "completed" : "active";
    await enrollment.save();
    return enrollment.populate("courseId", "code title fee level mode branchCode");
  },

  async getCourseProgress(enrollmentId: string, scope?: { teacherId?: string; studentIds?: string[] }) {
    await dbConnect();
    const enrollment = await Enrollment.findById(enrollmentId);
    if (!enrollment || !["active", "completed"].includes(enrollment.status)) {
      throw new ServiceError("NOT_FOUND", "Active course enrollment not found", 404);
    }
    if (scope?.studentIds && !scope.studentIds.includes(String(enrollment.studentId))) {
      throw new ServiceError("NOT_FOUND", "Course enrollment not found", 404);
    }
    if (scope?.teacherId && !await Course.exists({ _id: enrollment.courseId, teacherId: scope.teacherId })) {
      throw new ServiceError("FORBIDDEN", "This course is outside your assigned courses", 403);
    }
    return computeEnrollmentProgress(enrollment);
  },

  async listCourseProgress(courseId: string, scope?: { teacherId?: string }) {
    await dbConnect();
    const course = await Course.findById(courseId).select("teacherId").lean();
    if (!course) throw new ServiceError("NOT_FOUND", "Course not found", 404);
    if (scope?.teacherId && String(course.teacherId || "") !== scope.teacherId) {
      throw new ServiceError("FORBIDDEN", "This course is outside your assigned courses", 403);
    }
    const enrollments = await Enrollment.find({ courseId, status: { $in: ["active", "completed"] } })
      .populate("studentId", "firstName lastName admissionNo learnerType")
      .sort({ enrolledAt: 1 })
      .exec();
    return Promise.all(enrollments.map(async (enrollment) => {
      const progress = await computeEnrollmentProgress(enrollment);
      return {
        ...progress,
        learner: enrollment.studentId,
        status: enrollment.status,
        enrolledAt: enrollment.enrolledAt,
      };
    }));
  },

  async updateCourseProgress(
    enrollmentId: string,
    studentId: string,
    action: "open" | "complete-reading" | "video-progress",
    data: { topicId?: string; itemId?: string; positionSeconds?: number; durationSeconds?: number },
  ) {
    await dbConnect();
    const enrollment = await Enrollment.findOne({
      _id: enrollmentId,
      studentId,
      status: { $in: ["active", "completed"] },
    });
    if (!enrollment) throw new ServiceError("NOT_FOUND", "Active course enrollment not found", 404);
    const course = await Course.findById(enrollment.courseId);
    if (!course) throw new ServiceError("NOT_FOUND", "Course not found", 404);
    const chapters = (course.outline || []) as unknown as LearningChapter[];
    const location = chapters.flatMap((chapter) => (chapter.topics || []).map((topic) => ({
      topic,
      items: topic.items || [],
    }))).find(({ topic, items }) =>
      (!data.topicId || topic.id === data.topicId) &&
      (!data.itemId || items.some((item) => item.id === data.itemId))
    );
    if (data.topicId && !location) throw new ServiceError("NOT_FOUND", "Topic is not part of this course", 404);
    const item = data.itemId ? location?.items.find((entry) => entry.id === data.itemId) : undefined;
    if (data.itemId && !item) throw new ServiceError("NOT_FOUND", "Learning item is not part of this course", 404);
    const now = new Date();
    const progressRecord = await CourseProgress.findOneAndUpdate(
      { enrollmentId: enrollment._id },
      {
        $setOnInsert: { courseId: enrollment.courseId, studentId: enrollment.studentId, completedItemIds: [], videos: [] },
        $set: { lastActivityAt: now, ...(data.topicId ? { lastTopicId: data.topicId } : {}), ...(data.itemId ? { lastItemId: data.itemId } : {}) },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    if (action === "complete-reading") {
      if (!item || (item.type !== "pdf" && item.type !== "note")) {
        throw new ServiceError("VALIDATION", "Only a PDF or note can be marked as read", 400);
      }
      await CourseProgress.updateOne(
        { _id: progressRecord._id },
        { $addToSet: { completedItemIds: item.id }, $set: { lastActivityAt: now } },
      );
    }
    if (action === "video-progress") {
      if (!item || item.type !== "video" || !item.videoDurationSeconds) {
        throw new ServiceError("VALIDATION", "This item is not a trackable video", 400);
      }
      const expectedDuration = item.videoDurationSeconds;
      const reportedDuration = data.durationSeconds || 0;
      if (Math.abs(reportedDuration - expectedDuration) > Math.max(5, expectedDuration * 0.05)) {
        throw new ServiceError("VALIDATION", "The video duration does not match the published course item", 400);
      }
      const currentVideos = progressRecord.videos as ICourseVideoProgress[];
      const previous = currentVideos.find((video) => video.itemId === item.id);
      const elapsed = previous?.lastSampleAt
        ? (now.getTime() - new Date(previous.lastSampleAt).getTime()) / 1000
        : 0;
      const advanced = (data.positionSeconds || 0) - (previous?.positionSeconds || 0);
      const watchedDelta = elapsed > 0 && elapsed <= 30 && advanced > 0 && advanced <= elapsed * 1.5 + 2
        ? Math.min(elapsed, advanced)
        : 0;
      const nextVideo = {
        itemId: item.id || "",
        positionSeconds: Math.min(expectedDuration, data.positionSeconds || 0),
        durationSeconds: expectedDuration,
        watchedSeconds: Math.min(expectedDuration, (previous?.watchedSeconds || 0) + watchedDelta),
        lastSampleAt: now,
      };
      progressRecord.videos = [
        ...currentVideos.filter((video) => video.itemId !== item.id),
        nextVideo,
      ];
      progressRecord.lastActivityAt = now;
      await progressRecord.save();
    }
    return computeEnrollmentProgress(enrollment);
  },

  async removeEnrollment(id: string) {
    await dbConnect();
    const item = await Enrollment.findByIdAndDelete(id);
    if (!item) throw new ServiceError("NOT_FOUND", "Enrollment not found", 404);
    await accountingService.removeBySource("elearning", id);
    await Fee.deleteMany({ notes: `EL-${id}` });
    return { ok: true };
  },

  // —— Diplomas ——
  // -- Programs and program awards --
  async listPrograms(scope?: { teacherId?: string; studentIds?: string[] }) {
    await dbConnect();
    const filter: Record<string, unknown> = scope?.teacherId || scope?.studentIds ? { status: "open" } : {};
    const programs = await Program.find(filter)
      .populate("courseIds", "code title level mode fee audience branchCode")
      .sort({ code: 1 })
      .lean<Array<{ courseIds: { _id: unknown }[] } & Record<string, unknown>>>();
    if (scope?.teacherId) {
      const owned = (await Course.find({ teacherId: scope.teacherId }).select("_id").lean()).map((c) => String(c._id));
      const visible = programs.filter((program) => program.courseIds.some((course) => owned.includes(String(course._id))));
      return visible;
    }
    if (scope?.studentIds) {
      const enrolled = await Enrollment.find({
        studentId: { $in: scope.studentIds },
        status: { $in: ["active", "completed"] },
      }).select("courseId").lean();
      const enrolledIds = new Set(enrolled.map((item) => String(item.courseId)));
      return programs.filter((program) => program.courseIds.some((course) => enrolledIds.has(String(course._id))));
    }
    return programs;
  },

  async programProgress(programId: string, scope?: { teacherId?: string; studentIds?: string[] }): Promise<ProgramProgressResult> {
    await dbConnect();
    const program = await Program.findById(programId)
      .populate("courseIds", "code title level mode audience branchCode")
      .lean<{ _id: unknown; code: string; title: string; description?: string; status: string; credentialType: "certificate" | "diploma"; issuerRoles: ("admin" | "teacher")[]; audience: string; level: string; thumbnail?: string; branchCode?: string; courseIds: { _id: unknown; code: string; title: string }[] } | null>();
    if (!program) throw new ServiceError("NOT_FOUND", "Program not found", 404);
    if (scope?.teacherId) {
      const owned = (await Course.find({ teacherId: scope.teacherId }).select("_id").lean()).map((c) => String(c._id));
      if (!program.courseIds.some((course) => owned.includes(String(course._id)))) {
        throw new ServiceError("FORBIDDEN", "This program is outside your assigned courses", 403);
      }
    }
    const studentIds = scope?.studentIds || [];
    if (studentIds.length > 1) {
      const learners = await Promise.all(studentIds.map((studentId) =>
        this.programProgress(programId, { ...scope, studentIds: [studentId] })
      ));
      const best = [...learners].sort((a, b) =>
        Number(b.eligible) - Number(a.eligible) || b.completed - a.completed || b.percent - a.percent
      )[0];
      return { ...best, learners: learners.map((item, index) => ({ studentId: item.studentId || String(studentIds[index]), completed: item.completed, percent: item.percent, eligible: item.eligible })) };
    }
    if (!studentIds.length) {
      const courses: ProgramCourseProgress[] = program.courseIds.map((course) => ({
        courseId: String(course._id),
        code: course.code,
        title: course.title,
        status: "not-selected",
        percent: 0,
        completed: false,
      }));
      return {
        program: {
          _id: String(program._id), code: program.code, title: program.title, description: program.description || "",
          status: program.status, credentialType: program.credentialType, issuerRoles: program.issuerRoles,
          audience: program.audience, level: program.level, thumbnail: program.thumbnail || "", branchCode: program.branchCode || "",
        },
        courses,
        selected: false,
        ...calculateProgramProgress(courses as ProgramCourseProgress[], 100),
      };
    }
    const enrollments = studentIds.length
      ? await Enrollment.find({ studentId: { $in: studentIds }, courseId: { $in: program.courseIds }, status: { $in: ["active", "completed"] } })
        .select("courseId studentId status progress")
        .lean()
      : [];
    const courses: ProgramCourseProgress[] = await Promise.all(program.courseIds.map(async (course): Promise<ProgramCourseProgress> => {
      const ref = course as unknown as { _id: unknown; code: string; title: string };
      const enrollment = enrollments.find((item) => String(item.courseId) === String(ref._id));
      let percent = enrollment?.progress || 0;
      if (enrollment && enrollment.status !== "completed") {
        const fullEnrollment = await Enrollment.findById(enrollment._id);
        if (!fullEnrollment) throw new ServiceError("NOT_FOUND", "Course enrollment not found", 404);
        const detail = await computeEnrollmentProgress(fullEnrollment);
        percent = detail.progress.percent;
      }
      return {
        courseId: String(ref._id),
        code: ref.code,
        title: ref.title,
        status: !enrollment ? "missing" : enrollment.status === "completed" || percent >= 100 ? "completed" : "active",
        percent,
        completed: enrollment ? enrollment.status === "completed" || percent >= 100 : false,
      };
    }));
    return {
      program: {
        _id: String(program._id),
        code: program.code,
        title: program.title,
        description: program.description || "",
        status: program.status,
        credentialType: program.credentialType,
        issuerRoles: program.issuerRoles,
        audience: program.audience,
        level: program.level,
        thumbnail: program.thumbnail || "",
        branchCode: program.branchCode || "",
      },
      courses,
      studentId: studentIds[0] || null,
      selected: true,
      ...calculateProgramProgress(courses as ProgramCourseProgress[], 100),
    };
  },

  async createProgram(data: ProgramInput) {
    await dbConnect();
    const courseIds = [...new Set(data.courseIds.map((id) => String(id)))];
    const found = await Course.countDocuments({ _id: { $in: courseIds } });
    if (found !== courseIds.length) throw new ServiceError("VALIDATION", "Every program course must exist", 400);
    try {
      return await Program.create({ ...data, code: data.code.trim().toUpperCase(), courseIds });
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) throw new ServiceError("CONFLICT", "Program code already exists", 409);
      throw error;
    }
  },

  async updateProgram(id: string, data: ProgramInput) {
    await dbConnect();
    const courseIds = [...new Set(data.courseIds.map((item) => String(item)))];
    const found = await Course.countDocuments({ _id: { $in: courseIds } });
    if (found !== courseIds.length) throw new ServiceError("VALIDATION", "Every program course must exist", 400);
    const program = await Program.findByIdAndUpdate(
      id,
      { ...data, code: data.code.trim().toUpperCase(), courseIds },
      { new: true, runValidators: true }
    ).populate("courseIds", "code title level mode fee audience branchCode");
    if (!program) throw new ServiceError("NOT_FOUND", "Program not found", 404);
    return program;
  },

  async removeProgram(id: string) {
    await dbConnect();
    const awards = await ProgramAward.countDocuments({ programId: id, status: "issued" });
    if (awards) throw new ServiceError("CONFLICT", "Revoke this program's awards before removing it", 409);
    const program = await Program.findByIdAndDelete(id);
    if (!program) throw new ServiceError("NOT_FOUND", "Program not found", 404);
    return { ok: true };
  },

  async listProgramAwards(scope?: { studentIds?: string[] }) {
    await dbConnect();
    const filter: Record<string, unknown> = { status: "issued" };
    if (scope?.studentIds) filter.studentId = { $in: scope.studentIds };
    return ProgramAward.find(filter)
      .populate("studentId", "firstName lastName admissionNo")
      .populate("programId", "code title credentialType")
      .sort({ issueDate: -1 })
      .lean();
  },

  async issueProgramAward(data: ProgramAwardInput, issuer: { role: string; userId?: string } = { role: "admin" }) {
    await dbConnect();
    const program = await Program.findById(data.programId);
    if (!program) throw new ServiceError("NOT_FOUND", "Program not found", 404);
    if (program.status !== "open") throw new ServiceError("VALIDATION", "This program is not open for awards", 400);
    if (!program.issuerRoles.includes(issuer.role as "admin" | "teacher")) {
      throw new ServiceError("FORBIDDEN", "Your role cannot issue this program award", 403);
    }
    const student = await Student.findById(data.studentId).select("firstName lastName status learnerType");
    if (!student || student.status !== "active") throw new ServiceError("VALIDATION", "Choose an active learner", 400);
    const progress = await this.programProgress(String(program._id), { studentIds: [String(student._id)] });
    if (!progress.eligible) {
      throw new ServiceError("VALIDATION", `Program is not complete: ${progress.remaining.join(", ")}`, 400);
    }
    const credentialType = data.credentialType || program.credentialType;
    if (credentialType !== program.credentialType) {
      throw new ServiceError("VALIDATION", "Award type does not match this program", 400);
    }
    if (data.status !== "revoked" && await ProgramAward.exists({ programId: program._id, studentId: student._id, status: "issued" })) {
      throw new ServiceError("CONFLICT", "This program award has already been issued", 409);
    }
    try {
      return await ProgramAward.create({
        ...data,
        programId: program._id,
        studentId: student._id,
        credentialType,
        awardNo: data.awardNo.trim().toUpperCase(),
        issueDate: parseOptionalDate(data.issueDate) ?? new Date(),
        issuedBy: issuer.userId ? new Types.ObjectId(issuer.userId) : undefined,
      });
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        throw new ServiceError("CONFLICT", "Program award number or learner award already exists", 409);
      }
      throw error;
    }
  },

  async removeProgramAward(id: string) {
    await dbConnect();
    const item = await ProgramAward.findByIdAndDelete(id);
    if (!item) throw new ServiceError("NOT_FOUND", "Program award not found", 404);
    return { ok: true };
  },

  async listDiplomas(scope?: { teacherId?: string; studentId?: string; studentIds?: string[] }) {
    await dbConnect();
    const filter: Record<string, unknown> = { status: "issued" };
    if (scope?.studentIds) filter.studentId = { $in: scope.studentIds };
    else if (scope?.studentId) filter.studentId = scope.studentId;
    if (scope?.teacherId) {
      const courseIds = (
        await Course.find({ teacherId: scope.teacherId }).select("_id").lean()
      ).map((c) => c._id);
      filter.courseId = { $in: courseIds };
    }
    return Diploma.find(filter)
      .populate("studentId", "firstName lastName admissionNo")
      .populate("courseId", "code title level")
      .sort({ issueDate: -1 })
      .lean();
  },

  async diploma(id: string) {
    await dbConnect();
    const item = await Diploma.findById(id)
      .populate("studentId", "firstName lastName admissionNo parentName branchCode")
      .populate("courseId", "code title level mode durationWeeks branchCode")
      .lean();
    if (!item || item.status !== "issued") throw new ServiceError("NOT_FOUND", "Issued diploma not found", 404);

    const student = item.studentId as unknown as {
      _id: unknown;
      firstName: string;
      lastName?: string;
      admissionNo: string;
      parentName?: string;
      branchCode?: string;
    } | null;
    const course = item.courseId as unknown as {
      _id: unknown;
      code: string;
      title: string;
      level: string;
      mode: string;
      durationWeeks: number;
      branchCode?: string;
    } | null;
    if (!student?._id || !course?._id) {
      throw new ServiceError("NOT_FOUND", "Diploma student or course could not be found", 404);
    }
    return {
      diplomaNo: item.diplomaNo,
      title: item.title,
      issueDate: item.issueDate,
      grade: item.grade || "",
      student: {
        _id: String(student._id),
        name: `${student.firstName} ${student.lastName || ""}`.trim(),
        admissionNo: student.admissionNo,
        parentName: student.parentName || "",
      },
      course: {
        code: course.code,
        title: course.title,
        level: course.level,
        mode: course.mode,
        durationWeeks: course.durationWeeks,
      },
      head: await letterhead(student.branchCode || course.branchCode),
    };
  },

  /**
   * A diploma certifies a finished course: the student must be enrolled in it and have
   * completed it, and a course earns one diploma per student.
   */
  async issueDiploma(
    data: DiplomaInput,
    issuer: { issuerRole: string; teacherId?: string } = { issuerRole: "admin" },
  ) {
    await dbConnect();
    let enrollmentId: string | undefined;
    let credentialType: "certificate" | "diploma" = data.credentialType || "diploma";
    if (data.status !== "revoked") {
      const enrollment = await Enrollment.findOne({ courseId: data.courseId, studentId: data.studentId });
      if (!enrollment) {
        throw new ServiceError("VALIDATION", "This student is not enrolled in the course, so a diploma cannot be issued", 400);
      }
      if (!["active", "completed"].includes(enrollment.status)) {
        throw new ServiceError("VALIDATION", "The learner's enrollment must be active before issuing a credential", 400);
      }
      const course = await Course.findById(data.courseId);
      if (!course) throw new ServiceError("NOT_FOUND", "Course not found", 404);
      if (course.credentialType !== "none") {
        credentialType = course.credentialType;
        if (data.credentialType && data.credentialType !== credentialType) {
          throw new ServiceError("VALIDATION", "The requested credential type does not match this course", 400);
        }
        if (!course.issuerRoles.includes(issuer.issuerRole as "admin" | "teacher")) {
          throw new ServiceError("FORBIDDEN", "Your role is not permitted to issue this course credential", 403);
        }
        if (issuer.issuerRole === "teacher" && (!issuer.teacherId || String(course.teacherId || "") !== issuer.teacherId)) {
          throw new ServiceError("FORBIDDEN", "Only the assigned course teacher can issue this credential", 403);
        }
        const progress = await computeEnrollmentProgress(enrollment);
        if (!progress.credential.eligible) {
          throw new ServiceError("VALIDATION", `Credential is not eligible: ${progress.credential.remaining.join(" ")}`, 400);
        }
        enrollmentId = String(enrollment._id);
        const already = await Diploma.exists({ enrollmentId, credentialType, status: "issued" });
        if (already) throw new ServiceError("CONFLICT", "This credential has already been issued for the enrollment", 409);
      } else {
        const courseChapters = (course.outline || []) as unknown as LearningChapter[];
        const hasStructuredItems = courseChapters.some((chapter) =>
          (chapter.topics || []).some((topic) => (topic.items || []).length > 0),
        );
        if (hasStructuredItems) {
          throw new ServiceError("VALIDATION", "This course does not have a credential configured", 400);
        }
        if (enrollment.status !== "completed" && (enrollment.progress || 0) < 100) {
          throw new ServiceError(
            "VALIDATION",
            `The course is not completed yet (${enrollment.progress || 0}% done). Mark the enrollment completed before issuing a diploma`,
            400
          );
        }
        const already = await Diploma.exists({ courseId: data.courseId, studentId: data.studentId, status: "issued" });
        if (already) throw new ServiceError("CONFLICT", "A diploma for this course has already been issued to this student", 409);
      }
    }
    try {
      return await Diploma.create({
        ...data,
        enrollmentId,
        credentialType,
        issueDate: parseOptionalDate(data.issueDate) ?? new Date(),
      });
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        throw new ServiceError("CONFLICT", "This credential has already been issued for the enrollment", 409);
      }
      throw error;
    }
  },

  async removeDiploma(id: string) {
    await dbConnect();
    const item = await Diploma.findByIdAndDelete(id);
    if (!item) throw new ServiceError("NOT_FOUND", "Diploma not found", 404);
    return { ok: true };
  },

  async listQuizzes(courseId?: string | null, scope?: { teacherId?: string; studentId?: string; studentIds?: string[] }) {
    await dbConnect();
    const filter: Record<string, unknown> = { active: true };
    if (scope?.teacherId) {
      const courseIds = (
        await Course.find({ teacherId: scope.teacherId }).select("_id").lean()
      ).map((c) => c._id);
      if (courseId && !courseIds.some((id) => String(id) === courseId)) {
        throw new ServiceError("FORBIDDEN", "This quiz is outside your assigned courses", 403);
      }
      filter.courseId = courseId || { $in: courseIds };
    }
    const studentIds = scope?.studentIds?.length ? scope.studentIds : scope?.studentId ? [scope.studentId] : [];
    if (scope && ("studentIds" in scope || "studentId" in scope)) {
      if (!studentIds.length) return [];
      const enrolled = (
        await Enrollment.find({ studentId: { $in: studentIds }, status: { $in: ["active", "completed"] } })
          .select("courseId")
          .lean()
      ).map((e) => e.courseId);
      if (courseId && !enrolled.some((id) => String(id) === courseId)) {
        throw new ServiceError("FORBIDDEN", "This quiz is outside your enrolled courses", 403);
      }
      filter.courseId = courseId || { $in: enrolled };
    }
    const quizzes = await Quiz.find(filter)
      .populate("courseId", "code title")
      .sort({ updatedAt: -1 })
      .lean();
    const studentScoped = Boolean(scope && ("studentIds" in scope || "studentId" in scope));
    if (!studentScoped) return quizzes;
    return quizzes.map((quiz) => ({
      ...quiz,
      questions: quiz.questions.map((question: { prompt: string; options: string[] }) => ({
        prompt: question.prompt,
        options: question.options,
      })),
    }));
  },

  async createQuiz(data: QuizInput, scope?: { teacherId?: string | null }) {
    await dbConnect();
    if (scope && "teacherId" in scope) {
      if (!scope.teacherId || !(await Course.exists({ _id: data.courseId, teacherId: scope.teacherId }))) {
        throw new ServiceError("FORBIDDEN", "You can only create quizzes for your assigned courses", 403);
      }
    }
    return Quiz.create(data);
  },

  async removeQuiz(id: string, scope?: { teacherId?: string | null }) {
    await dbConnect();
    if (scope && "teacherId" in scope) {
      if (!scope.teacherId) throw new ServiceError("FORBIDDEN", "Teacher profile is not linked", 403);
      const quiz = await Quiz.findById(id).select("courseId").lean();
      if (!quiz) throw new ServiceError("NOT_FOUND", "Quiz not found", 404);
      if (!(await Course.exists({ _id: quiz.courseId, teacherId: scope.teacherId }))) {
        throw new ServiceError("FORBIDDEN", "You can only manage quizzes for your assigned courses", 403);
      }
    }
    const item = await Quiz.findByIdAndDelete(id);
    if (!item) throw new ServiceError("NOT_FOUND", "Quiz not found", 404);
    await QuizAttempt.deleteMany({ quizId: id });
    return { ok: true };
  },

  async startQuiz(data: QuizAttemptInput, session: SessionUser) {
    await dbConnect();
    if (session.role !== "student") {
      throw new ServiceError("FORBIDDEN", "Only the signed-in student can submit a quiz attempt", 403);
    }
    const quiz = await Quiz.findById(data.quizId!).lean();
    if (!quiz) throw new ServiceError("NOT_FOUND", "Quiz not found", 404);
    if (!quiz.active) throw new ServiceError("VALIDATION", "This quiz is no longer active", 400);
    const student = await resolveStudent(session);
    if (!student) throw new ServiceError("VALIDATION", "Student profile not linked", 400);
    const enrollment = await Enrollment.exists({
      courseId: quiz.courseId,
      studentId: student._id,
      status: { $in: ["active", "completed"] },
    });
    if (!enrollment) throw new ServiceError("FORBIDDEN", "You must be enrolled in this course to submit its quiz", 403);
    const existing = await QuizAttempt.findOne({ quizId: quiz._id, studentId: student._id, status: "in-progress" }).sort({ startedAt: -1 });
    if (existing) return { attempt: existing, quiz };
    const submitted = await QuizAttempt.countDocuments({ quizId: quiz._id, studentId: student._id, status: { $ne: "in-progress" } });
    if (quiz.attemptLimit > 0 && submitted >= quiz.attemptLimit) {
      throw new ServiceError("VALIDATION", "You have used all attempts allowed for this quiz", 400);
    }
    let attempt;
    try {
      attempt = await QuizAttempt.create({ quizId: quiz._id, studentId: student._id, answers: [], status: "in-progress", startedAt: new Date() });
    } catch (error) {
      if ((error as { code?: number })?.code !== 11000) throw error;
      const concurrent = await QuizAttempt.findOne({ quizId: quiz._id, studentId: student._id, status: "in-progress" }).sort({ startedAt: -1 });
      if (!concurrent) throw error;
      attempt = concurrent;
    }
    return { attempt, quiz };
  },

  async submitQuiz(data: QuizAttemptInput, session: SessionUser) {
    await dbConnect();
    if (session.role !== "student") throw new ServiceError("FORBIDDEN", "Only the signed-in student can submit a quiz attempt", 403);
    const student = await resolveStudent(session);
    if (!student) throw new ServiceError("VALIDATION", "Student profile not linked", 400);
    const attempt = await QuizAttempt.findOne({ _id: data.attemptId, studentId: student._id, status: "in-progress" });
    if (!attempt) throw new ServiceError("NOT_FOUND", "Open quiz attempt not found", 404);
    const quiz = await Quiz.findById(attempt.quizId).lean();
    if (!quiz) throw new ServiceError("NOT_FOUND", "Quiz not found", 404);
    if (!quiz.active) throw new ServiceError("VALIDATION", "This quiz is no longer active", 400);
    const enrollment = await Enrollment.exists({ courseId: quiz.courseId, studentId: student._id, status: { $in: ["active", "completed"] } });
    if (!enrollment) throw new ServiceError("FORBIDDEN", "You must be enrolled in this course to submit its quiz", 403);
    if (!data.answers || data.answers.length !== quiz.questions.length || data.answers.some((answer, index) =>
      !Number.isInteger(answer) || answer < -1 || answer >= quiz.questions[index].options.length
    )) throw new ServiceError("VALIDATION", "Answers do not match this quiz", 400);
    const answers = data.answers!;
    const expired = quiz.durationMin > 0 && Date.now() >= attempt.startedAt.getTime() + quiz.durationMin * 60_000;
    if (!expired && answers.some((answer) => answer < 0)) {
      throw new ServiceError("VALIDATION", "Answer every question before submitting", 400);
    }

    let score = 0;
    quiz.questions.forEach((q: { correctIndex: number }, i: number) => {
      if (Number(answers[i]) === q.correctIndex) score += 1;
    });
    const total = quiz.questions.length || 1;
    const percent = Math.round((score / total) * 100);
    const passed = percent >= (quiz.passPercent || 50);

    const submittedAt = new Date();
    const saved = await QuizAttempt.findOneAndUpdate(
      { _id: attempt._id, studentId: student._id, status: "in-progress" },
      { $set: { answers, score, percent, passed, status: "submitted", submittedAt } },
      { new: true }
    );
    if (!saved) throw new ServiceError("CONFLICT", "This quiz attempt has already been submitted", 409);
    return saved;
  },

  async saveQuizProgress(data: QuizAttemptInput, session: SessionUser) {
    await dbConnect();
    if (session.role !== "student") throw new ServiceError("FORBIDDEN", "Only the signed-in student can save a quiz attempt", 403);
    const student = await resolveStudent(session);
    if (!student) throw new ServiceError("VALIDATION", "Student profile not linked", 400);
    const attempt = await QuizAttempt.findOne({ _id: data.attemptId, studentId: student._id, status: "in-progress" });
    if (!attempt) throw new ServiceError("NOT_FOUND", "Open quiz attempt not found", 404);
    const quiz = await Quiz.findById(attempt.quizId).lean();
    if (!quiz) throw new ServiceError("NOT_FOUND", "Quiz not found", 404);
    if (quiz.durationMin > 0 && Date.now() >= attempt.startedAt.getTime() + quiz.durationMin * 60_000) {
      throw new ServiceError("VALIDATION", "The quiz time has ended. Submit your saved answers to finish", 400);
    }
    if (!data.answers || data.answers.length !== quiz.questions.length || data.answers.some((answer, index) =>
      !Number.isInteger(answer) || answer < -1 || answer >= quiz.questions[index].options.length
    )) throw new ServiceError("VALIDATION", "Answers do not match this quiz", 400);
    return QuizAttempt.findOneAndUpdate(
      { _id: attempt._id, studentId: student._id, status: "in-progress" },
      { $set: { answers: data.answers } },
      { new: true }
    );
  },

  async listAttempts(quizId?: string | null, scope?: { teacherId?: string; studentId?: string; studentIds?: string[] }) {
    await dbConnect();
    const filter: Record<string, unknown> = {};
    if (scope && "teacherId" in scope) {
      if (!scope.teacherId) return [];
      const courseIds = (await Course.find({ teacherId: scope.teacherId }).distinct("_id"));
      const quizIds = await Quiz.find({ courseId: { $in: courseIds } }).distinct("_id");
      if (quizId && !quizIds.some((id) => String(id) === quizId)) {
        throw new ServiceError("FORBIDDEN", "This quiz is outside your assigned courses", 403);
      }
      filter.quizId = quizId || { $in: quizIds };
    } else if (quizId) {
      filter.quizId = quizId;
    }
    if (scope && "studentIds" in scope) filter.studentId = { $in: scope.studentIds || [] };
    else if (scope?.studentId) filter.studentId = scope.studentId;
    return QuizAttempt.find(filter)
      .populate("studentId", "firstName lastName admissionNo")
      .populate("quizId", "title passPercent")
      .sort({ submittedAt: -1 })
      .lean();
  },
};

/* ══ Academics: syllabus, lesson plans, papers, date sheets, tutor ══ */

/**
 * Academics engine (no outside AI): drafts a syllabus for a class/subject from the built-in
 * curriculum, writes lesson plans, generates question papers (question bank first, then
 * built-in templates and computed maths problems with an answer key), drafts date sheets,
 * explains topics like a tutor, and tracks syllabus progress.
 */

type ClassLite = { _id: unknown; name: string; section?: string; stage?: string; level?: number; subjects?: { _id: unknown; name: string; code?: string }[] };
type SubjectLite = { _id: unknown; name: string; code?: string };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Small seeded random generator so the same seed gives the same paper. */
function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: () => number, a: T[]) => a[Math.floor(r() * a.length)];
const int = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
function shuffle<T>(r: () => number, a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** Optional planning fields of a syllabus unit, trimmed and bounded. Missing values are simply left out. */
export function syllabusPlanning(u: Partial<ISyllabusUnit>) {
  const objectives = (Array.isArray(u.objectives) ? u.objectives : []).map((item) => String(item).trim().slice(0, 200)).filter(Boolean).slice(0, 10);
  const periods = Math.round(Number(u.periods));
  const periodMinutes = Math.round(Number(u.periodMinutes));
  const planned = u.plannedOn ? new Date(u.plannedOn) : null;
  return {
    ...(objectives.length ? { objectives } : {}),
    ...(Number.isFinite(periods) && periods > 0 ? { periods: Math.min(periods, 40) } : {}),
    ...(Number.isFinite(periodMinutes) && periodMinutes >= 5 ? { periodMinutes: Math.min(periodMinutes, 240) } : {}),
    ...(planned && !Number.isNaN(planned.getTime()) ? { plannedOn: planned } : {}),
  };
}

export function academicYearNow() {
  const d = new Date();
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; // session starts in April
  return `${y}-${String(y + 1).slice(2)}`;
}

async function load(classId: string, subjectId: string) {
  if (!isValidObjectId(classId) || !isValidObjectId(subjectId)) throw new ServiceError("VALIDATION", "Choose the class and the subject", 400);
  await dbConnect();
  const [cls, subject] = await Promise.all([
    ClassModel.findById(classId).select("name section stage level").lean<ClassLite | null>(),
    Subject.findById(subjectId).select("name code").lean<SubjectLite | null>(),
  ]);
  if (!cls || !subject) throw new ServiceError("NOT_FOUND", "Class or subject not found", 404);
  const { band, grade } = bandOf(cls);
  return { cls, subject, band, grade, family: familyOf(subject) };
}

/* ── maths problem generator ──────────────────────────────────────── */

type Gen = { q: string; a: string };

function mathProblem(r: () => number, band: Band, grade: number, hint = ""): Gen {
  const h = hint.toLowerCase();
  const big = band === "primary" ? Math.pow(10, Math.min(grade + 1, 5)) : 10000;
  const gens: Record<string, () => Gen> = {
    add: () => { const a = int(r, big / 10, big), b = int(r, big / 10, big); return { q: `Add: ${a.toLocaleString()} + ${b.toLocaleString()}`, a: (a + b).toLocaleString() }; },
    sub: () => { const a = int(r, big / 5, big), b = int(r, 1, a); return { q: `Subtract: ${a.toLocaleString()} − ${b.toLocaleString()}`, a: (a - b).toLocaleString() }; },
    mul: () => { const a = int(r, 12, grade <= 3 ? 99 : 999), b = int(r, 2, grade <= 3 ? 9 : 99); return { q: `Multiply: ${a} × ${b}`, a: (a * b).toLocaleString() }; },
    div: () => { const b = int(r, 2, grade <= 3 ? 9 : 25), q = int(r, 5, grade <= 3 ? 50 : 400), rem = int(r, 0, b - 1); return { q: `Divide ${b * q + rem} by ${b}. Write the quotient and remainder.`, a: `Quotient ${q}, remainder ${rem}` }; },
    hcf: () => { const g = int(r, 2, 12), a = g * int(r, 2, 9), b = g * int(r, 2, 9); const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x); const H = gcd(a, b); return { q: `Find the HCF and LCM of ${a} and ${b}.`, a: `HCF ${H}, LCM ${(a * b) / H}` }; },
    frac: () => { const d = pick(r, [4, 6, 8, 10, 12]), x = int(r, 1, d - 1), y = int(r, 1, d - 1); const s = x + y; const gcd = (p: number, q: number): number => (q ? gcd(q, p % q) : p); const g = gcd(s, d); return { q: `Add the fractions: ${x}/${d} + ${y}/${d}`, a: `${s / g}/${d / g}${s > d ? ` (= ${Math.floor(s / d)} ${(s % d) / g ? `${(s % d) / g}/${d / g}` : ""})` : ""}`.trim() }; },
    pct: () => { const p = pick(r, [5, 10, 12, 15, 20, 25, 40, 50]), n = int(r, 2, 40) * 50; return { q: `Find ${p}% of Rs. ${n.toLocaleString()}.`, a: `Rs. ${((p * n) / 100).toLocaleString()}` }; },
    area: () => { const l = int(r, 4, 40), w = int(r, 3, 30); return { q: `A rectangular room is ${l} m long and ${w} m wide. Find its perimeter and area.`, a: `Perimeter ${2 * (l + w)} m, area ${l * w} m²` }; },
    profit: () => { const cp = int(r, 20, 200) * 50, p = pick(r, [10, 15, 20, 25]); return { q: `A shopkeeper buys an item for Rs. ${cp.toLocaleString()} and sells it at ${p}% profit. Find the selling price.`, a: `Rs. ${(cp + (cp * p) / 100).toLocaleString()}` }; },
    eq: () => { const x = int(r, -9, 15), a = int(r, 2, 9), b = int(r, -20, 20); return { q: `Solve: ${a}x ${b >= 0 ? "+" : "−"} ${Math.abs(b)} = ${a * x + b}`, a: `x = ${x}` }; },
    expo: () => { const b = int(r, 2, 5), m = int(r, 2, 5), n = int(r, 1, 4); return { q: `Simplify: ${b}^${m} × ${b}^${n}`, a: `${b}^${m + n} = ${Math.pow(b, m + n).toLocaleString()}` }; },
    pyth: () => { const t = pick(r, [[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17], [9, 12, 15]]); return { q: `The two shorter sides of a right-angled triangle are ${t[0]} cm and ${t[1]} cm. Find the hypotenuse.`, a: `${t[2]} cm` }; },
    mean: () => { const xs = Array.from({ length: 5 }, () => int(r, 10, 99)); return { q: `Find the mean of: ${xs.join(", ")}`, a: `${Math.round((xs.reduce((t, x) => t + x, 0) / 5) * 100) / 100}` }; },
    quad: () => { const p = int(r, -6, 6) || 1, q = int(r, -6, 6) || 2; const b = -(p + q), c = p * q; return { q: `Solve by factorisation: x² ${b >= 0 ? "+" : "−"} ${Math.abs(b)}x ${c >= 0 ? "+" : "−"} ${Math.abs(c)} = 0`, a: `x = ${p} or x = ${q}` }; },
    circle: () => { const rad = int(r, 2, 21); return { q: `Find the circumference and area of a circle of radius ${rad} cm (π = 22/7).`, a: `Circumference ${Math.round(2 * (22 / 7) * rad * 100) / 100} cm, area ${Math.round((22 / 7) * rad * rad * 100) / 100} cm²` }; },
  };
  const byHint: [RegExp, string[]][] = [
    [/hcf|lcm|factor|multiple|prime/, ["hcf"]],
    [/fraction/, ["frac"]],
    [/percent|profit|zakat|ratio/, ["pct", "profit"]],
    [/area|perimeter|measure|circle|volume/, band === "primary" ? ["area"] : ["area", "circle"]],
    [/equation|algebra|linear/, ["eq"]],
    [/exponent|power|logarithm/, ["expo"]],
    [/pythag|triangle|geometr|trigon/, ["pyth"]],
    [/statistic|mean|data|information/, ["mean"]],
    [/quadratic/, ["quad"]],
    [/multipl/, ["mul"]],
    [/divi/, ["div"]],
    [/addition|subtract|place value|number/, ["add", "sub"]],
  ];
  const hit = byHint.find(([re]) => re.test(h));
  const pool = hit ? hit[1] : band === "primary" ? (grade <= 2 ? ["add", "sub"] : ["add", "sub", "mul", "div", "frac", "area", "hcf"]) : band === "middle" ? ["pct", "profit", "eq", "expo", "pyth", "mean", "circle"] : ["eq", "quad", "expo", "pyth", "mean", "circle"];
  return gens[pick(r, pool)]();
}

/* ── question templates ───────────────────────────────────────────── */

const SHORT_T = ["Define {t}.", "What is meant by {t}? Give one example.", "Write two important points about {t}.", "Why is {t} important?", "Write a short note on {t}."];
const LONG_T = ["Explain {t} in detail with examples.", "Describe {t}. Draw a diagram where it helps.", "Write a detailed note on {t} and its importance.", "Discuss {t} with the help of examples from daily life."];
const ENG_SHORT = ["Use these words in sentences: {w}.", "Write the meaning of: {w}.", "Correct the sentence and rewrite it.", "Change into passive voice: \"The teacher checks the copies.\""];
const ENG_LONG = ["Write an essay on \"My School\" (150–200 words).", "Write an application to your principal for two days' leave.", "Write a letter to your friend telling about your summer vacation.", "Write a story with the moral \"Honesty is the best policy\"."];

function templated(r: () => number, family: Family, type: "short" | "long", topic: string) {
  if (family === "english" && r() < 0.5) return type === "short" ? pick(r, ENG_SHORT).replace("{w}", "honest, beautiful, quickly") : pick(r, ENG_LONG);
  return pick(r, type === "short" ? SHORT_T : LONG_T).replace("{t}", topic);
}

/* ── service ──────────────────────────────────────────────────────── */

export type PaperInput = { classId: string; subjectId: string; units?: number[]; totalMarks?: number; mcq?: number; short?: number; long?: number; term?: string; minutes?: number; seed?: number };
export type PaperQ = { text: string; options?: string[]; answer?: string; marks: number; source: "bank" | "generated" };
export type Paper = {
  school: string;
  className: string;
  subject: string;
  term: string;
  minutes: number;
  totalMarks: number;
  seed: number;
  sections: { title: string; instructions: string; questions: PaperQ[] }[];
  fromBank: number;
  generated: number;
};

/** A teacher may only change a syllabus for a class and subject assigned to them. */
async function assertSyllabusEditor(session: SessionUser, classId: unknown, subjectId: unknown) {
  if (session.role !== "teacher") return;
  const teacher = await resolveTeacher(session);
  if (!teacher?.classes?.some((id: unknown) => String(id) === String(classId)) ||
      !teacher.subjects?.some((id: unknown) => String(id) === String(subjectId))) {
    throw new ServiceError("FORBIDDEN", "This syllabus is not assigned to you", 403);
  }
}

export const academicService = {
  /** Draft a syllabus (not saved) for a class and subject. */
  /**
   * Add the ready-made Play Group / Nursery syllabus and interactive lessons for each matching class and subject.
   * Anything that already exists is left untouched, so edits made by teachers are never overwritten.
   */
  async seedEarlyYears(opts: { classId?: string; publish?: boolean } = {}, session?: SessionUser) {
    await dbConnect();
    const year = academicYearNow();
    const classes = await ClassModel.find(opts.classId && isValidObjectId(opts.classId) ? { _id: opts.classId } : {}).select("name subjects").populate("subjects", "name code").lean<{
      _id: unknown; name: string; subjects: { _id: unknown; name: string; code?: string }[];
    }[]>();
    let syllabi = 0;
    let lessons = 0;
    let kept = 0;
    const gaps: string[] = [];
    for (const cls of classes) {
      const level = earlyYearsLevel(cls.name);
      if (!level) continue;
      for (const subject of cls.subjects) {
        const key = earlyYearsSubjectKey(subject);
        const units = key ? EARLY_PACK[level][key] : undefined;
        if (!units) { gaps.push(cls.name + " — " + subject.name); continue; }
        const syllabusUnits = units.map((unit, index) => ({
          no: index + 1,
          title: unit.title,
          idea: unit.idea,
          topics: unit.topics,
          term: unit.term,
          weekFrom: unit.weeks[0],
          weekTo: unit.weeks[1],
          status: "pending" as const,
          objectives: unit.objectives,
          periods: unit.periods,
          periodMinutes: 30,
        }));
        const result = await Syllabus.updateOne(
          { classId: cls._id, subjectId: subject._id, academicYear: year },
          { $setOnInsert: { title: `${cls.name} ${subject.name}`, totalWeeks: 36, units: syllabusUnits, notes: "Ready-made starter. Edit, publish, unpublish or delete it any time.", board: defaultSourceFor(key as EarlySubjectKey), published: opts.publish !== false, ...(session ? { createdBy: session.id } : {}) } },
          { upsert: true },
        );
        if (result.upsertedCount) syllabi++; else kept++;
        for (const unit of units) {
          if (await VisualLesson.exists({ classId: cls._id, subjectId: subject._id, unit: unit.title })) continue;
          const l = unit.lesson;
          const flashcards = (l.cards || []).map(([front, back]) => ({ front, back }));
          const matching = (l.match || []).map(([left, right]) => ({ left, right }));
          await VisualLesson.create({
            classId: cls._id,
            subjectId: subject._id,
            unit: unit.title,
            topic: unit.topics[0] || unit.title,
            ageBand: level === "play" || level === "nursery" || level === "prep" ? "early" : level === "class6" || level === "class7" || level === "class8" ? "middle" : level === "class9" || level === "class10" || level === "class11" || level === "class12" ? "senior" : "primary",
            language: l.language || "bilingual",
            summary: l.summary,
            status: opts.publish !== false ? "published" : "draft",
            interactive: {
              symbol: l.symbol,
              word: l.word,
              ...(flashcards.length ? { flashcards } : {}),
              ...(matching.length ? { matching } : {}),
              ...(l.rhyme ? { rhyme: { title: l.rhyme[0], lines: l.rhyme[1] } } : {}),
              ...(l.quiz ? { prompt: l.quiz[0], choices: l.quiz[1], correctChoice: l.quiz[2] } : {}),
              ...(l.trace ? { tracing: true } : {}),
              ...(l.memory && matching.length >= 2 ? { memory: true } : {}),
            },
            practice: unit.objectives.map((prompt) => ({ prompt })),
            ...(session ? { createdBy: session.id } : {}),
          });
          lessons++;
        }
      }
    }
    return { syllabi, lessons, kept, gaps, year };
  },

  async seedClassSyllabi() {
    await dbConnect();
    const year = academicYearNow();
    // Play Group and Nursery have a complete ready-made pack, including Art, Rhymes and Play which have no generic outline.
    const early = await academicService.seedEarlyYears({ publish: false });
    const classes = await ClassModel.find().select("name stage subjects").populate("subjects", "name code").lean<{
      _id: unknown; name: string; stage?: string; subjects: { _id: unknown; name: string; code: string }[];
    }[]>();
    const existing = await Syllabus.find({ academicYear: year }).select("classId subjectId").lean<{ classId: unknown; subjectId: unknown }[]>();
    const saved = new Set(existing.map((item) => String(item.classId) + ":" + String(item.subjectId)));
    let created = 0;
    let skipped = 0;
    const gaps: string[] = [];
    for (const cls of classes) {
      if (!cls.subjects.length) gaps.push(cls.name + " — no assigned subjects");
      for (const subject of cls.subjects) {
        const key = String(cls._id) + ":" + String(subject._id);
        if (saved.has(key)) { skipped++; continue; }
        const family = familyOf(subject);
        if (family === "general" || !KB[family]?.[bandOf(cls).band]) {
          gaps.push(cls.name + " — " + subject.name);
          continue;
        }
        const draft = await academicService.draftSyllabus(String(cls._id), String(subject._id), { year });
        try {
          const result = await Syllabus.updateOne(
            { classId: draft.classId, subjectId: draft.subjectId, academicYear: year },
            { $setOnInsert: { title: draft.title, totalWeeks: draft.totalWeeks, units: draft.units, notes: draft.note } },
            { upsert: true, runValidators: true },
          );
          created += result.upsertedCount;
          skipped += result.matchedCount;
        } catch (error) {
          if ((error as { code?: number }).code !== 11000) throw error;
          skipped++;
        }
      }
    }
    return { created: created + early.syllabi, skipped, gaps, year };
  },

  /** One row per class and subject: is there a syllabus, is it published, how much is taught, which lessons exist. */
  async curriculumOverview(scope?: { classIds?: unknown[]; subjectIds?: unknown[] }) {
    await dbConnect();
    const year = academicYearNow();
    const classes = await ClassModel.find(scope?.classIds ? { _id: { $in: scope.classIds } } : {}).select("name section subjects").populate("subjects", "name").sort({ name: 1, section: 1 }).lean<{
      _id: unknown; name: string; section?: string; subjects: { _id: unknown; name: string }[];
    }[]>();
    const syllabi = await Syllabus.find({ academicYear: year }).select("classId subjectId published board units").lean<{ classId: unknown; subjectId: unknown; published?: boolean; board?: string; units: ISyllabusUnit[] }[]>();
    const lessons = await VisualLesson.find({}).select("classId subjectId status").lean<{ classId: unknown; subjectId: unknown; status: string }[]>();
    const syllabusBy = new Map(syllabi.map((item) => [String(item.classId) + ":" + String(item.subjectId), item]));
    const lessonBy = new Map<string, { published: number; draft: number }>();
    for (const lesson of lessons) {
      const key = String(lesson.classId) + ":" + String(lesson.subjectId);
      const entry = lessonBy.get(key) || { published: 0, draft: 0 };
      if (lesson.status === "published") entry.published++; else entry.draft++;
      lessonBy.set(key, entry);
    }
    return {
      year,
      classes: classes.map((cls) => ({
        _id: String(cls._id),
        name: cls.name + (cls.section ? "-" + cls.section : ""),
        subjects: cls.subjects
          .filter((subject) => !scope?.subjectIds || scope.subjectIds.map(String).includes(String(subject._id)))
          .map((subject) => {
            const key = String(cls._id) + ":" + String(subject._id);
            const syllabus = syllabusBy.get(key);
            const topics = syllabus ? syllabus.units.reduce((sum, unit) => sum + (unit.topics?.length || 0), 0) : 0;
            const taught = syllabus ? syllabus.units.filter((unit) => unit.status === "done").reduce((sum, unit) => sum + (unit.topics?.length || 0), 0) : 0;
            const lessonCount = lessonBy.get(key) || { published: 0, draft: 0 };
            return {
              _id: String(subject._id),
              name: subject.name,
              state: !syllabus ? "none" : syllabus.published ? "published" : "draft",
              board: syllabus?.board || "",
              units: syllabus?.units.length || 0,
              topics,
              taughtPercent: topics ? Math.round((taught / topics) * 100) : 0,
              lessonsPublished: lessonCount.published,
              lessonsDraft: lessonCount.draft,
            };
          }),
      })),
    };
  },

  /** Publish or unpublish every syllabus of one class (or of all classes) for the current session. */
  async setSyllabiPublished(classId: string | undefined, published: boolean, session: SessionUser) {
    if (session.role !== "admin") throw new ServiceError("FORBIDDEN", "Only the administrator can publish a whole class", 403);
    await dbConnect();
    if (classId && !isValidObjectId(classId)) throw new ServiceError("VALIDATION", "Choose a class", 400);
    const result = await Syllabus.updateMany({ academicYear: academicYearNow(), ...(classId ? { classId } : {}) }, { $set: { published } });
    return { changed: result.modifiedCount, matched: result.matchedCount };
  },

  async draftSyllabus(classId: string, subjectId: string, opts: { weeks?: number; year?: string } = {}) {
    const { cls, subject, band, grade, family } = await load(classId, subjectId);
    const starterUnits = unitsFor(family, band, grade);
    // A teacher-approved uploaded book is the strongest curriculum source.
    // Its detected headings become the draft structure; generic starter
    // material remains the fallback until a book is available.
    const sourceDocs = await KnowledgeDoc.find({
      classId,
      subjectId,
      path: { $ne: "pending" },
    }).select("title chapters").lean<{ title: string; chapters?: { title: string; startPage: number; endPage: number }[] }[]>();
    const seen = new Set<string>();
    const sourceUnits: KbUnit[] = sourceDocs.flatMap((doc) => (doc.chapters || []).flatMap((chapter) => {
      const key = chapter.title.toLowerCase().replace(/\s+/g, " ").trim();
      if (!key || seen.has(key)) return [];
      seen.add(key);
      const range = String(chapter.startPage) + "-" + String(chapter.endPage);
      return [{
        title: chapter.title,
        idea: "Approved source: " + doc.title + ", pages " + range + ".",
        topics: ["Read, teach and assess the learning outcomes in this approved chapter (pages " + range + ")."],
      }];
    })).slice(0, 60);
    const units = sourceUnits.length ? sourceUnits : starterUnits;
    const total = Math.max(12, Math.min(48, opts.weeks || 36));
    const teaching = total - 4; // two exam/revision weeks after each term
    const weight = units.reduce((t, u) => t + u.topics.length, 0) || 1;
    let week = 1;
    let used = 0;
    const half = teaching / 2;
    const out: ISyllabusUnit[] = units.map((u, i) => {
      const len = Math.max(1, Math.round((u.topics.length / weight) * teaching));
      const firstTerm = used + len / 2 <= half;
      if (!firstTerm && week <= half + 2) week = Math.max(week, Math.round(half) + 3); // skip mid-year exams
      const from = week;
      const to = i === units.length - 1 ? total - 2 : Math.min(total - 2, week + len - 1);
      week = to + 1;
      used += len;
      return { no: i + 1, title: u.title, idea: u.idea, topics: u.topics, term: firstTerm ? "first" : "second", weekFrom: from, weekTo: Math.max(from, to), status: "pending" };
    });
    return {
      classId: String(cls._id),
      subjectId: String(subject._id),
      academicYear: normaliseAcademicYear(opts.year, academicYearNow()),
      title: `${subject.name} — ${formatAcademicClassLabel(cls)}`,
      totalWeeks: total,
      units: out,
      band,
      family,
      note: sourceUnits.length
        ? "Drafted from " + sourceDocs.length + " uploaded curriculum book(s). Review every unit against the textbook before publishing."
        : "Drafted from the built-in curriculum. Upload and publish the class textbook to build the plan from its actual chapters.",
    };
  },

  async saveSyllabus(input: { classId: string; subjectId: string; academicYear?: string; title?: string; totalWeeks?: number; units: ISyllabusUnit[]; notes?: string; board?: string; textbook?: string; published?: boolean }, session: SessionUser) {
    await dbConnect();
    if (!isValidObjectId(input.classId) || !isValidObjectId(input.subjectId)) throw new ServiceError("VALIDATION", "Choose the class and the subject", 400);
    if (!await ClassModel.exists({ _id: input.classId, subjects: input.subjectId })) throw new ServiceError("VALIDATION", "Choose a subject assigned to this class", 400);
    await assertSyllabusEditor(session, input.classId, input.subjectId);
    if (!Array.isArray(input.units) || !input.units.length) throw new ServiceError("VALIDATION", "Add at least one unit", 400);
    const year = normaliseAcademicYear(input.academicYear, academicYearNow());
    const units = input.units.slice(0, 60).map((u, i) => ({
      no: i + 1,
      title: String(u.title || `Unit ${i + 1}`).slice(0, 200),
      idea: u.idea ? String(u.idea).slice(0, 500) : undefined,
      topics: (u.topics || []).map((t) => String(t).slice(0, 200)).filter(Boolean).slice(0, 30),
      term: u.term === "second" ? "second" : "first",
      weekFrom: Number(u.weekFrom) || 1,
      weekTo: Number(u.weekTo) || Number(u.weekFrom) || 1,
      status: ["teaching", "done"].includes(u.status) ? u.status : "pending",
      doneOn: u.status === "done" ? u.doneOn || new Date() : undefined,
      ...syllabusPlanning(u),
    }));
    const existing = await Syllabus.findOne({ classId: input.classId, subjectId: input.subjectId, academicYear: year })
      .select("title totalWeeks units notes published revisions")
      .lean<{ title: string; totalWeeks: number; units: ISyllabusUnit[]; notes?: string; published?: boolean; revisions?: ISyllabusRevision[] } | null>();
    // Keep the version that is about to be replaced so a teacher can compare or restore it.
    const revisions = existing
      ? appendSyllabusRevision(existing.revisions, {
        title: existing.title,
        totalWeeks: existing.totalWeeks,
        units: existing.units,
        notes: existing.notes,
        published: existing.published,
      }, { action: input.published ? "publish" : "save", changedBy: session.id })
      : [];
    return Syllabus.findOneAndUpdate(
      { classId: input.classId, subjectId: input.subjectId, academicYear: year },
      {
        $set: {
          title: input.title || "Syllabus",
          totalWeeks: input.totalWeeks || 36,
          units,
          notes: typeof input.notes === "string" ? input.notes.slice(0, 20000) : undefined,
          ...(typeof input.board === "string" ? { board: input.board.trim().slice(0, 120) } : {}),
          ...(typeof input.textbook === "string" ? { textbook: input.textbook.trim().slice(0, 200) } : {}),
          ...(typeof input.published === "boolean" ? { published: input.published } : {}),
          createdBy: session.id,
          revisions: revisions as ISyllabusRevision[],
        },
        $setOnInsert: { classId: input.classId, subjectId: input.subjectId, academicYear: year },
      },
      { upsert: true, new: true }
    ).select("-revisions").lean();
  },

  /** Version list for a saved syllabus, newest first. Full unit bodies stay on the server. */
  async syllabusRevisions(id: string, session: SessionUser) {
    if (!isValidObjectId(id)) throw new ServiceError("VALIDATION", "Bad syllabus id", 400);
    await dbConnect();
    const syllabus = await Syllabus.findById(id)
      .select("classId subjectId academicYear title totalWeeks units notes published revisions updatedAt")
      .lean<{ classId: unknown; subjectId: unknown; academicYear: string; title: string; totalWeeks: number; units: ISyllabusUnit[]; notes?: string; published?: boolean; revisions?: ISyllabusRevision[]; updatedAt: Date } | null>();
    if (!syllabus) throw new ServiceError("NOT_FOUND", "Syllabus not found", 404);
    await assertSyllabusEditor(session, syllabus.classId, syllabus.subjectId);
    return {
      updatedAt: syllabus.updatedAt,
      current: {
        title: syllabus.title,
        academicYear: syllabus.academicYear,
        totalWeeks: syllabus.totalWeeks,
        units: (syllabus.units || []).length,
        notes: Boolean(syllabus.notes),
        published: Boolean(syllabus.published),
      },
      revisions: (syllabus.revisions || []).map((revision, index) => summariseSyllabusRevision(revision, index)).reverse(),
    };
  },

  /** Restore an earlier version; the version being replaced is kept in history. */
  async restoreSyllabusRevision(id: string, revisionIndex: number, session: SessionUser) {
    if (!isValidObjectId(id)) throw new ServiceError("VALIDATION", "Bad syllabus id", 400);
    await dbConnect();
    const syllabus = await Syllabus.findById(id);
    if (!syllabus) throw new ServiceError("NOT_FOUND", "Syllabus not found", 404);
    await assertSyllabusEditor(session, syllabus.classId, syllabus.subjectId);
    const restored = restorableSyllabusFields(syllabus.revisions?.[revisionIndex]?.snapshot);
    if (!restored) throw new ServiceError("NOT_FOUND", "Previous version not found", 404);
    const currentSnapshot = {
      title: syllabus.title,
      totalWeeks: syllabus.totalWeeks,
      units: syllabus.units,
      notes: syllabus.notes,
      published: syllabus.published,
    };
    syllabus.revisions = appendSyllabusRevision(syllabus.revisions, currentSnapshot, {
      action: "restore",
      changedBy: session.id,
    }) as unknown as ISyllabusRevision[];
    if (restored.title) syllabus.title = String(restored.title).slice(0, 200);
    syllabus.totalWeeks = Number(restored.totalWeeks) || syllabus.totalWeeks;
    syllabus.units = (restored.units || []) as ISyllabusUnit[];
    syllabus.notes = restored.notes;
    syllabus.published = Boolean(restored.published);
    await syllabus.save();
    const saved = syllabus.toObject() as Record<string, unknown>;
    delete saved.revisions;
    return { restored: true, syllabus: saved };
  },

  /** Academic years that already have syllabus rows, plus the running year. */
  async syllabusYears(filter: { classIds?: unknown[]; subjectIds?: unknown[] } = {}) {
    await dbConnect();
    const q: Record<string, unknown> = {};
    if (filter.classIds) q.classId = { $in: filter.classIds };
    if (filter.subjectIds) q.subjectId = { $in: filter.subjectIds };
    const values = (await Syllabus.distinct("academicYear", q)) as unknown[];
    const current = academicYearNow();
    const years = values.filter((value): value is string => typeof value === "string" && /^\d{4}-\d{2}$/.test(value));
    if (!years.includes(current)) years.push(current);
    return years.sort((a, b) => b.localeCompare(a));
  },

  async listSyllabi(filter: { classId?: string; subjectId?: string; classIds?: unknown[]; subjectIds?: unknown[]; year?: string } = {}) {
    await dbConnect();
    const q: Record<string, unknown> = { academicYear: normaliseAcademicYear(filter.year, academicYearNow()) };
    if (filter.classId && isValidObjectId(filter.classId)) q.classId = filter.classId;
    if (filter.subjectId && isValidObjectId(filter.subjectId)) q.subjectId = filter.subjectId;
    if (!filter.classId && filter.classIds) q.classId = { $in: filter.classIds };
    if (!filter.subjectId && filter.subjectIds) q.subjectId = { $in: filter.subjectIds };
    return Syllabus.find(q).select("-revisions").populate("classId", "name section").populate("subjectId", "name code").sort({ updatedAt: -1 }).lean();
  },

  async setUnitStatus(id: string, no: number, status: "pending" | "teaching" | "done", session: SessionUser) {
    if (!isValidObjectId(id)) throw new ServiceError("VALIDATION", "Bad syllabus id", 400);
    await dbConnect();
    if (session.role === "teacher") {
      const syllabus = await Syllabus.findById(id).select("classId subjectId").lean<{ classId: unknown; subjectId: unknown } | null>();
      if (!syllabus) throw new ServiceError("NOT_FOUND", "Syllabus not found", 404);
      await assertSyllabusEditor(session, syllabus.classId, syllabus.subjectId);
    }
    const res = await Syllabus.updateOne({ _id: id, "units.no": no }, { $set: { "units.$.status": status, "units.$.doneOn": status === "done" ? new Date() : null } });
    if (!res.matchedCount) throw new ServiceError("NOT_FOUND", "Unit not found", 404);
    return { ok: true };
  },

  async removeSyllabus(id: string, session: SessionUser) {
    if (!isValidObjectId(id)) throw new ServiceError("VALIDATION", "Bad syllabus id", 400);
    await dbConnect();
    if (session.role !== "admin") throw new ServiceError("FORBIDDEN", "Only an administrator can delete a syllabus", 403);
    await Syllabus.deleteOne({ _id: id });
    return { ok: true };
  },

  /** How far each saved syllabus has been taught, versus where it should be by today. */
  async coverage(classIds?: unknown[]) {
    await dbConnect();
    const list = await Syllabus.find({ academicYear: academicYearNow(), ...(classIds ? { classId: { $in: classIds } } : {}) }).select("-revisions").populate("classId", "name section").populate("subjectId", "name").lean();
    const start = new Date(Number(academicYearNow().slice(0, 4)), 3, 1);
    const weekNow = Math.max(1, Math.ceil((Date.now() - start.getTime()) / (7 * 864e5)));
    return list.map((s) => {
      const units = s.units as ISyllabusUnit[];
      const done = units.filter((u) => u.status === "done").length;
      const due = units.filter((u) => u.weekTo <= weekNow).length;
      return { id: String(s._id), className: formatAcademicClassLabel(s.classId), subject: (s.subjectId as { name?: string })?.name || "", done, total: units.length, due, behind: Math.max(0, due - done), current: units.find((u) => u.status !== "done")?.title || "Completed" };
    });
  },

  /** A lesson plan for one topic. */
  async lessonPlan(input: { topic: string; classId?: string; subjectId?: string; minutes?: number }) {
    const topic = String(input.topic || "").trim().slice(0, 200);
    if (topic.length < 3) throw new ServiceError("VALIDATION", "Write the topic", 400);
    const minutes = Math.max(20, Math.min(120, input.minutes || 40));
    let band: Band = "primary";
    let grade = 4;
    let family: Family = "general";
    let className = "";
    let subjectName = "";
    if (input.classId && input.subjectId) {
      const c = await load(input.classId, input.subjectId);
      ({ band, grade, family } = c);
      className = formatAcademicClassLabel(c.cls);
      subjectName = c.subject.name;
    }
    const hit = searchKb(topic).find((h) => family === "general" || h.family === family) || searchKb(topic)[0];
    const unit: KbUnit | undefined = hit?.unit;
    if (hit && family === "general") family = hit.family;
    const r = rng(topic.length * 7919 + minutes);
    const split = (p: number) => Math.max(3, Math.round((minutes * p) / 5) * 5 > minutes ? Math.round(minutes * p) : Math.round(minutes * p));
    const practice = family === "math" ? Array.from({ length: 4 }, () => mathProblem(r, band, grade, `${topic} ${unit?.title || ""}`)) : [];
    const young = band === "pre-primary" || (band === "primary" && grade <= 2);
    return {
      topic,
      className,
      subject: subjectName,
      minutes,
      unit: unit?.title || "",
      objectives: [
        `Students will be able to explain ${topic.toLowerCase()} in their own words.`,
        unit ? `Connect it to the big idea: ${unit.idea}` : `Give at least two examples of ${topic.toLowerCase()}.`,
        family === "math" ? "Solve practice problems correctly and check their answers." : `Answer short questions about ${topic.toLowerCase()}.`,
      ],
      materials: ["Whiteboard and markers", young ? "Picture cards / real objects" : "Textbook and notebook", family === "science" || family === "biology" || family === "physics" || family === "chemistry" ? "Simple demonstration material or a chart" : "Chart paper", "Projector (optional) — a recorded lecture can be shown from Distance Learning"],
      steps: [
        { min: split(0.12), title: "Warm-up", detail: `Ask 2–3 quick questions to recall the last lesson${unit ? ` (${unit.title})` : ""}. Show a picture or real example linked to ${topic.toLowerCase()}.` },
        { min: split(0.25), title: "Explain", detail: `Introduce ${topic.toLowerCase()} step by step on the board.${unit ? ` Key idea: ${unit.idea}` : ""} Write 3 key words and their meanings.` },
        { min: split(0.25), title: "Guided practice", detail: family === "math" ? `Solve the first practice problem together, then let pairs solve the next one: ${practice[0]?.q || ""}` : `Work through one example together; ask students to give another example of their own.` },
        { min: split(0.25), title: young ? "Activity / game" : "Group activity", detail: young ? "Sorting or matching game with picture cards; every child answers once." : `In groups of 4, students make a mind-map of ${topic.toLowerCase()} and present one point each.` },
        { min: split(0.13), title: "Wrap-up and check", detail: "Exit ticket: each student writes one thing they learnt and one question. Collect and check." },
      ],
      assessment: family === "math" ? practice.map((p) => p.q) : [templated(r, family, "short", topic), templated(r, family, "short", topic), `Give an example of ${topic.toLowerCase()} from daily life.`],
      answers: practice.map((p) => p.a),
      homework: family === "math" ? `Solve: ${practice.slice(2).map((p) => p.q).join("  |  ")}` : `${templated(r, family, "short", topic)} Also learn the key words.`,
      differentiation: "Weaker students: give worked examples and sentence starters. Faster students: one challenge question or explain to a partner.",
    };
  },

  /** Generate a question paper with an answer key. */
  async paper(input: PaperInput): Promise<Paper> {
    const { cls, subject, band, grade, family } = await load(input.classId, input.subjectId);
    const seed = input.seed || Math.floor(Math.random() * 1e9);
    const r = rng(seed);
    const syl = await Syllabus.findOne({ classId: cls._id, subjectId: subject._id, academicYear: academicYearNow() }).lean<{ units: ISyllabusUnit[] } | null>();
    let units: { title: string; topics: string[] }[] = syl?.units?.length ? syl.units : unitsFor(family, band, grade);
    if (input.units?.length) units = units.filter((_, i) => input.units!.includes(i + 1));
    if (!units.length) throw new ServiceError("VALIDATION", "Choose at least one unit", 400);
    const topics = units.flatMap((u) => u.topics.map((t) => ({ t, unit: u.title })));
    const young = band === "pre-primary" || (band === "primary" && grade <= 2);
    const total = input.totalMarks || (young ? 25 : band === "primary" ? 50 : 75);
    const nMcq = input.mcq ?? (young ? 5 : Math.round(total * 0.2));
    const nShort = input.short ?? (young ? 5 : Math.round((total * 0.4) / (band === "primary" ? 2 : 3)));
    const shortMarks = band === "primary" || young ? 2 : 3;
    const longCount = input.long ?? (young ? 1 : 3);
    const longMarks = Math.max(2, Math.round((total - nMcq - nShort * shortMarks) / Math.max(1, longCount)));
    const unitNames = units.map((u) => u.title);
    const bank = await Question.find({ subjectId: subject._id, $or: [{ classId: cls._id }, { classId: null }, { classId: { $exists: false } }], ...(input.units?.length ? { $and: [{ $or: [{ unit: { $in: unitNames } }, { unit: null }, { unit: "" }] }] } : {}) }).lean<{ type: string; text: string; options?: string[]; answer?: string; marks: number }[]>();
    const take = (type: string, n: number) => shuffle(r, bank.filter((b) => b.type === type)).slice(0, n);
    let fromBank = 0;
    let generated = 0;
    const used = new Set<string>();
    const nextTopic = () => {
      const free = topics.filter((x) => !used.has(x.t));
      const t = pick(r, free.length ? free : topics);
      used.add(t.t);
      return t.t;
    };

    // Section A — objective
    const mcqs: PaperQ[] = take("mcq", nMcq).map((b) => ({ text: b.text, options: b.options, answer: b.answer, marks: 1, source: "bank" as const }));
    fromBank += mcqs.length;
    while (mcqs.length < nMcq) {
      if (family === "math") {
        const p = mathProblem(r, band, grade, nextTopic());
        const right = p.a;
        const wrong = [0, 1, 2].map((k) => {
          const n = Number(String(right).replace(/[^0-9.-]/g, ""));
          return Number.isFinite(n) && n ? String(Math.round(n + (k + 1) * (r() < 0.5 ? -1 : 1) * Math.max(1, Math.round(Math.abs(n) * 0.1)))) : `${right} (approx.)`;
        });
        const options = shuffle(r, [right, ...wrong]);
        mcqs.push({ text: p.q, options, answer: right, marks: 1, source: "generated" });
      } else {
        const t = nextTopic();
        mcqs.push({ text: `Write one correct sentence about: ${t}.`, marks: 1, source: "generated" });
      }
      generated++;
    }
    // Section B — short
    const shorts: PaperQ[] = take("short", nShort).map((b) => ({ text: b.text, answer: b.answer, marks: shortMarks, source: "bank" as const }));
    fromBank += shorts.length;
    while (shorts.length < nShort) {
      if (family === "math") {
        const p = mathProblem(r, band, grade, nextTopic());
        shorts.push({ text: p.q, answer: p.a, marks: shortMarks, source: "generated" });
      } else shorts.push({ text: templated(r, family, "short", nextTopic()), marks: shortMarks, source: "generated" });
      generated++;
    }
    // Section C — long
    const longs: PaperQ[] = take("long", longCount).map((b) => ({ text: b.text, answer: b.answer, marks: longMarks, source: "bank" as const }));
    fromBank += longs.length;
    while (longs.length < longCount) {
      if (family === "math") {
        const a = mathProblem(r, band, grade, nextTopic());
        const b = mathProblem(r, band, grade, nextTopic());
        longs.push({ text: `(a) ${a.q}\n(b) ${b.q}`, answer: `(a) ${a.a}  (b) ${b.a}`, marks: longMarks, source: "generated" });
      } else longs.push({ text: templated(r, family, "long", nextTopic()), marks: longMarks, source: "generated" });
      generated++;
    }
    const s = await Settings.findOne().select("schoolName").lean<{ schoolName?: string } | null>();
    const realTotal = mcqs.length + shorts.length * shortMarks + longs.length * longMarks;
    return {
      school: s?.schoolName || "School",
      className: formatAcademicClassLabel(cls),
      subject: subject.name,
      term: input.term || "Examination",
      minutes: input.minutes || (young ? 60 : band === "primary" ? 90 : 150),
      totalMarks: realTotal,
      seed,
      fromBank,
      generated,
      sections: [
        { title: `Section A — Objective (${mcqs.length} × 1 = ${mcqs.length})`, instructions: mcqs.some((m) => m.options) ? "Encircle the correct option." : "Answer each in one line.", questions: mcqs },
        { title: `Section B — Short questions (${shorts.length} × ${shortMarks} = ${shorts.length * shortMarks})`, instructions: "Answer briefly.", questions: shorts },
        { title: `Section C — Detailed questions (${longs.length} × ${longMarks} = ${longs.length * longMarks})`, instructions: longs.length > 2 ? `Attempt any ${longs.length - 1}; all carry equal marks.` : "Answer in detail.", questions: longs },
      ],
    };
  },

  /** Generate an editable review bank from the selected class syllabus. */
  /** Copies the quiz questions of published interactive lessons into the question bank (no duplicates). */
  async importLessonQuestions(input: { classId: string; subjectId: string }, session: SessionUser) {
    if (!isValidObjectId(input.classId) || !isValidObjectId(input.subjectId)) throw new ServiceError("VALIDATION", "Choose the class and subject", 400);
    await dbConnect();
    const lessons = await VisualLesson.find({ classId: input.classId, subjectId: input.subjectId, status: "published" }).select("unit topic interactive").lean<{ unit?: string; topic: string; interactive?: { prompt?: string; choices?: string[]; correctChoice?: string; additionalQuestions?: { prompt?: string; choices?: string[]; correctChoice?: string }[] } }[]>();
    const existing = await Question.find({ classId: input.classId, subjectId: input.subjectId }).select("text").lean<{ text: string }[]>();
    const known = new Set(existing.map((item) => item.text.trim().toLowerCase()));
    const rows: Record<string, unknown>[] = [];
    for (const lesson of lessons) {
      const quiz = [lesson.interactive, ...(lesson.interactive?.additionalQuestions || [])];
      for (const item of quiz) {
        const text = item?.prompt?.trim();
        const options = (item?.choices || []).map((choice) => String(choice).trim()).filter(Boolean).slice(0, 6);
        if (!text || options.length < 2) continue;
        const key = text.toLowerCase();
        if (known.has(key)) continue;
        known.add(key);
        rows.push({ subjectId: input.subjectId, classId: input.classId, unit: (lesson.unit || lesson.topic).slice(0, 200), type: "mcq", text: text.slice(0, 2000), options, answer: item?.correctChoice?.slice(0, 2000), marks: 1, difficulty: "easy", createdBy: session.id });
      }
    }
    if (rows.length) await Question.insertMany(rows);
    return { created: rows.length, lessons: lessons.length, message: rows.length ? "Quiz questions from the interactive lessons were added to the question bank." : "No new quiz questions were found in the published lessons of this subject." };
  },

  async seedQuestionBank(input: { classId: string; subjectId: string }, session: SessionUser) {
    const draft = await this.paper({
      classId: input.classId,
      subjectId: input.subjectId,
      totalMarks: 45,
      mcq: 6,
      short: 6,
      long: 3,
      term: "Review bank",
      seed: Math.floor(Math.random() * 1_000_000_000),
    });
    await dbConnect();
    const existing = await Question.find({
      classId: input.classId,
      subjectId: input.subjectId,
    }).select("text").lean<{ text: string }[]>();
    const known = new Set(existing.map((item) => item.text.trim().toLowerCase()));
    const rows = draft.sections.flatMap((section) => section.questions.map((question) => ({
      subjectId: input.subjectId,
      classId: input.classId,
      type: question.options?.length ? "mcq" : section.title.includes("Short") ? "short" : "long",
      text: question.text.slice(0, 2000),
      options: question.options?.slice(0, 6),
      answer: question.answer?.slice(0, 2000),
      marks: question.marks,
      difficulty: "medium" as const,
      createdBy: session.id,
    }))).filter((question) => {
      const key = question.text.trim().toLowerCase();
      if (!key || known.has(key)) return false;
      known.add(key);
      return true;
    });
    if (rows.length) await Question.insertMany(rows);
    return {
      created: rows.length,
      skipped: draft.sections.reduce((total, section) => total + section.questions.length, 0) - rows.length,
      message: rows.length
        ? "Draft review questions were added. Check and edit the answer keys before using them in an exam."
        : "No new questions were added because matching questions already exist.",
    };
  },

  /** Propose a date sheet for a class: one paper a day (or with gaps), skipping Sundays. */
  async draftDateSheet(input: { classId: string; start: string; gapDays?: number; skipFriday?: boolean; startTime?: string; endTime?: string }) {
    if (!isValidObjectId(input.classId)) throw new ServiceError("VALIDATION", "Choose the class", 400);
    await dbConnect();
    const cls = await ClassModel.findById(input.classId).populate("subjects", "name code").lean<ClassLite | null>();
    if (!cls) throw new ServiceError("NOT_FOUND", "Class not found", 404);
    const subjects = (cls.subjects || []) as SubjectLite[];
    if (!subjects.length) throw new ServiceError("VALIDATION", "This class has no subjects. Add subjects in Classes first.", 400);
    const start = new Date(`${input.start || new Date().toISOString().slice(0, 10)}T00:00:00`);
    if (Number.isNaN(start.getTime())) throw new ServiceError("VALIDATION", "Choose a valid start date", 400);
    const gap = Math.max(1, Math.min(4, input.gapDays || 1));
    // Heavier subjects get more preparation: spread maths/science/English apart.
    const heavy = (s: SubjectLite) => /math|physic|chemist|biolog|science|english/i.test(s.name);
    const order = [...subjects].sort((a, b) => Number(heavy(b)) - Number(heavy(a)));
    const spaced: SubjectLite[] = [];
    const light = order.filter((s) => !heavy(s));
    for (const h of order.filter(heavy)) {
      spaced.push(h);
      const l = light.shift();
      if (l) spaced.push(l);
    }
    spaced.push(...light);
    const rows: { subjectId: string; subject: string; date: string; day: string; startTime: string; endTime: string }[] = [];
    const d = new Date(start);
    for (const s of spaced) {
      while (d.getDay() === 0 || (input.skipFriday && d.getDay() === 5)) d.setDate(d.getDate() + 1);
      rows.push({ subjectId: String(s._id), subject: s.name, date: d.toISOString().slice(0, 10), day: d.toLocaleDateString("en-GB", { weekday: "long" }), startTime: input.startTime || "08:30", endTime: input.endTime || "11:00" });
      d.setDate(d.getDate() + gap);
    }
    return { classId: String(cls._id), className: formatAcademicClassLabel(cls), rows };
  },

  /** Put a drafted date sheet into the Exam Center (only fills subjects that have no date yet). */
  async saveDateSheet(input: { classId: string; termId?: string; rows: { subjectId: string; date: string; startTime?: string; endTime?: string }[] }, session: SessionUser) {
    await dbConnect();
    const term = input.termId && isValidObjectId(input.termId)
      ? await ExamTerm.findById(input.termId).lean<{ _id: unknown; academicYear: string; institutionCode: string } | null>()
      : await ExamTerm.findOne({ status: { $in: ["active", "draft"] } }).sort({ startDate: -1 }).lean<{ _id: unknown; academicYear: string; institutionCode: string } | null>();
    if (!term) throw new ServiceError("VALIDATION", "Create an exam term in Exams → Exam Center first", 400);
    const s = await Settings.findOne().select("passPercent").lean<{ passPercent?: number } | null>();
    const pass = s?.passPercent || 40;
    let sched = await ExamSchedule.findOne({ termId: term._id, classId: input.classId });
    if (!sched) sched = new ExamSchedule({ termId: term._id, classId: input.classId, academicYear: term.academicYear, institutionCode: term.institutionCode || "MAIN", rows: [], createdBy: session.id });
    let filled = 0;
    for (const r of input.rows || []) {
      if (!isValidObjectId(r.subjectId)) continue;
      const row = sched.rows.find((x: { subjectId: unknown }) => String(x.subjectId) === r.subjectId);
      const date = new Date(`${r.date}T00:00:00Z`);
      if (row) {
        if (!row.examDate) {
          row.examDate = date;
          row.startTime = r.startTime;
          row.endTime = r.endTime;
          filled++;
        }
      } else {
        sched.rows.push({ subjectId: r.subjectId, examDate: date, startTime: r.startTime, endTime: r.endTime, totalMarks: 100, passingMarks: pass, status: "draft" });
        filled++;
      }
    }
    sched.updatedBy = session.id;
    await sched.save();
    return { ok: true, filled, termId: String(term._id) };
  },

  /** Published / saved date sheets for classes (for the assistant). */
  async dateSheets(classIds: unknown[]) {
    await dbConnect();
    const list = await ExamSchedule.find({ classId: { $in: classIds } }).populate("termId", "name academicYear startDate").populate("classId", "name section").populate("rows.subjectId", "name").sort({ updatedAt: -1 }).limit(20).lean();
    return list;
  },

  /** Explain a topic like a tutor: key idea, sub-topics, practice and the school's own lectures/materials. */
  async tutor(query: string, opts: { band?: Band; grade?: number; classId?: string; subjectId?: string } = {}) {
    await dbConnect();
    const scoped = opts.classId && opts.subjectId ? await load(opts.classId, opts.subjectId) : null;
    if (scoped && !await ClassModel.exists({ _id: scoped.cls._id, subjects: scoped.subject._id })) {
      throw new ServiceError("VALIDATION", "Choose a subject assigned to this class", 400);
    }
    const hits = searchKb(query).filter((hit) => !scoped || (hit.family === scoped.family && hit.band === scoped.band));
    const top = hits[0];
    const words = query.split(/\s+/).filter((w) => w.length > 3).slice(0, 4);
    const re = words.length ? new RegExp(words.map(esc).join("|"), "i") : null;
    const [lectures, materials, bank] = re
      ? await Promise.all([
          scoped ? [] : Lecture.find({ title: re }).select("title type recordingUrl meetingUrl courseId").limit(5).lean(),
          scoped ? [] : Material.find({ $or: [{ title: re }, { description: re }] }).select("title url fileType").limit(5).lean(),
          Question.find({ ...(scoped ? { classId: scoped.cls._id, subjectId: scoped.subject._id } : {}), $or: [{ text: re }, { unit: re }] }).select("text type answer options").limit(5).lean(),
        ])
      : [[], [], []];
    const r = rng(query.length * 131);
    const practice = top?.family === "math" ? Array.from({ length: 3 }, () => mathProblem(r, scoped?.band ?? opts.band ?? top.band, scoped?.grade ?? opts.grade ?? 5, `${query} ${top.unit.title}`)) : [];
    return { query, top, also: hits.slice(1, 4), lectures, materials, bank, practice };
  },

  async listQuestions(filter: { subjectId?: string; classId?: string; classIds?: unknown[]; subjectIds?: unknown[]; type?: string }) {
    await dbConnect();
    const q: Record<string, unknown> = {};
    if (filter.subjectId && isValidObjectId(filter.subjectId)) q.subjectId = filter.subjectId;
    if (filter.classId && isValidObjectId(filter.classId)) q.classId = filter.classId;
    if (!filter.subjectId && filter.subjectIds) q.subjectId = { $in: filter.subjectIds };
    if (!filter.classId && filter.classIds) q.classId = { $in: filter.classIds };
    if (filter.type && ["mcq", "short", "long"].includes(filter.type)) q.type = filter.type;
    return Question.find(q).populate("subjectId", "name").populate("classId", "name section").sort({ createdAt: -1 }).limit(500).lean();
  },

  async addQuestion(input: { subjectId: string; classId?: string; unit?: string; type: "mcq" | "short" | "long"; text: string; options?: string[]; answer?: string; marks?: number; difficulty?: string }, session: SessionUser) {
    if (!isValidObjectId(input.subjectId)) throw new ServiceError("VALIDATION", "Choose the subject", 400);
    if (!input.text || input.text.trim().length < 3) throw new ServiceError("VALIDATION", "Write the question", 400);
    if (!["mcq", "short", "long"].includes(input.type)) throw new ServiceError("VALIDATION", "Choose the question type", 400);
    const options = input.type === "mcq" ? (input.options || []).map((o) => String(o).trim()).filter(Boolean).slice(0, 6) : undefined;
    if (input.type === "mcq" && (!options || options.length < 2)) throw new ServiceError("VALIDATION", "An MCQ needs at least two options", 400);
    await dbConnect();
    if (session.role === "teacher") {
      const teacher = await resolveTeacher(session);
      if (!teacher?.subjects?.some((subjectId: unknown) => String(subjectId) === String(input.subjectId)) ||
          (input.classId && !teacher?.classes?.some((classId: unknown) => String(classId) === String(input.classId)))) {
        throw new ServiceError("FORBIDDEN", "This subject/class is not assigned to you", 403);
      }
    }
    return Question.create({
      subjectId: input.subjectId,
      classId: input.classId && isValidObjectId(input.classId) ? input.classId : undefined,
      unit: input.unit?.slice(0, 200),
      type: input.type,
      text: input.text.trim().slice(0, 2000),
      options,
      answer: input.answer?.slice(0, 2000),
      marks: Number(input.marks) || (input.type === "mcq" ? 1 : input.type === "short" ? 2 : 5),
      difficulty: ["easy", "hard"].includes(String(input.difficulty)) ? input.difficulty : "medium",
      createdBy: session.id,
    });
  },

  async removeQuestion(id: string, session: SessionUser) {
    if (!isValidObjectId(id)) throw new ServiceError("VALIDATION", "Bad question id", 400);
    await dbConnect();
    if (session.role === "teacher") {
      const [teacher, question] = await Promise.all([
        resolveTeacher(session),
        Question.findById(id).select("classId subjectId").lean(),
      ]);
      if (!question) throw new ServiceError("NOT_FOUND", "Question not found", 404);
      if (!teacher?.subjects?.some((subjectId: unknown) => String(subjectId) === String(question.subjectId)) ||
          (question.classId && !teacher.classes?.some((classId: unknown) => String(classId) === String(question.classId)))) {
        throw new ServiceError("FORBIDDEN", "This question is not assigned to you", 403);
      }
    }
    await Question.deleteOne({ _id: id });
    return { ok: true };
  },

};
