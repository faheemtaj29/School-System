import { Schema, models, model } from "mongoose";

export interface ISubject {
  name: string;
  code: string;
  description?: string;
  /** Weekly periods at school level, credit hours at college / university. */
  credits: number;
  stage?: string;
  markComponents?: { key: string; label: string; maxMarks: number }[];
  createdAt: Date;
  updatedAt: Date;
}

const SubjectSchema = new Schema<ISubject>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: String,
    credits: { type: Number, default: 1 },
    stage: { type: String, trim: true },
    markComponents: {
      type: [new Schema({ key: { type: String, required: true }, label: { type: String, required: true }, maxMarks: { type: Number, required: true, min: 1 } }, { _id: false })],
      default: [],
    },
  },
  { timestamps: true }
);

export const Subject = models.Subject || model<ISubject>("Subject", SubjectSchema);
