/**
 * Distance learning — courses, live/recorded lectures, enrollments, diplomas.
 * One file, four collections (lean).
 */
import { Schema, models, model, Types } from "mongoose";

export interface ICourse {
  code: string;
  title: string;
  description?: string;
  mode: "online" | "hybrid" | "distance";
  level: "certificate" | "diploma" | "short" | "degree";
  teacherId?: Types.ObjectId;
  durationWeeks: number;
  fee: number;
  maxSeats: number;
  startDate?: Date;
  endDate?: Date;
  status: "draft" | "open" | "ongoing" | "closed";
  liveLink?: string;
  thumbnail?: string;
  branchCode?: string;
  /** Weekly course outline — lectures, labs, projects, assessments. */
  outline?: {
    week: number;
    title: string;
    type: "lecture" | "lab" | "project" | "assessment";
    description?: string;
    deliverable?: string;
  }[];
  createdAt: Date;
  updatedAt: Date;
}

const CourseSchema = new Schema<ICourse>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: String,
    mode: { type: String, enum: ["online", "hybrid", "distance"], default: "online" },
    level: {
      type: String,
      enum: ["certificate", "diploma", "short", "degree"],
      default: "certificate",
    },
    teacherId: { type: Schema.Types.ObjectId, ref: "Teacher" },
    durationWeeks: { type: Number, default: 8 },
    fee: { type: Number, default: 0 },
    maxSeats: { type: Number, default: 40 },
    startDate: Date,
    endDate: Date,
    status: {
      type: String,
      enum: ["draft", "open", "ongoing", "closed"],
      default: "open",
    },
    liveLink: String,
    thumbnail: String,
    branchCode: { type: String, uppercase: true, trim: true },
    outline: [
      {
        week: { type: Number, required: true },
        title: { type: String, required: true },
        type: {
          type: String,
          enum: ["lecture", "lab", "project", "assessment"],
          default: "lecture",
        },
        description: String,
        deliverable: String,
      },
    ],
  },
  { timestamps: true }
);

export const Course = models.Course || model<ICourse>("Course", CourseSchema);

export interface ILecture {
  courseId: Types.ObjectId;
  title: string;
  type: "live" | "recorded";
  teacherId?: Types.ObjectId;
  scheduledAt?: Date;
  durationMin: number;
  /** Zoom/Meet/etc. for live */
  meetingUrl?: string;
  /** Video URL / YouTube / Vimeo / file path for recorded */
  recordingUrl?: string;
  notes?: string;
  status: "scheduled" | "live" | "completed" | "cancelled";
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const LectureSchema = new Schema<ILecture>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: ["live", "recorded"], required: true },
    teacherId: { type: Schema.Types.ObjectId, ref: "Teacher" },
    scheduledAt: Date,
    durationMin: { type: Number, default: 45 },
    meetingUrl: String,
    recordingUrl: String,
    notes: String,
    status: {
      type: String,
      enum: ["scheduled", "live", "completed", "cancelled"],
      default: "scheduled",
    },
    order: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export const Lecture = models.Lecture || model<ILecture>("Lecture", LectureSchema);

/**
 * Study material for a course: an uploaded file (PDF, Word, Excel, PowerPoint, image, video…)
 * or a link (YouTube, Google Drive / Docs, any website). Students of the course view or download it.
 */
export interface IMaterial {
  courseId: Types.ObjectId;
  /** Optional: the lecture it goes with. */
  lectureId?: Types.ObjectId;
  title: string;
  description?: string;
  source: "file" | "link";
  url: string;
  fileName?: string;
  /** pdf, word, excel, powerpoint, image, video, audio, youtube, link, other … */
  fileType: string;
  size?: number;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const MaterialSchema = new Schema<IMaterial>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    lectureId: { type: Schema.Types.ObjectId, ref: "Lecture" },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    source: { type: String, enum: ["file", "link"], required: true },
    url: { type: String, required: true, trim: true },
    fileName: String,
    fileType: { type: String, default: "other" },
    size: Number,
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const Material = models.Material || model<IMaterial>("Material", MaterialSchema);

export interface IEnrollment {
  courseId: Types.ObjectId;
  studentId: Types.ObjectId;
  enrolledAt: Date;
  status: "pending" | "active" | "completed" | "dropped";
  progress: number;
  completedLectureIds: Types.ObjectId[];
  feePaid: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const EnrollmentSchema = new Schema<IEnrollment>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    enrolledAt: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ["pending", "active", "completed", "dropped"],
      default: "active",
    },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    completedLectureIds: [{ type: Schema.Types.ObjectId, ref: "Lecture" }],
    feePaid: { type: Number, default: 0 },
    notes: String,
  },
  { timestamps: true }
);

EnrollmentSchema.index({ courseId: 1, studentId: 1 }, { unique: true });

export const Enrollment =
  models.Enrollment || model<IEnrollment>("Enrollment", EnrollmentSchema);

export interface IDiploma {
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
  title: string;
  diplomaNo: string;
  issueDate: Date;
  grade?: string;
  status: "issued" | "revoked";
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const DiplomaSchema = new Schema<IDiploma>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    title: { type: String, required: true },
    diplomaNo: { type: String, required: true, unique: true, trim: true },
    issueDate: { type: Date, default: Date.now },
    grade: String,
    status: { type: String, enum: ["issued", "revoked"], default: "issued" },
    notes: String,
  },
  { timestamps: true }
);

export const Diploma = models.Diploma || model<IDiploma>("Diploma", DiplomaSchema);

export interface IQuizQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface IQuiz {
  courseId: Types.ObjectId;
  title: string;
  passPercent: number;
  /** 0 means unlimited attempts. */
  attemptLimit: number;
  /** 0 means untimed. */
  durationMin: number;
  questions: IQuizQuestion[];
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const QuizSchema = new Schema<IQuiz>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    title: { type: String, required: true, trim: true },
    passPercent: { type: Number, default: 50, min: 1, max: 100 },
    attemptLimit: { type: Number, default: 0, min: 0, max: 100 },
    durationMin: { type: Number, default: 0, min: 0, max: 600 },
    questions: [
      {
        prompt: { type: String, required: true },
        options: { type: [String], default: [] },
        correctIndex: { type: Number, default: 0 },
      },
    ],
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Quiz = models.Quiz || model<IQuiz>("Quiz", QuizSchema);

export interface IQuizAttempt {
  quizId: Types.ObjectId;
  studentId: Types.ObjectId;
  answers: number[];
  score: number;
  percent: number;
  passed: boolean;
  status: "in-progress" | "submitted";
  startedAt: Date;
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const QuizAttemptSchema = new Schema<IQuizAttempt>(
  {
    quizId: { type: Schema.Types.ObjectId, ref: "Quiz", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    answers: { type: [Number], default: [] },
    score: { type: Number, default: 0 },
    percent: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    status: { type: String, enum: ["in-progress", "submitted"], default: "submitted" },
    startedAt: { type: Date, default: Date.now },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

QuizAttemptSchema.index({ quizId: 1, studentId: 1, submittedAt: -1 }, { name: "quiz_attempt_history" });
QuizAttemptSchema.index(
  { quizId: 1, studentId: 1 },
  { unique: true, partialFilterExpression: { status: "in-progress" }, name: "one_open_quiz_attempt_per_student" }
);

export const QuizAttempt =
  models.QuizAttempt || model<IQuizAttempt>("QuizAttempt", QuizAttemptSchema);

/** A syllabus-linked visual lesson. It is deliberately approval-based: generated media is
 * never shown to learners until a teacher or administrator publishes it. */
export interface IVisualLesson {
  classId: Types.ObjectId;
  subjectId: Types.ObjectId;
  unit?: string;
  topic: string;
  ageBand: "early" | "primary" | "middle" | "senior";
  language: "english" | "urdu" | "bilingual";
  summary: string;
  videoUrl?: string;
  visualUrl?: string;
  transcript?: string;
  interactive?: { symbol: string; word: string; sentence?: string; spelling?: string; prompt?: string; choices?: string[]; correctChoice?: string; additionalQuestions?: { prompt: string; choices: string[]; correctChoice: string }[] };
  practice: { prompt: string; answer?: string }[];
  status: "draft" | "published";
  revisions?: { changedAt: Date; changedBy?: Types.ObjectId; snapshot: Record<string, unknown> }[];
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const VisualLessonSchema = new Schema<IVisualLesson>({
  classId: { type: Schema.Types.ObjectId, ref: "Class", required: true, index: true },
  subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true, index: true },
  unit: { type: String, trim: true, maxlength: 200 },
  topic: { type: String, required: true, trim: true, maxlength: 200 },
  ageBand: { type: String, enum: ["early", "primary", "middle", "senior"], default: "primary" },
  language: { type: String, enum: ["english", "urdu", "bilingual"], default: "bilingual" },
  summary: { type: String, required: true, maxlength: 4000 },
  videoUrl: { type: String, trim: true, maxlength: 2000 },
  visualUrl: { type: String, trim: true, maxlength: 2000 },
  transcript: { type: String, maxlength: 12000 },
  interactive: {
    symbol: { type: String, maxlength: 40 }, word: { type: String, maxlength: 120 }, sentence: { type: String, maxlength: 500 }, spelling: { type: String, maxlength: 200 }, prompt: { type: String, maxlength: 500 }, choices: [{ type: String, maxlength: 120 }], correctChoice: { type: String, maxlength: 120 },
    additionalQuestions: { type: [{ _id: false, prompt: String, choices: [String], correctChoice: String }], default: undefined },
  },
  practice: [{ prompt: { type: String, required: true, maxlength: 1000 }, answer: { type: String, maxlength: 1000 } }],
  status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
  revisions: [{ changedAt: { type: Date, default: Date.now }, changedBy: { type: Schema.Types.ObjectId, ref: "User" }, snapshot: Schema.Types.Mixed }],
  createdBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
VisualLessonSchema.index({ classId: 1, subjectId: 1, status: 1, updatedAt: -1 });
export const VisualLesson = models.VisualLesson || model<IVisualLesson>("VisualLesson", VisualLessonSchema);

/** Immutable audit trail for starter/content-pack installs and upgrades. */
const ContentPackReleaseSchema = new Schema({
  packKey: { type: String, required: true, index: true },
  version: { type: String, required: true },
  classId: { type: Schema.Types.ObjectId, ref: "Class", required: true, index: true },
  subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true, index: true },
  status: { type: String, enum: ["draft", "published"], required: true },
  createdLessons: { type: Number, default: 0 },
  skippedLessons: { type: Number, default: 0 },
  installedBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
ContentPackReleaseSchema.index({ classId: 1, subjectId: 1, packKey: 1, createdAt: -1 });
export const ContentPackRelease = models.ContentPackRelease || model("ContentPackRelease", ContentPackReleaseSchema);

/* ── Syllabus & question bank ── */

/**
 * Academic planning: a class/subject syllabus (units with weeks and progress) and the
 * question bank that papers are generated from.
 */

export interface ISyllabusUnit {
  no: number;
  title: string;
  idea?: string;
  topics: string[];
  term: "first" | "second";
  weekFrom: number;
  weekTo: number;
  status: "pending" | "teaching" | "done";
  doneOn?: Date;
}

export interface ISyllabus {
  published?: boolean;
  classId: Types.ObjectId;
  subjectId: Types.ObjectId;
  academicYear: string;
  title: string;
  totalWeeks: number;
  units: ISyllabusUnit[];
  notes?: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const UnitSchema = new Schema<ISyllabusUnit>(
  {
    no: { type: Number, required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    idea: { type: String, maxlength: 500 },
    topics: { type: [String], default: [] },
    term: { type: String, enum: ["first", "second"], default: "first" },
    weekFrom: { type: Number, default: 1 },
    weekTo: { type: Number, default: 1 },
    status: { type: String, enum: ["pending", "teaching", "done"], default: "pending" },
    doneOn: Date,
  },
  { _id: false }
);

const SyllabusSchema = new Schema<ISyllabus>(
  {
    classId: { type: Schema.Types.ObjectId, ref: "Class", required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    academicYear: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    published: Boolean,
    totalWeeks: { type: Number, default: 36 },
    units: { type: [UnitSchema], default: [] },
    notes: String,
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);
SyllabusSchema.index({ classId: 1, subjectId: 1, academicYear: 1 }, { unique: true });

export const Syllabus = models.Syllabus || model<ISyllabus>("Syllabus", SyllabusSchema);

export interface IQuestion {
  subjectId: Types.ObjectId;
  classId?: Types.ObjectId;
  unit?: string;
  type: "mcq" | "short" | "long";
  text: string;
  options?: string[];
  answer?: string;
  marks: number;
  difficulty: "easy" | "medium" | "hard";
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const QuestionSchema = new Schema<IQuestion>(
  {
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true, index: true },
    classId: { type: Schema.Types.ObjectId, ref: "Class", index: true },
    unit: { type: String, trim: true, maxlength: 200 },
    type: { type: String, enum: ["mcq", "short", "long"], required: true },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    options: { type: [String], default: undefined },
    answer: { type: String, maxlength: 2000 },
    marks: { type: Number, default: 1, min: 0.5 },
    difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "medium" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const Question = models.Question || model<IQuestion>("Question", QuestionSchema);
