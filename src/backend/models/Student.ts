import { Schema, models, model, Types } from "mongoose";
import { SetupRevisionSchema, type ISetupRevision } from "./SetupRevision";

export interface IStudent {
  sourceAdmissionId?: Types.ObjectId;
  admissionNo: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  gender?: "male" | "female" | "other";
  dateOfBirth?: Date;
  address?: string;
  classId?: Types.ObjectId;
  learnerType: "school" | "external";
  rollNumber?: string;
  parentName?: string;
  parentPhone?: string;
  parentEmail?: string;
  admissionDate?: Date;
  status: "active" | "inactive" | "graduated";
  branchCode?: string;
  /** Fee concession category — applied automatically on voucher generation. */
  discountType?:
    | "none"
    | "teacher_child"
    | "staff_child"
    | "sibling"
    | "merit"
    | "need_based"
    | "custom";
  discountPercent?: number;
  linkedTeacherId?: Types.ObjectId;
  cnic?: string;
  nationality?: string;
  religion?: string;
  previousSchool?: string;
  /** Transfer / Leaving Certificate fields */
  tcNo?: string;
  tcIssuedDate?: Date;
  leavingDate?: Date;
  leavingReason?: string;
  conductRemark?: string;
  /** Extensible key/value bag for CustomField definitions. */
  custom?: Record<string, unknown>;
  /** Photo as a data URL, served by /api/students/[id]/photo. */
  photoData?: string;
  photoUpdatedAt?: Date;
  user?: Types.ObjectId;
  /** Parent's portal login (one parent login can have several children). */
  parentUser?: Types.ObjectId;
  setupHistory?: ISetupRevision[];
  createdAt: Date;
  updatedAt: Date;
}

const StudentSchema = new Schema<IStudent>(
  {
    sourceAdmissionId: { type: Schema.Types.ObjectId, ref: "Admission", unique: true, sparse: true },
    admissionNo: { type: String, required: true, unique: true, trim: true },
    firstName: { type: String, required: true, trim: true },
    // Blank for one-word names (common in imports).
    lastName: { type: String, trim: true, default: "" },
    email: { type: String, lowercase: true, trim: true },
    phone: String,
    gender: { type: String, enum: ["male", "female", "other"] },
    dateOfBirth: Date,
    address: String,
    classId: { type: Schema.Types.ObjectId, ref: "Class" },
    learnerType: { type: String, enum: ["school", "external"], default: "school", index: true },
    rollNumber: String,
    parentName: String,
    parentPhone: String,
    parentEmail: String,
    admissionDate: Date,
    status: {
      type: String,
      enum: ["active", "inactive", "graduated"],
      default: "active",
    },
    branchCode: { type: String, uppercase: true, trim: true },
    discountType: {
      type: String,
      enum: ["none", "teacher_child", "staff_child", "sibling", "merit", "need_based", "custom"],
      default: "none",
    },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    linkedTeacherId: { type: Schema.Types.ObjectId, ref: "Teacher" },
    cnic: { type: String, trim: true },
    nationality: String,
    religion: String,
    previousSchool: String,
    tcNo: { type: String, sparse: true },
    tcIssuedDate: Date,
    leavingDate: Date,
    leavingReason: String,
    conductRemark: String,
    custom: { type: Schema.Types.Mixed, default: {} },
    photoData: { type: String, select: false },
    photoUpdatedAt: Date,
    user: { type: Schema.Types.ObjectId, ref: "User" },
    parentUser: { type: Schema.Types.ObjectId, ref: "User", index: true, sparse: true },
    setupHistory: { type: [SetupRevisionSchema], select: false, default: undefined },
  },
  { timestamps: true }
);

StudentSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { learnerType: "external", email: { $type: "string" } }, name: "unique_external_learner_email" }
);

export const Student = models.Student || model<IStudent>("Student", StudentSchema);
