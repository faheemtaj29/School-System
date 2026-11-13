import { Schema, models, model, Types } from "mongoose";

/**
 * A student's course registration for one semester. The credit total drives the semester
 * tuition voucher (Fee), so registration, credit limit and fees stay in step.
 */
export interface ISemesterRegistration {
  studentId: Types.ObjectId;
  academicYear: string;
  semester: number;
  subjectIds: Types.ObjectId[];
  totalCredits: number;
  /** The tuition voucher raised from the credit hours, when a credit-hour fee is set. */
  feeId?: Types.ObjectId;
  registeredBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SemesterRegistrationSchema = new Schema<ISemesterRegistration>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    academicYear: { type: String, required: true, trim: true },
    semester: { type: Number, required: true, min: 1, max: 24 },
    subjectIds: [{ type: Schema.Types.ObjectId, ref: "Subject" }],
    totalCredits: { type: Number, required: true, min: 0 },
    feeId: { type: Schema.Types.ObjectId, ref: "Fee" },
    registeredBy: String,
  },
  { timestamps: true }
);

SemesterRegistrationSchema.index({ studentId: 1, academicYear: 1, semester: 1 }, { unique: true });

export const SemesterRegistration =
  models.SemesterRegistration ||
  model<ISemesterRegistration>("SemesterRegistration", SemesterRegistrationSchema);
