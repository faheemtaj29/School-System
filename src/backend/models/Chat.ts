import { Schema, models, model, Types } from "mongoose";

export interface IChatMessage {
  from: "visitor" | "agent" | "bot";
  text: string;
  agentName?: string;
  at: Date;
}

/** A website visitor's conversation: answered by the bot until they ask for a person, then by staff. */
export interface IChatThread {
  tokenHash: string;
  name: string;
  phone?: string;
  /** bot = automatic answers · waiting = asked for a person · open = a staff member is replying · closed */
  status: "bot" | "waiting" | "open" | "closed";
  messages: IChatMessage[];
  unreadForAgent: number;
  assignedTo?: Types.ObjectId;
  assignedName?: string;
  lastAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ChatThreadSchema = new Schema<IChatThread>(
  {
    tokenHash: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, trim: true, maxlength: 30 },
    status: { type: String, enum: ["bot", "waiting", "open", "closed"], default: "bot" },
    messages: [
      {
        _id: false,
        from: { type: String, enum: ["visitor", "agent", "bot"], required: true },
        text: { type: String, required: true, maxlength: 1500 },
        agentName: String,
        at: { type: Date, default: Date.now },
      },
    ],
    unreadForAgent: { type: Number, default: 0 },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User" },
    assignedName: String,
    lastAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
ChatThreadSchema.index({ status: 1, lastAt: -1 });
// Visitors' chats are not kept for ever.
ChatThreadSchema.index({ lastAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

export const ChatThread = models.ChatThread || model<IChatThread>("ChatThread", ChatThreadSchema);
