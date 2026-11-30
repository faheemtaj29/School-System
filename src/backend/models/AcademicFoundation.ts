/**
 * Phase 1 normalized data foundation.
 *
 * These collections are intentionally additive: the existing Student, Settings
 * and AcademicSession documents remain the live source until a verified,
 * module-by-module migration is approved. No UI depends on these models yet.
 */
import { Schema, model, models, Types } from "mongoose";

export interface ICampus {
  institutionCode: string;
  code: string;
  name: string;
  legacyBranchCode?: string;
  address?: string;
  phone?: string;
  email?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CampusSchema = new Schema<ICampus>(
  {
    institutionCode: { type: String, required: true, uppercase: true, trim: true, default: "MAIN" },
    code: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    legacyBranchCode: { type: String, uppercase: true, trim: true },
    address: String,
    phone: String,
    email: { type: String, lowercase: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

CampusSchema.index({ institutionCode: 1, code: 1 }, { unique: true });
CampusSchema.index({ institutionCode: 1, legacyBranchCode: 1 }, { unique: true, partialFilterExpression: { legacyBranchCode: { $type: "string" } } });

export const Campus = models.Campus || model<ICampus>("Campus", CampusSchema);

export type EnrollmentStatus = "active" | "transferred" | "promoted" | "withdrawn" | "graduated" | "cancelled";

export interface IStudentEnrollment {
  studentId: Types.ObjectId;
  institutionCode: string;
  campusId: Types.ObjectId;
  academicSessionId: Types.ObjectId;
  classId: Types.ObjectId;
  rollNumber?: string;
  startDate: Date;
  endDate?: Date;
  status: EnrollmentStatus;
  isCurrent: boolean;
  legacyStudentClassId?: string;
  reason?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StudentEnrollmentSchema = new Schema<IStudentEnrollment>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    institutionCode: { type: String, required: true, uppercase: true, trim: true, default: "MAIN" },
    campusId: { type: Schema.Types.ObjectId, ref: "Campus", required: true, index: true },
    academicSessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true, index: true },
    classId: { type: Schema.Types.ObjectId, ref: "Class", required: true, index: true },
    rollNumber: { type: String, trim: true },
    startDate: { type: Date, required: true, default: Date.now },
    endDate: Date,
    status: {
      type: String,
      enum: ["active", "transferred", "promoted", "withdrawn", "graduated", "cancelled"],
      default: "active",
    },
    isCurrent: { type: Boolean, default: true },
    legacyStudentClassId: { type: String, trim: true, sparse: true },
    reason: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

StudentEnrollmentSchema.index(
  { studentId: 1, academicSessionId: 1 },
  { unique: true, partialFilterExpression: { isCurrent: true } }
);
StudentEnrollmentSchema.index({ institutionCode: 1, campusId: 1, academicSessionId: 1, classId: 1, status: 1 });

export const StudentEnrollment =
  models.StudentEnrollment || model<IStudentEnrollment>("StudentEnrollment", StudentEnrollmentSchema);

export type GuardianRelation = "father" | "mother" | "guardian" | "sibling" | "other";

export interface IGuardian {
  legacyStudentId?: Types.ObjectId;
  institutionCode: string;
  firstName: string;
  lastName?: string;
  cnic?: string;
  phone?: string;
  alternatePhone?: string;
  email?: string;
  occupation?: string;
  address?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const GuardianSchema = new Schema<IGuardian>(
  {
    legacyStudentId: { type: Schema.Types.ObjectId, ref: "Student" },
    institutionCode: { type: String, required: true, uppercase: true, trim: true, default: "MAIN" },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, trim: true, default: "" },
    cnic: { type: String, trim: true, sparse: true },
    phone: { type: String, trim: true },
    alternatePhone: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    occupation: { type: String, trim: true },
    address: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

GuardianSchema.index({ institutionCode: 1, cnic: 1 }, { unique: true, partialFilterExpression: { cnic: { $type: "string", $gt: "" } } });
GuardianSchema.index({ institutionCode: 1, legacyStudentId: 1 }, { unique: true, partialFilterExpression: { legacyStudentId: { $type: "objectId" } } });
GuardianSchema.index({ institutionCode: 1, phone: 1 });

export const Guardian = models.Guardian || model<IGuardian>("Guardian", GuardianSchema);

export interface IStudentGuardian {
  studentId: Types.ObjectId;
  guardianId: Types.ObjectId;
  relation: GuardianRelation;
  isPrimaryContact: boolean;
  isFeeResponsible: boolean;
  isPortalContact: boolean;
  canCollectStudent: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const StudentGuardianSchema = new Schema<IStudentGuardian>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    guardianId: { type: Schema.Types.ObjectId, ref: "Guardian", required: true, index: true },
    relation: { type: String, enum: ["father", "mother", "guardian", "sibling", "other"], required: true },
    isPrimaryContact: { type: Boolean, default: false },
    isFeeResponsible: { type: Boolean, default: false },
    isPortalContact: { type: Boolean, default: false },
    canCollectStudent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

StudentGuardianSchema.index({ studentId: 1, guardianId: 1 }, { unique: true });
StudentGuardianSchema.index({ studentId: 1, isPrimaryContact: 1 });

export const StudentGuardian =
  models.StudentGuardian || model<IStudentGuardian>("StudentGuardian", StudentGuardianSchema);

export type StudentDocumentType =
  | "birth_certificate"
  | "b_form"
  | "cnic"
  | "previous_result"
  | "transfer_certificate"
  | "medical_record"
  | "photo"
  | "other";

export interface IStudentDocument {
  studentId: Types.ObjectId;
  institutionCode: string;
  documentType: StudentDocumentType;
  title: string;
  storageKey: string;
  mimeType?: string;
  fileSize?: number;
  issuedOn?: Date;
  expiresOn?: Date;
  verifiedAt?: Date;
  verifiedBy?: Types.ObjectId;
  status: "active" | "replaced" | "rejected" | "archived";
  sourceType?: string;
  sourceId?: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StudentDocumentSchema = new Schema<IStudentDocument>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    institutionCode: { type: String, required: true, uppercase: true, trim: true, default: "MAIN" },
    documentType: {
      type: String,
      enum: ["birth_certificate", "b_form", "cnic", "previous_result", "transfer_certificate", "medical_record", "photo", "other"],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    storageKey: { type: String, required: true, trim: true },
    mimeType: { type: String, trim: true, maxlength: 150 },
    fileSize: { type: Number, min: 0 },
    issuedOn: Date,
    expiresOn: Date,
    verifiedAt: Date,
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
    status: { type: String, enum: ["active", "replaced", "rejected", "archived"], default: "active" },
    sourceType: { type: String, trim: true, maxlength: 100 },
    sourceId: { type: String, trim: true, maxlength: 100 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

StudentDocumentSchema.index({ studentId: 1, documentType: 1, status: 1 });
StudentDocumentSchema.index({ institutionCode: 1, expiresOn: 1 });

export const StudentDocument =
  models.StudentDocument || model<IStudentDocument>("StudentDocument", StudentDocumentSchema);
