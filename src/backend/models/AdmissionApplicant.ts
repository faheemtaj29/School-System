import { Schema, model, models } from "mongoose";

export interface IAdmissionApplicant {
  email: string;
  phone: string;
  passwordHash: string;
  verifiedAt?: Date;
  codeHash?: string;
  codeExpiresAt?: Date;
  codeAttempts: number;
  lastCodeAt?: Date;
  sessionHash?: string;
  sessionExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IAdmissionApplicant>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, required: true, trim: true },
  passwordHash: { type: String, required: true },
  verifiedAt: Date,
  codeHash: String,
  codeExpiresAt: Date,
  codeAttempts: { type: Number, default: 0 },
  lastCodeAt: Date,
  sessionHash: String,
  sessionExpiresAt: Date,
}, { timestamps: true });

export const AdmissionApplicant = models.AdmissionApplicant || model<IAdmissionApplicant>("AdmissionApplicant", schema);
