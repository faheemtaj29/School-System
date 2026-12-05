import { Schema, models, model, Types } from "mongoose";
import { SetupRevisionSchema, type ISetupRevision } from "./SetupRevision";

/** Breakdown of how marks are distributed across components for a subject. */
export interface IMarkComponents {
  theory?: number;
  viva?: number;
  assignment?: number;
  attendance?: number;
  project?: number;
}

export interface IExamResult {
  studentId: Types.ObjectId;
  /** Total obtained marks (sum of components when components are used). */
  marks: number;
  /** Optional per-component obtained marks. */
  components?: IMarkComponents;
  grade?: string;
  remarks?: string;
}

export interface IExam {
  title: string;
  examType: "quiz" | "midterm" | "final" | "assignment";
  classId: Types.ObjectId;
  subjectId: Types.ObjectId;
  teacherId?: Types.ObjectId;
  date: Date;
  maxMarks: number;
  /** Max marks per component (defines which components are used). */
  markComponents?: IMarkComponents;
  results: IExamResult[];
  setupHistory?: ISetupRevision[];
  /** Identity of the official term or online-paper result shown in the results list. */
  sourceKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const markComponentsSchema = {
  theory: { type: Number, min: 0 },
  viva: { type: Number, min: 0 },
  assignment: { type: Number, min: 0 },
  attendance: { type: Number, min: 0 },
  project: { type: Number, min: 0 },
};

const ExamSchema = new Schema<IExam>(
  {
    title: { type: String, required: true, trim: true },
    examType: {
      type: String,
      enum: ["quiz", "midterm", "final", "assignment"],
      required: true,
    },
    classId: { type: Schema.Types.ObjectId, ref: "Class", required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    teacherId: { type: Schema.Types.ObjectId, ref: "Teacher" },
    date: { type: Date, required: true },
    maxMarks: { type: Number, required: true },
    markComponents: { type: markComponentsSchema, default: undefined },
    results: [
      {
        studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
        marks: { type: Number, required: true },
        components: { type: markComponentsSchema, default: undefined },
        grade: String,
        remarks: String,
      },
    ],
    setupHistory: { type: [SetupRevisionSchema], select: false, default: undefined },
    sourceKey: { type: String },
  },
  { timestamps: true }
);

ExamSchema.index({ sourceKey: 1 }, {
  name: "unique_exam_result_source",
  unique: true,
  partialFilterExpression: { sourceKey: { $type: "string", $gt: "" } },
});

export const Exam = models.Exam || model<IExam>("Exam", ExamSchema);
