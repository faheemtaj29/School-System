import { Schema, models, model } from "mongoose";

const academicProgramSchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  department: { type: String, required: true, trim: true },
  level: { type: String, enum: ["school", "college", "undergraduate", "postgraduate", "diploma"], required: true },
  durationYears: { type: Number, required: true, min: 1, max: 12 },
  semesters: { type: Number, required: true, min: 1, max: 24 },
  requiredCredits: { type: Number, required: true, min: 0, max: 1000 },
  status: { type: String, enum: ["active", "archived"], default: "active" },
}, { timestamps: true });

export const AcademicProgram = models.AcademicProgram || model("AcademicProgram", academicProgramSchema);
