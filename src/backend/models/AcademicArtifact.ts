import { Schema, model, models } from "mongoose";

const schema = new Schema({
  ownerId: { type: String, required: true },
  kind: { type: String, enum: ["lesson", "paper"], required: true },
  classId: { type: String, required: true },
  subjectId: { type: String, required: true },
  title: { type: String, required: true },
  onlineContent: Schema.Types.Mixed,
  content: { type: Schema.Types.Mixed, required: true },
}, { timestamps: true });

schema.index({ ownerId: 1, kind: 1, classId: 1, subjectId: 1, updatedAt: -1 });

export const AcademicArtifact = models.AcademicArtifact || model("AcademicArtifact", schema);
