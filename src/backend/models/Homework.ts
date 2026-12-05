import { Schema, models, model, Types } from "mongoose";

/** A homework task or a daily diary entry posted for one class. */
export interface IHomework {
  kind: "homework" | "diary";
  title: string;
  details?: string;
  classId?: Types.ObjectId;
  subjectId?: Types.ObjectId;
  courseId?: Types.ObjectId;
  lectureId?: Types.ObjectId;
  assignedDate: Date;
  /** Homework only: the day it is due. */
  dueDate?: Date;
  createdBy?: Types.ObjectId;
  createdByName?: string;
  createdAt: Date;
  updatedAt: Date;
}

const HomeworkSchema = new Schema<IHomework>(
  {
    kind: { type: String, enum: ["homework", "diary"], default: "homework" },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    details: { type: String, trim: true, maxlength: 4000 },
    classId: { type: Schema.Types.ObjectId, ref: "Class" },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject" },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", index: true },
    lectureId: { type: Schema.Types.ObjectId, ref: "Lecture" },
    assignedDate: { type: Date, default: Date.now },
    dueDate: Date,
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdByName: String,
  },
  { timestamps: true }
);

HomeworkSchema.index({ classId: 1, assignedDate: -1 });
HomeworkSchema.index({ courseId: 1, lectureId: 1, assignedDate: -1 });

export const Homework = models.Homework || model<IHomework>("Homework", HomeworkSchema);

export interface IHomeworkSubmissionAttempt {
  requestId: string;
  responseText: string;
  attachments: { url: string; name: string; size: number }[];
  submittedAt: Date;
  grade?: string;
  feedback?: string;
  gradedAt?: Date;
}

export interface IHomeworkSubmission {
  homeworkId: Types.ObjectId;
  studentId: Types.ObjectId;
  attempts: IHomeworkSubmissionAttempt[];
  status: "submitted" | "late" | "graded";
  grade?: string;
  feedback?: string;
  gradedBy?: Types.ObjectId;
  gradedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const HomeworkSubmissionSchema = new Schema<IHomeworkSubmission>(
  {
    homeworkId: { type: Schema.Types.ObjectId, ref: "Homework", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    attempts: [{
      requestId: { type: String, required: true },
      responseText: { type: String, default: "", maxlength: 10000 },
      attachments: [{ url: { type: String, required: true }, name: { type: String, required: true }, size: { type: Number, min: 0 } }],
      submittedAt: { type: Date, default: Date.now },
      grade: { type: String, trim: true, maxlength: 40 },
      feedback: { type: String, trim: true, maxlength: 4000 },
      gradedAt: Date,
    }],
    status: { type: String, enum: ["submitted", "late", "graded"], default: "submitted" },
    grade: { type: String, trim: true, maxlength: 40 },
    feedback: { type: String, trim: true, maxlength: 4000 },
    gradedBy: { type: Schema.Types.ObjectId, ref: "User" },
    gradedAt: Date,
  },
  { timestamps: true }
);
HomeworkSubmissionSchema.index({ homeworkId: 1, studentId: 1 }, { unique: true });
HomeworkSubmissionSchema.index({ homeworkId: 1, status: 1, updatedAt: -1 });

export const HomeworkSubmission = models.HomeworkSubmission || model<IHomeworkSubmission>("HomeworkSubmission", HomeworkSubmissionSchema);
