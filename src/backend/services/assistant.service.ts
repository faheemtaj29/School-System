/**
 * The in-app assistant. It works only from this school's own data and screens (no outside AI):
 * it understands English and Roman Urdu questions, answers like a financial accountant, a
 * teacher's assistant or an office assistant depending on who is logged in, and can scan the
 * data for mistakes. Anything outside the project is politely declined.
 */
import { dbConnect } from "@/backend/config/database";
import { findBrowser } from "@/backend/lib/pdf";
import { mailReady } from "@/backend/lib/mailer";
import { resolveTeacher } from "@/backend/lib/portal";
import { Voucher } from "@/backend/models/Accounting";
import { Attendance } from "@/backend/models/Attendance";
import { ClassModel } from "@/backend/models/Class";
import { Fee } from "@/backend/models/Fee";
import { Inquiry, Visitor } from "@/backend/models/FrontDesk";
import { LeaveRequest } from "@/backend/models/HR";
import { Homework } from "@/backend/models/Homework";
import { InventoryItem } from "@/backend/models/Inventory";
import { Settings } from "@/backend/models/Settings";
import { Student } from "@/backend/models/Student";
import { accountingService } from "@/backend/services/accounting.service";
import type { SessionUser } from "@/backend/types";

export type AssistantAnswer = {
  text: string;
  links?: { label: string; href: string }[];
  table?: { head: string[]; rows: string[][] };
  chips?: string[];
};

type Role = "admin" | "staff" | "teacher";
type Ctx = { session: SessionUser; role: Role; text: string };
type Skill = { id: string; match: RegExp; roles: Role[]; run: (c: Ctx) => Promise<AssistantAnswer> };

const round = (n: number) => Math.round(n * 100) / 100;
const money = (n: number) => round(n).toLocaleString("en-PK", { maximumFractionDigits: 2 });
const fullName = (s: { firstName?: string; lastName?: string }) => `${s.firstName || ""} ${s.lastName || ""}`.trim();
const label = (c: { name?: string; section?: string }) => `${c.name || ""}${c.section ? `-${c.section}` : ""}`;
const dayRange = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return { start, end: new Date(start.getTime() + 864e5) };
};

/** The classes a teacher looks after; admin and staff see all of them. */
async function myClasses(c: Ctx) {
  if (c.role !== "teacher") return ClassModel.find().select("name section").sort({ level: 1, name: 1 }).lean();
  const t = await resolveTeacher(c.session);
  return t ? ClassModel.find({ classTeacher: t._id }).select("name section").lean() : [];
}

/* ── data checks (the "bug finder") ───────────────────────────────── */

type Finding = { level: "error" | "warn" | "info"; title: string; detail: string; fix: string; href?: string };

async function runChecks(role: Role): Promise<Finding[]> {
  await dbConnect();
  const out: Finding[] = [];
  const add = (f: Finding) => out.push(f);

  if (role !== "teacher") {
    const unbalanced = await Voucher.aggregate([
      { $match: { status: "posted" } },
      { $project: { number: 1, diff: { $subtract: [{ $sum: "$lines.debit" }, { $sum: "$lines.credit" }] } } },
      { $match: { $expr: { $gt: [{ $abs: "$diff" }, 0.01] } } },
      { $limit: 8 },
    ]);
    if (unbalanced.length) {
      add({ level: "error", title: `${unbalanced.length}${unbalanced.length === 8 ? "+" : ""} posted voucher(s) where debit ≠ credit`, detail: unbalanced.map((v: { number: string; diff: number }) => `${v.number} (${money(v.diff)})`).join(", "), fix: "Open each voucher, correct the lines so debit equals credit, or reverse it and post again.", href: "/accounting" });
    }
    const [over, paidMismatch, pendingMismatch] = await Promise.all([
      Fee.countDocuments({ $expr: { $gt: ["$paidAmount", { $add: ["$amount", 0.01] }] } }),
      Fee.countDocuments({ status: "paid", $expr: { $lt: ["$paidAmount", { $subtract: ["$amount", 0.01] }] } }),
      Fee.countDocuments({ status: { $in: ["pending", "overdue"] }, paidAmount: { $gt: 0 } }),
    ]);
    if (over) add({ level: "error", title: `${over} fee voucher(s) paid more than the amount`, detail: "Paid amount is greater than the voucher total.", fix: "Open the voucher in Fees and correct the paid amount or the voucher total.", href: "/fees" });
    if (paidMismatch) add({ level: "error", title: `${paidMismatch} voucher(s) marked Paid but not fully paid`, detail: "Status says paid while money received is less than the amount.", fix: "Open the voucher and collect the balance, or set the status to Partial.", href: "/fees" });
    if (pendingMismatch) add({ level: "warn", title: `${pendingMismatch} voucher(s) show Pending/Overdue although money was received`, detail: "Status was not updated after a payment.", fix: "Open the voucher and save it again so the status follows the payments.", href: "/fees" });

    const [noClass, noPhone] = await Promise.all([
      Student.countDocuments({ status: "active", $or: [{ classId: null }, { classId: { $exists: false } }] }),
      Student.countDocuments({ status: "active", $or: [{ parentPhone: "" }, { parentPhone: null }, { parentPhone: { $exists: false } }] }),
    ]);
    if (noClass) add({ level: "error", title: `${noClass} active student(s) without a class`, detail: "They cannot be billed, marked in attendance or get result cards.", fix: "Open Students, edit each one and choose a class.", href: "/students" });
    if (noPhone) add({ level: "warn", title: `${noPhone} active student(s) without a parent phone number`, detail: "Fee reminders, WhatsApp results and family payments need it (brothers and sisters are matched by it).", fix: "Add the parent phone on each student profile.", href: "/students" });

    const billed = await Student.aggregate([{ $match: { status: "active", classId: { $ne: null } } }, { $group: { _id: "$classId", n: { $sum: 1 } } }]);
    const noFee = await ClassModel.find({ _id: { $in: billed.map((b) => b._id) }, $or: [{ feeStructure: { $size: 0 } }, { feeStructure: { $exists: false } }] }).select("name section").lean();
    if (noFee.length) add({ level: "warn", title: `${noFee.length} class(es) with students but no monthly fee set`, detail: noFee.slice(0, 8).map(label).join(", "), fix: "Fees → Fee Structure & Monthly Billing: enter the monthly fee heads for the class.", href: "/fees" });

    const stock = await InventoryItem.find({ $or: [{ quantity: { $lt: 0 } }, { quantity: 0, status: { $ne: "out" } }, { status: "out", quantity: { $gt: 0 } }] }).select("sku name quantity status").limit(8).lean();
    if (stock.length) add({ level: "error", title: `${stock.length} stock item(s) with a wrong quantity or status`, detail: stock.map((i: { sku: string; quantity: number }) => `${i.sku} (${i.quantity})`).join(", "), fix: "Check the stock vouchers of these items; negative stock means more was issued than received.", href: "/inventory" });

    const s = await Settings.findOne().select("schoolName phone address passPercent").lean<{ schoolName?: string; phone?: string; address?: string; passPercent?: number } | null>();
    if (!s?.phone || !s?.address) add({ level: "warn", title: "School phone or address is missing", detail: "It prints on every document header and footer and on the website.", fix: "Settings → School profile: fill in phone and address.", href: "/settings" });
    if (!process.env.PUBLIC_BASE_URL) add({ level: "info", title: "PUBLIC_BASE_URL is not set", detail: "WhatsApp messages cannot carry links to challans, results or PDFs.", fix: "Set PUBLIC_BASE_URL in .env.local to your domain and restart." });
    if (!mailReady()) add({ level: "info", title: "Email (SMTP) is not set up", detail: "Documents cannot be emailed.", fix: "Add SMTP_HOST, SMTP_USER and SMTP_PASS to .env.local and restart." });
    if (!findBrowser()) add({ level: "warn", title: "Chrome or Edge not found on the server", detail: "PDFs for WhatsApp/email cannot be made.", fix: "Install Google Chrome on the server computer, or set CHROME_PATH in .env.local." });
  }

  // Everyone: attendance not marked today on a school day
  const classes = (await ClassModel.find().select("_id").lean()).map((c) => c._id);
  const { start, end } = dayRange();
  const weekday = start.getDay();
  if (weekday !== 0 && role !== "staff") {
    const done = await Attendance.find({ date: { $gte: start, $lt: end } }).select("classId").lean();
    const missing = classes.length - new Set(done.map((d) => String(d.classId))).size;
    if (missing > 0 && new Date().getHours() >= 10) add({ level: "info", title: `Attendance not marked today for ${missing} class(es)`, detail: "Ask the class teachers to mark it.", fix: "Attendance → choose the class and save.", href: "/attendance" });
  }
  return out;
}

/* ── skills ───────────────────────────────────────────────────────── */

const HOW_TO: { match: RegExp; title: string; steps: string[]; href: string }[] = [
  { match: /family|parent.*(pay|fee)|advance|sibling|bhai|behan/, title: "Take one payment for all of a parent's children", steps: ["Fees → Family payment", "Find any one child — brothers and sisters appear by parent phone", "Enter amount, cash/bank, date. Tick 'keep the rest as advance' if more than dues", "Print the family ledger from the result window"], href: "/fees" },
  { match: /result|transcript|marks/, title: "Prepare and print results", steps: ["Exams → Exam Center: set the term and enter marks", "Reports → Result Cards or Transcript", "Use Send to share the PDF on WhatsApp or email"], href: "/exams" },
  { match: /barcode|label|qr/, title: "Print barcode labels", steps: ["Inventory → Ledgers & Reports → Barcode Generation", "Tick the items (or none for all), set copies", "Print labels (thermal) or A4 sticker sheet"], href: "/inventory" },
  { match: /transport|bus|route|van/, title: "Run transport and bill it", steps: ["Campus Ops → Transport: add vehicle with route, stops and monthly fare", "Assign Student to put each child on a route", "Bill transport fee creates the month's fee vouchers"], href: "/campus" },
  { match: /certificate|leaving|character|admission form/, title: "Issue a student certificate", steps: ["Students → open the student → Documents", "Choose the certificate to print, or use Send to parent (PDF)"], href: "/students" },
  { match: /backup|update|restart|server/, title: "Back up and update the system", steps: ["Daily: npm run db:backup (schedule it)", "New version: double-click deploy\\update.bat"], href: "/help" },
  { match: /visitor|gate pass|inquiry|enquiry/, title: "Visitors and admission inquiries", steps: ["Front Desk → Sign in visitor to issue a numbered gate pass", "Admission inquiries tab: record each lead and its next follow-up"], href: "/frontdesk" },
];

const SKILLS: Skill[] = [
  {
    id: "health",
    roles: ["admin", "staff", "teacher"],
    match: /bug|error|problem|issues\b|galat|ghalti|ghlt|health|audit|scan|inconsisten|mistake|check (my )?(data|system|everything)|theek|thik hai/,
    async run(c) {
      const f = await runChecks(c.role);
      if (!f.length) return { text: "I checked the data and found no problems. ✔", chips: ["Today's collection", "Fee defaulters", "Is the trial balance balanced?"] };
      const order = { error: 0, warn: 1, info: 2 } as const;
      f.sort((a, b) => order[a.level] - order[b.level]);
      return {
        text: `I found ${f.filter((x) => x.level === "error").length} error(s), ${f.filter((x) => x.level === "warn").length} warning(s) and ${f.filter((x) => x.level === "info").length} note(s):`,
        table: { head: ["", "Problem", "How to fix"], rows: f.map((x) => [x.level === "error" ? "❌" : x.level === "warn" ? "⚠️" : "ℹ️", `${x.title} — ${x.detail}`, x.fix]) },
        links: [...new Map(f.filter((x) => x.href).map((x) => [x.href!, { label: `Open ${x.href}`, href: x.href! }])).values()].slice(0, 4),
      };
    },
  },
  {
    id: "collection",
    roles: ["admin", "staff"],
    match: /collection|wasool|received today|cash today|aaj.*(fee|cash|jama)|today.*(fee|cash|receipt|received)/,
    async run() {
      await dbConnect();
      const { start, end } = dayRange();
      const rows = await Fee.aggregate([
        { $unwind: "$payments" },
        { $match: { "payments.date": { $gte: start, $lt: end } } },
        { $group: { _id: "$payments.method", total: { $sum: "$payments.amount" }, n: { $sum: 1 } } },
        { $sort: { total: -1 } },
      ]);
      const total = rows.reduce((t, r) => t + r.total, 0);
      if (!rows.length) return { text: "No fee has been received today yet.", links: [{ label: "Collect a fee", href: "/fees" }] };
      return { text: `Today's fee collection: ${money(total)} in ${rows.reduce((t, r) => t + r.n, 0)} payment(s).`, table: { head: ["Received in", "Payments", "Amount"], rows: rows.map((r) => [String(r._id), String(r.n), money(r.total)]) }, links: [{ label: "Collections report", href: "/fees" }] };
    },
  },
  {
    id: "dues",
    roles: ["admin", "staff"],
    match: /defaulter|baqaya|baqaya|outstanding|overdue|unpaid|dues|due fee|kis ne fee nahi|fee nahi di|recover/,
    async run() {
      await dbConnect();
      const now = new Date();
      const rows = await Fee.aggregate([
        { $match: { $expr: { $gt: ["$amount", { $add: [{ $ifNull: ["$paidAmount", 0] }, 0.009] }] } } },
        { $group: { _id: "$studentId", due: { $sum: { $subtract: ["$amount", { $ifNull: ["$paidAmount", 0] }] } }, overdue: { $sum: { $cond: [{ $lt: ["$dueDate", now] }, { $subtract: ["$amount", { $ifNull: ["$paidAmount", 0] }] }, 0] } }, n: { $sum: 1 } } },
        { $sort: { due: -1 } },
      ]);
      const total = rows.reduce((t, r) => t + r.due, 0);
      const overdue = rows.reduce((t, r) => t + r.overdue, 0);
      const top = rows.slice(0, 8);
      const students = await Student.find({ _id: { $in: top.map((r) => r._id) } }).select("firstName lastName admissionNo parentPhone").lean();
      const by = new Map(students.map((s) => [String(s._id), s]));
      return {
        text: `${rows.length} student(s) owe ${money(total)} in total; ${money(overdue)} of it is past the due date. Highest dues:`,
        table: { head: ["Student", "Phone", "Challans", "Due"], rows: top.map((r) => { const s = by.get(String(r._id)); return [s ? `${fullName(s)} (${s.admissionNo})` : "—", s?.parentPhone || "no phone", String(r.n), money(r.due)]; }) },
        links: [{ label: "Defaulters list", href: "/fees" }, { label: "Send reminders on WhatsApp", href: "/messages?kind=fee" }],
      };
    },
  },
  {
    id: "books",
    roles: ["admin", "staff"],
    match: /trial|balanced|balance sheet|books|ledger|accounts? (are|is)|debit|credit/,
    async run() {
      const tb = await accountingService.trialBalance();
      const diff = round(tb.totalDebit - tb.totalCredit);
      const bad = await Voucher.countDocuments({ status: "posted" });
      return {
        text: Math.abs(diff) < 0.01
          ? `The trial balance is balanced: debit and credit are both ${money(tb.totalDebit)} (${bad} posted vouchers). ✔`
          : `The trial balance is OUT of balance by ${money(Math.abs(diff))} (debit ${money(tb.totalDebit)} vs credit ${money(tb.totalCredit)}). Ask me to "check for errors" to list the vouchers causing it.`,
        links: [{ label: "Trial balance", href: "/accounting" }],
        chips: ["Check for errors"],
      };
    },
  },
  {
    id: "attendance",
    roles: ["admin", "staff", "teacher"],
    match: /attendance|hazri|hazir|absent|ghair hazir|present today|gair hazir/,
    async run(c) {
      await dbConnect();
      const { start, end } = dayRange();
      const classes = await myClasses(c);
      if (!classes.length) return { text: "No class is assigned to you yet. Ask the office to set you as a class teacher.", links: [{ label: "Attendance", href: "/attendance" }] };
      const sheets = await Attendance.find({ date: { $gte: start, $lt: end }, classId: { $in: classes.map((x) => x._id) } }).lean();
      const marked = new Set(sheets.map((s) => String(s.classId)));
      const notMarked = classes.filter((x) => !marked.has(String(x._id)));
      const absentIds = sheets.flatMap((s) => s.records.filter((r: { status: string }) => r.status === "absent").map((r: { studentId: unknown }) => String(r.studentId)));
      const absent = absentIds.length ? await Student.find({ _id: { $in: absentIds } }).select("firstName lastName classId").populate("classId", "name section").lean() : [];
      return {
        text: `${marked.size} of ${classes.length} class(es) have attendance today; ${absent.length} student(s) absent.${notMarked.length ? ` Not marked yet: ${notMarked.slice(0, 10).map(label).join(", ")}.` : ""}`,
        table: absent.length ? { head: ["Absent student", "Class"], rows: absent.slice(0, 25).map((s) => [fullName(s), label(s.classId as never)]) } : undefined,
        links: [{ label: "Mark attendance", href: "/attendance" }],
      };
    },
  },
  {
    id: "classes",
    roles: ["admin", "staff", "teacher"],
    match: /my class|meri class|strength|how many students|kitne (bache|bachay|talba)|student count|total students/,
    async run(c) {
      await dbConnect();
      const classes = await myClasses(c);
      if (!classes.length) return { text: "No class is assigned to you yet." };
      const counts = await Student.aggregate([{ $match: { status: "active", classId: { $in: classes.map((x) => x._id) } } }, { $group: { _id: "$classId", n: { $sum: 1 } } }]);
      const by = new Map(counts.map((x) => [String(x._id), x.n]));
      const rows = classes.map((x) => [label(x), String(by.get(String(x._id)) || 0)]);
      return { text: `${rows.reduce((t, r) => t + Number(r[1]), 0)} active student(s) in ${classes.length} class(es).`, table: { head: ["Class", "Students"], rows: rows.slice(0, 40) }, links: [{ label: "Students", href: "/students" }] };
    },
  },
  {
    id: "homework",
    roles: ["admin", "teacher"],
    match: /homework|diary|home work|ghar ka kaam/,
    async run(c) {
      await dbConnect();
      const classes = await myClasses(c);
      const items = await Homework.find({ classId: { $in: classes.map((x) => x._id) }, kind: "homework", dueDate: { $gte: dayRange().start, $lt: new Date(Date.now() + 4 * 864e5) } }).populate("classId", "name section").sort({ dueDate: 1 }).limit(15).lean();
      return {
        text: items.length ? `${items.length} homework item(s) due in the next 3 days.` : "No homework is due in the next 3 days.",
        table: items.length ? { head: ["Class", "Homework", "Due"], rows: items.map((h) => [label(h.classId as never), h.title, new Date(h.dueDate).toLocaleDateString("en-GB")]) } : undefined,
        links: [{ label: "Homework & Diary", href: "/homework" }],
      };
    },
  },
  {
    id: "office",
    roles: ["admin", "staff"],
    match: /visitor|gate pass|inquir|enquir|admission lead|follow.?up|front desk/,
    async run() {
      await dbConnect();
      const [inside, open, due] = await Promise.all([
        Visitor.countDocuments({ status: "in" }),
        Inquiry.countDocuments({ status: { $nin: ["admitted", "lost"] } }),
        Inquiry.countDocuments({ status: { $nin: ["admitted", "lost"] }, followUpDate: { $lte: new Date() } }),
      ]);
      return { text: `${inside} visitor(s) are inside now. ${open} admission inquiries are open, ${due} need a follow-up today or earlier.`, links: [{ label: "Front Desk", href: "/frontdesk" }, { label: "Live chats", href: "/chat" }] };
    },
  },
  {
    id: "stock",
    roles: ["admin", "staff"],
    match: /stock|inventory|reorder|low item|khatam|store/,
    async run() {
      await dbConnect();
      const items = await InventoryItem.find({ status: { $in: ["low", "out"] } }).select("sku name quantity reorderLevel status").sort({ quantity: 1 }).limit(15).lean();
      return {
        text: items.length ? `${items.length} item(s) are low or out of stock.` : "All items are above their reorder level.",
        table: items.length ? { head: ["Item", "In stock", "Reorder at", "Status"], rows: items.map((i) => [`${i.name} (${i.sku})`, String(i.quantity), String(i.reorderLevel), i.status]) } : undefined,
        links: [{ label: "Inventory", href: "/inventory" }],
      };
    },
  },
  {
    id: "leave",
    roles: ["admin", "staff"],
    match: /leave|chutti|chhutti/,
    async run() {
      await dbConnect();
      const n = await LeaveRequest.countDocuments({ status: "pending" });
      return { text: n ? `${n} leave request(s) are waiting for approval.` : "No leave request is waiting.", links: [{ label: "HR & Payroll", href: "/hr" }] };
    },
  },
  {
    id: "howto",
    roles: ["admin", "staff", "teacher"],
    match: /how (do|to|can)|kaise|kese|steps|guide|tarika|tareeqa|where (do|is|can)/,
    async run(c) {
      const hit = HOW_TO.find((h) => h.match.test(c.text.toLowerCase()));
      if (!hit) return { text: "Tell me what you want to do — for example: family payment, result card, barcode labels, transport, certificates, visitors, backup.", chips: HOW_TO.map((h) => h.title.split(" ").slice(0, 3).join(" ")).slice(0, 5) };
      return { text: `${hit.title}:\n${hit.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`, links: [{ label: "Open", href: hit.href }] };
    },
  },
];

function helpFor(role: Role): AssistantAnswer {
  const who = role === "teacher" ? "teacher's assistant" : role === "staff" ? "office and accounts assistant" : "accountant and principal's assistant";
  const lines: Record<Role, string[]> = {
    admin: ["Today's collection", "Fee defaulters", "Is the trial balance balanced?", "Check for errors", "Attendance today", "Low stock", "Visitors and inquiries"],
    staff: ["Today's collection", "Fee defaulters", "Check for errors", "Visitors and inquiries", "Low stock", "Pending leaves"],
    teacher: ["Attendance today", "My classes", "Homework due", "Check for errors", "How do I print a result card?"],
  };
  return { text: `I am your ${who}. I only use this school's own data. Ask me in English or Roman Urdu — for example:`, chips: lines[role] };
}

export const assistantService = {
  async ask(rawText: string, session: SessionUser): Promise<AssistantAnswer> {
    const role = (["admin", "staff", "teacher"].includes(session.role) ? session.role : "teacher") as Role;
    const text = String(rawText || "").trim().slice(0, 300);
    if (!text || /^(hi|hello|salam|assalam\S*|aoa|hey|help|madad|menu)\b/i.test(text)) return helpFor(role);
    const c: Ctx = { session, role, text };
    const t = text.toLowerCase();
    for (const skill of SKILLS) {
      if (skill.roles.includes(role) && skill.match.test(t)) {
        try {
          return await skill.run(c);
        } catch (e) {
          console.error("[assistant]", skill.id, e);
          return { text: "I could not read that data just now. Please try again in a moment." };
        }
      }
    }
    const blocked = SKILLS.find((s) => !s.roles.includes(role) && s.match.test(t));
    if (blocked) return { text: "That information is not part of your role. Please ask the office or the administrator." };
    return { ...helpFor(role), text: "I can only help with this school's own work — fees, accounts, attendance, classes, stock, front desk and finding mistakes in the data. Try one of these:" };
  },
};
