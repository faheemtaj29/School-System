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
  /** Optional practice results from typing, reading and tracing activities. Older records simply have no activity. */
  activity: {
    typing: { accuracy: Number, wpm: Number, bestAccuracy: Number, bestWpm: Number, attempts: Number, at: Date },
    reading: { pagesRead: Number, at: Date },
    tracingAt: Date,
    games: { played: Number, won: Number, at: Date },
  },
}, { timestamps: true });
LearningProgressSchema.index({ studentId: 1, resourceId: 1 }, { unique: true });
export const LearningProgress = models.LearningProgress || model("LearningProgress", LearningProgressSchema);
