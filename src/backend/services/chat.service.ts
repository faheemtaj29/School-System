/**
 * Website chat: an answering bot built from the school's own public information (no outside AI),
 * a hand-over to a live person, and the staff side of the conversation.
 */
import { createHash, randomBytes } from "crypto";
import { dbConnect } from "@/backend/config/database";
import { ChatThread, type IChatMessage } from "@/backend/models/Chat";
import { siteService } from "@/backend/services/site.service";
import { ServiceError, type SessionUser } from "@/backend/types";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);

type Reply = { text: string; chips?: string[]; handoff?: boolean; link?: { label: string; href: string } };

const GREETING = /^(hi|hello|hey|salam|salaam|assalam|assalamo|aoa|asalam)\b/i;
const WANTS_PERSON = /\b(live\s*agent|human|real person|agent|representative|operator|someone|talk to|speak to|call me|baat karni|baat karna|baat kar|insan|banda|aadmi|admi|mulazim|staff member)\b/i;

function waLink(whatsapp: string | undefined, phone: string | undefined, text: string) {
  const raw = (whatsapp || "").trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  const digits = (raw || phone || "").replace(/\D/g, "");
  if (digits.length < 8) return "";
  const number = digits.startsWith("0") ? `92${digits.slice(1)}` : digits;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/** What the website needs to draw the chat button: WhatsApp link and school name. */
async function publicInfo() {
  const d = await siteService.publicData();
  return { d, whatsapp: waLink(d.content.whatsapp, d.contact.phone, `Assalam o Alaikum, I have a question about ${d.content.brandName}.`) };
}

async function answer(text: string): Promise<Reply> {
  const t = text.toLowerCase();
  const { d } = await publicInfo();
  const name = d.content.brandName;
  const contactLine = [d.contact.address, d.contact.phone ? `Phone: ${d.contact.phone}` : "", d.contact.email ? `Email: ${d.contact.email}` : ""].filter(Boolean).join("\n");
  const chips = ["Admissions", "Fees", "Courses", "Contact", "Talk to a person"];

  if (WANTS_PERSON.test(t) && !/staff fee|office timing/.test(t)) {
    return { text: "Sure — I am connecting you with our team. Please keep this window open; someone will reply here shortly. You can also continue on WhatsApp.", handoff: true };
  }
  if (GREETING.test(t.trim()) || t.trim().length < 3) {
    return { text: `Assalam o Alaikum! Welcome to ${name}. How can I help you today?`, chips };
  }
  if (/admission|enrol|enrolment|apply|dakhla|daakhla|داخلہ|form/.test(t)) {
    return {
      text: `${d.content.admissionsTitle || "Admissions"}\n${d.content.admissionsBody || "Admissions are open. Fill in the online form and our office will contact you."}${d.academicYear ? `\nSession: ${d.academicYear}` : ""}`,
      link: { label: "Apply online", href: "/admissions" },
      chips: ["Fees", "Courses", "Contact", "Talk to a person"],
    };
  }
  if (/fee|fees|charges|tuition|dues|kitni|kitna|paisay|paise|funding|cost/.test(t)) {
    const withFee = d.courses.filter((c) => Number(c.fee) > 0).slice(0, 6);
    const lines = withFee.map((c) => `• ${c.title}: ${d.currency} ${Number(c.fee).toLocaleString()}`);
    return {
      text: lines.length
        ? `Course fees:\n${lines.join("\n")}\nSchool class fees depend on the class and any concession — our office will give you the exact amount.`
        : "School fees depend on the class and any concession (for example siblings). Our office will give you the exact amount for your child's class.",
      link: { label: "Ask the office", href: "#agent" },
      chips: ["Admissions", "Talk to a person", "Contact"],
    };
  }
  if (/course|program|programme|class|classes|grade|subject|level|stream/.test(t)) {
    const courses = d.courses.slice(0, 6).map((c) => `• ${c.title}${c.level ? ` (${c.level})` : ""}`);
    const classes = d.classOptions.slice(0, 12).map((c) => c.label).join(", ");
    return {
      text: `${courses.length ? `Courses:\n${courses.join("\n")}\n` : ""}${classes ? `Classes: ${classes}.` : ""}`.trim() || "Please contact the office for the list of classes and courses.",
      link: { label: "See courses", href: "/courses" },
      chips: ["Admissions", "Fees", "Talk to a person"],
    };
  }
  if (/contact|address|where|location|map|phone|number|call|email|mail|timing|time|open|rabta|pata/.test(t)) {
    return { text: contactLine || "Please use the contact page to reach us.", link: { label: "Contact page", href: "/contact" }, chips: ["Admissions", "Talk to a person"] };
  }
  if (/about|school|history|facilit|mission|vision/.test(t)) {
    return { text: `${d.content.aboutTitle || name}\n${d.content.aboutBody || d.content.tagline || ""}`.trim(), chips };
  }
  if (/thank|shukria|jazak|ok\b|okay/.test(t)) return { text: "You are welcome! Anything else I can help with?", chips };
  return {
    text: "I am not sure I can answer that properly. Would you like to talk to someone from our team? I can connect you here, or you can message us on WhatsApp.",
    chips: ["Talk to a person", "Admissions", "Fees", "Contact"],
  };
}

function view(messages: IChatMessage[]) {
  return messages.map((m) => ({ from: m.from, text: m.text, agentName: m.agentName, at: m.at }));
}

export const chatService = {
  async info() {
    const { d, whatsapp } = await publicInfo();
    return { brandName: d.content.brandName, whatsapp, phone: d.contact.phone };
  },

  /** A visitor opens the chat: a thread is created and the bot greets or answers. */
  async start(input: { name: string; phone?: string; text: string }) {
    await dbConnect();
    const name = clean(input.name, 80) || "Visitor";
    const text = clean(input.text, 500);
    if (!text) throw new ServiceError("VALIDATION", "Type your message", 400);
    const token = randomBytes(32).toString("base64url");
    const thread = await ChatThread.create({
      tokenHash: hash(token),
      name,
      phone: clean(input.phone, 30),
      messages: [{ from: "visitor", text, at: new Date() }],
      unreadForAgent: 0,
    });
    const reply = await answer(text);
    const out = await this.botReply(String(thread._id), reply);
    return { token, status: out.status, chips: reply.chips || [], link: reply.link || null, messages: out.messages };
  },

  async botReply(id: string, reply: Reply) {
    const t = await ChatThread.findById(id);
    if (!t) throw new ServiceError("NOT_FOUND", "Chat not found", 404);
    t.messages.push({ from: "bot", text: reply.text, at: new Date() });
    if (reply.handoff) {
      t.status = "waiting";
      t.unreadForAgent += 1;
    }
    t.lastAt = new Date();
    await t.save();
    return { status: t.status as string, messages: view(t.messages) };
  },

  async find(token: string) {
    await dbConnect();
    const t = await ChatThread.findOne({ tokenHash: hash(String(token || "")) });
    if (!t) throw new ServiceError("NOT_FOUND", "This chat has ended — please start a new one", 404);
    return t;
  },

  async visitorSend(token: string, rawText: string) {
    const t = await this.find(token);
    const text = clean(rawText, 500);
    if (!text) throw new ServiceError("VALIDATION", "Type your message", 400);
    if (t.messages.length > 300) throw new ServiceError("VALIDATION", "This chat is too long — please call us or start a new chat", 400);
    t.messages.push({ from: "visitor", text, at: new Date() });
    t.lastAt = new Date();
    if (t.status === "closed") t.status = "bot";
    if (t.status !== "bot") t.unreadForAgent += 1;
    await t.save();
    if (t.status === "bot") {
      const reply = await answer(text);
      const out = await this.botReply(String(t._id), reply);
      return { status: out.status, chips: reply.chips || [], link: reply.link || null, messages: out.messages };
    }
    return { status: t.status as string, chips: [], link: null, messages: view(t.messages) };
  },

  /** The visitor's window asks for anything new (staff replies) every few seconds. */
  async visitorPoll(token: string) {
    const t = await this.find(token);
    return { status: t.status as string, messages: view(t.messages) };
  },

  /* ── staff side ─────────────────────────────────────── */

  async list(status?: string | null) {
    await dbConnect();
    const filter = status && status !== "all" ? { status } : { status: { $ne: "closed" } };
    const rows = await ChatThread.find(filter).sort({ unreadForAgent: -1, lastAt: -1 }).limit(100).select("name phone status unreadForAgent assignedName lastAt messages").lean();
    return rows.map((r) => {
      const last = r.messages[r.messages.length - 1];
      return {
        _id: String(r._id),
        name: r.name,
        phone: r.phone || "",
        status: r.status,
        unread: r.unreadForAgent,
        assignedName: r.assignedName || "",
        lastAt: r.lastAt,
        preview: last ? `${last.from === "visitor" ? "" : "You: "}${last.text}`.slice(0, 90) : "",
      };
    });
  },

  async get(id: string) {
    await dbConnect();
    const t = await ChatThread.findById(id);
    if (!t) throw new ServiceError("NOT_FOUND", "Chat not found", 404);
    if (t.unreadForAgent) {
      t.unreadForAgent = 0;
      await t.save();
    }
    return { _id: String(t._id), name: t.name, phone: t.phone || "", status: t.status, assignedName: t.assignedName || "", messages: view(t.messages) };
  },

  async agentReply(id: string, rawText: string, session: SessionUser) {
    await dbConnect();
    const t = await ChatThread.findById(id);
    if (!t) throw new ServiceError("NOT_FOUND", "Chat not found", 404);
    const text = clean(rawText, 1000);
    if (!text) throw new ServiceError("VALIDATION", "Type a reply", 400);
    t.messages.push({ from: "agent", text, agentName: session.name, at: new Date() });
    t.status = "open";
    t.assignedTo = session.id as never;
    t.assignedName = session.name;
    t.unreadForAgent = 0;
    t.lastAt = new Date();
    await t.save();
    return this.get(id);
  },

  async setStatus(id: string, status: "closed" | "bot" | "waiting") {
    await dbConnect();
    const t = await ChatThread.findByIdAndUpdate(id, { status }, { new: true });
    if (!t) throw new ServiceError("NOT_FOUND", "Chat not found", 404);
    return { ok: true };
  },

  async waiting() {
    await dbConnect();
    return ChatThread.countDocuments({ status: { $in: ["waiting", "open"] }, unreadForAgent: { $gt: 0 } });
  },
};
