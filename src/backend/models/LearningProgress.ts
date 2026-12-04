import { Schema, model, models } from "mongoose";

/** Student-owned completion state for class-published notes and learning resources. */
const LearningProgressSchema = new Schema({
  studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
  classId: { type: Schema.Types.ObjectId, ref: "Class", required: true },
  subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
  resourceId: { type: Schema.Types.ObjectId, ref: "KnowledgeDoc", required: true },
  status: { type: String, enum: ["started", "completed"], default: "started" },
  startedAt: { type: Date, default: Date.now },
  completedAt: Date,
  quiz: { lessonUpdatedAt: Date, correct: { type: [Boolean], default: undefined } },
}, { timestamps: true });
LearningProgressSchema.index({ studentId: 1, resourceId: 1 }, { unique: true });
export const LearningProgress = models.LearningProgress || model("LearningProgress", LearningProgressSchema);
