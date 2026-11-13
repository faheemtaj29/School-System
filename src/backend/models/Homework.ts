import { Schema, models, model, Types } from "mongoose";

/** A homework task or a daily diary entry posted for one class. */
export interface IHomework {
  kind: "homework" | "diary";
  title: string;
  details?: string;
  classId: Types.ObjectId;
  subjectId?: Types.ObjectId;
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
    classId: { type: Schema.Types.ObjectId, ref: "Class", required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject" },
    assignedDate: { type: Date, default: Date.now },
    dueDate: Date,
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdByName: String,
  },
  { timestamps: true }
);

HomeworkSchema.index({ classId: 1, assignedDate: -1 });

export const Homework = models.Homework || model<IHomework>("Homework", HomeworkSchema);
