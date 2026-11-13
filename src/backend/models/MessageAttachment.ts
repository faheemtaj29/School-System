import { Schema, model, models } from "mongoose";

export interface IMessageAttachment {
  tokenHash: string;
  filename: string;
  data: Buffer;
  expiresAt: Date;
  createdAt: Date;
}

const MessageAttachmentSchema = new Schema<IMessageAttachment>({
  tokenHash: { type: String, required: true, unique: true },
  filename: { type: String, required: true },
  data: { type: Buffer, required: true, select: false },
  expiresAt: { type: Date, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

MessageAttachmentSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const MessageAttachment = models.MessageAttachment || model<IMessageAttachment>("MessageAttachment", MessageAttachmentSchema);
