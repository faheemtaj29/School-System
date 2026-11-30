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

/**
 * One question asked to the in-app assistant: what was asked, which skill answered, how
 * (built-in rules or the AI model), and whether the user marked the answer helpful.
 * Used by the "assistant report" to find questions it could not answer.
 */

export interface IAssistantLog {
  userId: Types.ObjectId | string;
  role: string;
  question: string;
  /** Skill id, "fallback" when not understood, "action" for a confirmed action. */
  skill?: string;
  mode: "rules" | "ai";
  ms: number;
  ok: boolean;
  /** Captures an attempted local-model failure even when safe rules answered afterwards. */
  aiAttempt?: "answered" | "empty" | "failed";
  aiError?: string;
  helpful?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AssistantLogSchema = new Schema<IAssistantLog>(
  {
    userId: { type: Schema.Types.Mixed, required: true, index: true },
    role: { type: String, required: true },
    question: { type: String, required: true, maxlength: 500 },
    skill: String,
    mode: { type: String, enum: ["rules", "ai"], default: "rules" },
    ms: { type: Number, default: 0 },
    ok: { type: Boolean, default: true },
    aiAttempt: { type: String, enum: ["answered", "empty", "failed"] },
    aiError: { type: String, maxlength: 500 },
    helpful: Boolean,
  },
  { timestamps: true }
);

AssistantLogSchema.index({ createdAt: -1 });
// Keep 180 days of history.
AssistantLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 3600, name: "ttl_180d" });

export const AssistantLog = models.AssistantLog || model<IAssistantLog>("AssistantLog", AssistantLogSchema);

/** Durable approval queue for any AI-requested action that changes school data or sends messages. */
const AssistantActionSchema = new Schema(
  {
    actionId: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.Mixed, required: true, index: true },
    requestedRole: { type: String, required: true },
    kind: { type: String, required: true },
    roles: { type: [String], default: [] },
    label: { type: String, required: true, maxlength: 300 },
    payload: { type: Schema.Types.Mixed, required: true },
    status: { type: String, enum: ["pending", "running", "completed", "failed", "expired"], default: "pending", index: true },
    // Indexed by the TTL index below; `index: true` here would duplicate it.
    expiresAt: { type: Date, required: true },
    confirmedAt: Date,
    completedAt: Date,
    result: String,
    error: String,
  },
  { timestamps: true },
);
AssistantActionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });
export const AssistantAction = models.AssistantAction || model("AssistantAction", AssistantActionSchema);

/** Short-lived per-user working context for follow-up questions (e.g. "aur class 5 ki?"). */
const AssistantConversationSchema = new Schema(
  {
    userId: { type: Schema.Types.Mixed, required: true, unique: true, index: true },
    state: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);
AssistantConversationSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });
export const AssistantConversation = models.AssistantConversation || model("AssistantConversation", AssistantConversationSchema);

/** A saved chat (history) of one user, shown in the assistant's history list. */
const AssistantChatSchema = new Schema(
  {
    userId: { type: Schema.Types.Mixed, required: true, index: true },
    title: { type: String, maxlength: 120, default: "New chat" },
    messages: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true },
);
AssistantChatSchema.index({ userId: 1, updatedAt: -1 });
export const AssistantChat = models.AssistantChat || model("AssistantChat", AssistantChatSchema);

/**
 * What the assistant has learnt inside this school: phrases that mean another question
 * ("fees ka hisaab" → "today's collection") and facts staff taught it ("school timing 8 to 1:30").
 */
export interface IAssistantMemory {
  kind: "alias" | "fact";
  /** Normalised words used for matching. */
  phrase: string;
  /** What the user typed when teaching. */
  text: string;
  /** alias → the question it stands for; fact → the answer to give. */
  target: string;
  keywords: string[];
  uses: number;
  source: "taught" | "auto";
  createdBy?: Types.ObjectId | string;
  createdByName?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AssistantMemorySchema = new Schema<IAssistantMemory>(
  {
    kind: { type: String, enum: ["alias", "fact"], required: true },
    phrase: { type: String, required: true, maxlength: 300, index: true },
    text: { type: String, required: true, maxlength: 300 },
    target: { type: String, required: true, maxlength: 1000 },
    keywords: { type: [String], default: [] },
    uses: { type: Number, default: 0 },
    source: { type: String, enum: ["taught", "auto"], default: "taught" },
    createdBy: Schema.Types.Mixed,
    createdByName: String,
  },
  { timestamps: true }
);
AssistantMemorySchema.index({ kind: 1, phrase: 1 }, { unique: true });

export const AssistantMemory = models.AssistantMemory || model<IAssistantMemory>("AssistantMemory", AssistantMemorySchema);

/** A document (PDF, Word, text) uploaded for the assistant to learn and answer from. */
export interface IKnowledgeDoc {
  title: string;
  fileName: string;
  /** Where the file is kept on the server (outside the public folder). */
  path: string;
  mime: string;
  size: number;
  pages: number;
  words: number;
  chapters?: { title: string; startPage: number; endPage: number }[];
  /** Who may get answers from it: staff roles always; "all" also lets the parent/student portal use it later. */
  audience: "staff" | "all";
  classId?: Types.ObjectId;
  subjectId?: Types.ObjectId;
  published?: boolean;
  uploadedBy?: Types.ObjectId | string;
  uploadedByName?: string;
  createdAt: Date;
  updatedAt: Date;
}

const KnowledgeChapterSchema = new Schema(
  {
    title: { type: String, required: true, maxlength: 240 },
    startPage: { type: Number, required: true, min: 1 },
    endPage: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const KnowledgeDocSchema = new Schema<IKnowledgeDoc>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    fileName: { type: String, required: true, maxlength: 255 },
    path: { type: String, required: true },
    mime: String,
    size: Number,
    pages: { type: Number, default: 1 },
    words: { type: Number, default: 0 },
    chapters: { type: [KnowledgeChapterSchema], default: [] },
    audience: { type: String, enum: ["staff", "all"], default: "staff" },
    classId: { type: Schema.Types.ObjectId, ref: "Class", index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject" },
    published: { type: Boolean, default: false },
    uploadedBy: Schema.Types.Mixed,
    uploadedByName: String,
  },
  { timestamps: true }
);

export const KnowledgeDoc = models.KnowledgeDoc || model<IKnowledgeDoc>("KnowledgeDoc", KnowledgeDocSchema);

/** One passage of a learnt document, with its search words. */
export interface IKnowledgeChunk {
  docId: Types.ObjectId;
  page: number;
  text: string;
  terms: string[];
  createdAt: Date;
}

const KnowledgeChunkSchema = new Schema<IKnowledgeChunk>(
  {
    docId: { type: Schema.Types.ObjectId, ref: "KnowledgeDoc", required: true, index: true },
    page: { type: Number, default: 1 },
    text: { type: String, required: true },
    terms: { type: [String], default: [], index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const KnowledgeChunk = models.KnowledgeChunk || model<IKnowledgeChunk>("KnowledgeChunk", KnowledgeChunkSchema);
