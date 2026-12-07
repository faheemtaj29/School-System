/**
 * Monthly fee billing — class fee structures, automatic monthly challans,
 * counter collection with receipts, and data for printing challans / receipts.
 */
import { printHeader } from "@/backend/services/accounting.service";
import { letterhead, letterheads } from "@/backend/lib/letterhead";
import { recordAudit } from "@/backend/lib/audit";
import { Types } from "mongoose";
import { dbConnect } from "@/backend/config/database";
import { ClassModel } from "@/backend/models/Class";
import { Fee, type IFeePayment } from "@/backend/models/Fee";
import { LedgerEntry } from "@/backend/models/Ledger";
import { AuditEvent } from "@/backend/models/Platform";
import { Settings } from "@/backend/models/Settings";
import { Student } from "@/backend/models/Student";
import { allocateCode } from "@/backend/services/numbering.service";
import { feeService, newBatch, syncFeeLedger } from "@/backend/services/fee.service";
import { accountingService } from "@/backend/services/accounting.service";
import { ServiceError, type SessionUser } from "@/backend/types";
import type { AdvanceFeeInput, CollectFeeInput, FeeStructureInput } from "@/backend/validators/fee.validator";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function round(n: number) {
  return Math.round(n * 100) / 100;
}

function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

function currentMonth(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function classLabel(c?: { name?: string; section?: string } | null) {
  if (!c?.name) return "—";
  return c.section ? `${c.name} - ${c.section}` : c.name;
}

import { DEFAULT_CHALLAN_TERMS } from "@/lib/challanTerms";
import { challanToken } from "@/backend/lib/challanLink";

/** Head-wise split in whole rupees that still adds up to the total (the largest head takes the rounding). */
function wholeRupees(parts: { label: string; amount: number }[], total: number) {
  const out = parts.map((p) => ({ label: p.label, amount: Math.round(p.amount) })).sort((a, b) => b.amount - a.amount);
  if (out.length) out[0].amount = round(out[0].amount + total - out.reduce((t, p) => t + p.amount, 0));
  return out;
}

const lines = (text?: string | null) => String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);

/** Fee settings plus the letterhead of one campus (the default campus when none is given). */
async function schoolHeader(branchCode?: string | null) {
  const s = await Settings.findOne()
    .select("lateFeePercent lateFeeGraceDays challanValidityDays challanBanks challanNotes branches defaultBranchCode")
    .lean();
  const head = await letterhead(branchCode);
  return {
    name: head.name,
    campus: head.campus,
    address: head.address,
    phone: head.phone,
    email: head.email,
    website: head.website,
    signatures: head.signatures,
    registrationNo: head.registrationNo,
    currency: head.currency,
    lateFeePercent: s?.lateFeePercent ?? 0,
    lateFeeGraceDays: s?.lateFeeGraceDays ?? 0,
    challanValidityDays: s?.challanValidityDays ?? 5,
    banks: lines(s?.challanBanks),
    // Until the school writes its own, the standard terms are printed.
    notes: lines(s?.challanNotes || DEFAULT_CHALLAN_TERMS),
    branches: (s?.branches || []).map((b: { code: string; name: string }) => ({ code: b.code, name: b.name })),
    defaultBranchCode: s?.defaultBranchCode || "",
    logoUrl: head.logoUrl,
  };
}

type FeeLean = {
  _id: Types.ObjectId;
  studentId: {
    _id: Types.ObjectId;
    firstName: string;
    lastName: string;
    admissionNo: string;
    rollNumber?: string;
    parentName?: string;
    parentPhone?: string;
    classId?: { name: string; section: string } | null;
  } | null;
  title: string;
  lines: { head: string; amount: number }[];
  originalAmount?: number;
  amount: number;
  discountAmount?: number;
  discountType?: string;
  discountPercent?: number;
  dueDate: Date;
  status: string;
  paidAmount: number;
  paymentDate?: Date;
  method?: IFeePayment["method"];
  receiptNo?: string;
  payments?: IFeePayment[];
  billingMonth?: string;
  lateFeeAmount?: number;
  lateFeeApplied?: boolean;
  createdAt?: Date;
  branchCode?: string;
};

const studentFields = {
  path: "studentId",
  select: "firstName lastName admissionNo rollNumber parentName parentPhone classId",
  populate: { path: "classId", select: "name section" },
} as const;

export const feeBillingService = {
  async structure() {
    await dbConnect();
    const [classes, counts, settings] = await Promise.all([
      ClassModel.find().select("name section level feeStructure").lean(),
      Student.aggregate<{ _id: Types.ObjectId; n: number }>([
        { $match: { status: "active" } },
        { $group: { _id: "$classId", n: { $sum: 1 } } },
      ]),
      Settings.findOne().select("autoMonthlyFees feeGenerateDay feeDueDay lastAutoFeeMonth currency optionLists admissionFeeStructure admissionDueDays").lean(),
    ]);
    const countBy = new Map(counts.map((c) => [String(c._id), c.n]));
    return {
      settings: {
        autoMonthlyFees: settings?.autoMonthlyFees ?? false,
        feeGenerateDay: settings?.feeGenerateDay ?? 1,
        feeDueDay: settings?.feeDueDay ?? 10,
        lastAutoFeeMonth: settings?.lastAutoFeeMonth || null,
        currency: settings?.currency || "PKR",
        feeHeads: settings?.optionLists?.feeHeads || [],
        admissionLines: settings?.admissionFeeStructure || [],
        admissionDueDays: settings?.admissionDueDays ?? 7,
      },
      classes: classes
        .sort(
          (a, b) =>
            (a.level ?? 0) - (b.level ?? 0) ||
            a.name.localeCompare(b.name, undefined, { numeric: true }) ||
            a.section.localeCompare(b.section)
        )
        .map((c) => ({
          _id: String(c._id),
          classLabel: classLabel(c),
          students: countBy.get(String(c._id)) || 0,
          lines: c.feeStructure || [],
          monthly: round((c.feeStructure || []).reduce((s: number, l: { amount: number }) => s + l.amount, 0)),
        })),
    };
  },

  async saveStructure(data: FeeStructureInput) {
    await dbConnect();
    for (const c of data.classes) {
      const lines = c.lines
        .map((l) => ({ head: l.head.trim(), amount: round(Number(l.amount) || 0) }))
        .filter((l) => l.head && l.amount > 0);
      await ClassModel.updateOne({ _id: c.classId }, { $set: { feeStructure: lines } });
    }
    const patch: Record<string, unknown> = {};
    if (data.autoMonthlyFees !== undefined) patch.autoMonthlyFees = data.autoMonthlyFees;
    if (data.feeGenerateDay !== undefined) patch.feeGenerateDay = data.feeGenerateDay;
    if (data.feeDueDay !== undefined) patch.feeDueDay = data.feeDueDay;
    if (data.admissionLines !== undefined) patch.admissionFeeStructure = data.admissionLines.map((line) => ({ head: line.head.trim(), amount: round(Number(line.amount) || 0) })).filter((line) => line.head && line.amount > 0);
    if (data.admissionDueDays !== undefined) patch.admissionDueDays = data.admissionDueDays;
    if (Object.keys(patch).length) await Settings.updateOne({}, { $set: patch }, { upsert: true });
    const configuredHeads = [...data.classes.flatMap((item) => item.lines.map((line) => line.head.trim())), ...(data.admissionLines || []).map((line) => line.head.trim())].filter(Boolean);
    if (configuredHeads.length) {
      const names = [...new Set(configuredHeads)];
      await Settings.updateOne({}, { $addToSet: { "optionLists.feeHeads": { $each: names } } });
      for (const name of names) await accountingService.feeHeadAccount(name);
    }
    return this.structure();
  },

  async monthlyRunHistory() {
    await dbConnect();
    const events = await AuditEvent.find({ entity: "fees:monthly-run" })
      .sort({ createdAt: -1, _id: -1 })
      .limit(30)
      .select("after actorName createdAt")
      .lean();
    return events.map(event => ({
      id: String(event._id),
      runAt: event.createdAt,
      actorName: event.actorName,
      month: event.after?.month,
      source: event.after?.source,
      created: event.after?.created,
      skipped: event.after?.skipped,
      failedClasses: event.after?.failedClasses,
    }));
  },

  /** Raise this month's challan for every active student of each class that has a fee structure. */
  async generateMonth(month: string, classIds?: string[], options?: { automatic?: boolean; actor?: SessionUser }) {
    await dbConnect();
    const settings = await Settings.findOne().select("feeDueDay").lean();
    const [y, m] = month.split("-").map(Number);
    const dueDay = Math.min(28, settings?.feeDueDay || 10);
    const dueDate = `${y}-${String(m).padStart(2, "0")}-${String(dueDay).padStart(2, "0")}`;
    const query: Record<string, unknown> = { "feeStructure.0": { $exists: true } };
    if (classIds?.length) query._id = { $in: classIds };
    const classes = await ClassModel.find(query).select("name section feeStructure").lean();
    if (!classes.length) {
      throw new ServiceError(
        "VALIDATION",
        classIds?.length
          ? "The chosen class has no monthly fee set yet — set it under Fee Structure & Monthly Billing first"
          : "No class has a monthly fee set yet — set it under Fee Structure & Monthly Billing first",
        400
      );
    }
    // One batch for the whole run, so its challans can be printed / sent together afterwards.
    const issueBatch = newBatch();

    const results = [];
    let created = 0;
    let skipped = 0;
    let billed = 0;
    for (const cls of classes) {
      try {
        const r = await feeService.generateBulk({
          classId: String(cls._id),
          lines: cls.feeStructure,
          title: `Monthly Fee · ${monthLabel(month)}`,
          dueDate,
          billingMonth: month,
          issueBatch,
        });
        created += r.created;
        skipped += r.skipped;
        billed += r.billedAmount;
        results.push({ classLabel: classLabel(cls), created: r.created, skipped: r.skipped });
      } catch (e) {
        // A class without active students is not an error for a whole-school run.
        // Keep internal database/error details out of the API response.
        console.error("[fees] monthly billing failed for class", {
          classId: String(cls._id),
          error: e,
        });
        results.push({
          classLabel: classLabel(cls),
          created: 0,
          skipped: 0,
          note: "Billing failed for this class. Check server logs and retry.",
        });
      }
    }
    await recordAudit({
      module: "fees",
      entity: "monthly-run",
      entityId: issueBatch,
      action: "generate",
      summary: "Monthly fee generation for " + month,
      actor: options?.actor,
      details: {
        month,
        source: options?.automatic ? "automatic" : "manual",
        created,
        skipped,
        failedClasses: results.filter(result => result.note).map(result => result.classLabel),
      },
    });
    return { month, monthLabel: monthLabel(month), dueDate, classes: results, created, skipped, billedAmount: round(billed), issueBatch };
  },

  /**
   * Run the monthly billing once per month on/after the configured day.
   * The month is claimed atomically, so parallel triggers never double-bill.
   */
  async runAutoIfDue(now = new Date()) {
    await dbConnect();
    const settings = await Settings.findOne().select("autoMonthlyFees feeGenerateDay lastAutoFeeMonth").lean();
    if (!settings?.autoMonthlyFees) return null;
    if (now.getDate() < (settings.feeGenerateDay || 1)) return null;
    const month = currentMonth(now);
    if (settings.lastAutoFeeMonth === month) return null;
    const claimed = await Settings.findOneAndUpdate(
      { _id: settings._id, lastAutoFeeMonth: { $ne: month } },
      { $set: { lastAutoFeeMonth: month } }
    );
    if (!claimed) return null;
    try {
      const result = await this.generateMonth(month, undefined, { automatic: true });
      if (result.classes.some((item) => "note" in item)) {
        // Some classes failed even though the whole-school run returned a partial result.
        // Release the claim so the next request can retry; already-created challans are skipped.
        await Settings.updateOne(
          { _id: settings._id, lastAutoFeeMonth: month },
          { $unset: { lastAutoFeeMonth: 1 } }
        );
      }
      console.log(`[fees] automatic billing for ${month}: ${result.created} challan(s) raised`);
      return result;
    } catch (error) {
      // Release the monthly claim if billing fails, so a later request can retry.
      await Settings.updateOne(
        { _id: settings._id, lastAutoFeeMonth: month },
        { $unset: { lastAutoFeeMonth: 1 } }
      );
      throw error;
    }
  },

  /** Record money received at the counter and issue a receipt number for it. */
  /**
   * Fee paid in advance: the coming months' challans are raised now from the class fee
   * structure (concession applied) and paid together under one receipt number. Monthly
   * billing later finds those months already billed and skips them.
   */
  async advance(input: AdvanceFeeInput, actor?: SessionUser) {
    await dbConnect();
    if (!Types.ObjectId.isValid(input.studentId)) throw new ServiceError("VALIDATION", "Invalid student", 400);
    const student = await Student.findById(input.studentId).select("classId status branchCode firstName lastName").lean();
    if (!student) throw new ServiceError("NOT_FOUND", "Student not found", 404);
    if (student.status !== "active") throw new ServiceError("VALIDATION", "Only an active student can pay in advance", 400);
    const cls = await ClassModel.findById(student.classId).select("name section feeStructure").lean();
    if (!cls?.feeStructure?.length) {
      throw new ServiceError("VALIDATION", "Set this class's monthly fee first (Fees → Fee Structure & Monthly Billing)", 400);
    }
    const settings = await Settings.findOne().select("feeDueDay").lean();
    const dueDay = Math.min(28, settings?.feeDueDay || 10);
    const [y0, m0] = input.fromMonth.split("-").map(Number);
    const months = Array.from({ length: input.months }, (_, i) => {
      const d = new Date(Date.UTC(y0, m0 - 1 + i, 1));
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    });
    for (const month of months) {
      await feeService.generateBulk({
        classId: String(cls._id),
        studentId: input.studentId,
        lines: cls.feeStructure,
        title: `Monthly Fee · ${monthLabel(month)}`,
        dueDate: `${month}-${String(dueDay).padStart(2, "0")}`,
        billingMonth: month,
      });
    }
    const fees = await Fee.find({ studentId: input.studentId, billingMonth: { $in: months } })
      .select("billingMonth amount paidAmount branchCode")
      .sort({ billingMonth: 1 })
      .lean();
    const open = fees.filter((f) => round(f.amount - (f.paidAmount || 0)) > 0);
    if (!open.length) throw new ServiceError("VALIDATION", "These months are already paid", 400);
    const receiptNo = await allocateCode("receipt", open[0].branchCode || student.branchCode);
    const note = input.note || `Advance fee — ${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}`;
    const paid = [];
    for (const [i, f] of open.entries()) {
      const amount = round(f.amount - (f.paidAmount || 0));
      // One receipt for the whole advance; each month carries it as /1, /2 … (receipt numbers are unique per challan).
      const monthReceipt = open.length > 1 ? `${receiptNo}/${i + 1}` : receiptNo;
      await this.collect(String(f._id), { amount, method: input.method, date: input.date, note }, actor, monthReceipt);
      paid.push({ month: f.billingMonth, monthLabel: monthLabel(f.billingMonth!), amount, feeId: String(f._id) });
    }
    return {
      receiptNo,
      months: paid,
      alreadyPaid: fees.length - open.length,
      total: round(paid.reduce((t, p) => t + p.amount, 0)),
    };
  },

  /**
   * Children of one family = students whose parent phone number matches. Returns the student
   * itself first, then its brothers and sisters (every status; callers filter).
   */
  async familyOf(studentId: string) {
    await dbConnect();
    if (!Types.ObjectId.isValid(studentId)) throw new ServiceError("VALIDATION", "Invalid student", 400);
    const me = await Student.findById(studentId).select("firstName lastName admissionNo classId status parentName parentPhone branchCode").populate("classId", "name section feeStructure").lean();
    if (!me) throw new ServiceError("NOT_FOUND", "Student not found", 404);
    const digits = String(me.parentPhone || "").replace(/\D/g, "");
    let kids = [me];
    if (digits.length >= 7) {
      const tail = digits.slice(-10);
      const others = await Student.find({ _id: { $ne: me._id }, parentPhone: { $exists: true, $ne: "" } })
        .select("firstName lastName admissionNo classId status parentName parentPhone branchCode")
        .populate("classId", "name section feeStructure")
        .lean();
      kids = [me, ...others.filter((c) => String(c.parentPhone || "").replace(/\D/g, "").endsWith(tail))];
    }
    return kids;
  },

  /** What the family owes now, child by child — shown before the money is taken. */
  async familyOverview(studentId: string) {
    const kids = (await this.familyOf(studentId)).filter((k) => k.status === "active");
    const fees = await Fee.find({ studentId: { $in: kids.map((k) => k._id) } }).select("studentId amount paidAmount").lean();
    const students = kids.map((k) => {
      const cls = k.classId as unknown as { name?: string; section?: string; feeStructure?: { amount: number }[] } | null;
      const due = round(fees.filter((f) => String(f.studentId) === String(k._id)).reduce((t, f) => t + Math.max(0, f.amount - (f.paidAmount || 0)), 0));
      return {
        _id: String(k._id),
        name: `${k.firstName} ${k.lastName}`,
        admissionNo: k.admissionNo,
        classLabel: classLabel(cls),
        due,
        monthlyFee: round((cls?.feeStructure || []).reduce((t, l) => t + l.amount, 0)),
      };
    });
    return {
      parentName: kids[0]?.parentName || "",
      parentPhone: kids[0]?.parentPhone || "",
      students,
      totalDue: round(students.reduce((t, s) => t + s.due, 0)),
      monthlyTotal: round(students.reduce((t, s) => t + s.monthlyFee, 0)),
    };
  },

  /**
   * One payment from a parent for all their children, under one receipt number: it first clears
   * every open challan (oldest first); whatever is left raises the coming months for all the
   * children, one month at a time, so no child is paid further ahead than another.
   */
  async collectFamily(
    input: { studentId: string; amount: number; method: "cash" | "card" | "bank" | "online"; date?: string; note?: string; advance?: boolean },
    actor?: SessionUser
  ) {
    await dbConnect();
    const total = round(input.amount);
    if (!(total > 0)) throw new ServiceError("VALIDATION", "Enter the amount received", 400);
    const kids = (await this.familyOf(input.studentId)).filter((k) => k.status === "active");
    if (!kids.length) throw new ServiceError("VALIDATION", "No active student in this family", 400);
    const ids = kids.map((k) => k._id);
    const open = (await Fee.find({ studentId: { $in: ids } }).sort({ dueDate: 1, createdAt: 1 }).select("studentId amount paidAmount title").lean())
      .filter((f) => round(f.amount - (f.paidAmount || 0)) > 0);
    const openTotal = round(open.reduce((t, f) => t + (f.amount - (f.paidAmount || 0)), 0));
    const canAdvance = kids.some((k) => (k.classId as unknown as { feeStructure?: unknown[] } | null)?.feeStructure?.length);
    if (total > openTotal && !input.advance) {
      throw new ServiceError("VALIDATION", `The family owes ${openTotal} now. Tick "keep the rest as advance" to put ${round(total - openTotal)} towards the coming months.`, 400);
    }
    if (total > openTotal && !canAdvance) {
      throw new ServiceError("VALIDATION", "Set the class monthly fee first (Fees → Fee Structure) so the advance can be applied to coming months", 400);
    }

    const receiptNo = await allocateCode("receipt", kids[0].branchCode);
    const note = input.note || "Family payment";
    let remaining = total;
    let seq = 0;
    let ledgerSyncPending = false;
    type KidRow = { _id: string; name: string; admissionNo: string; lines: { title: string; amount: number; feeId: string; advance: boolean }[] };
    const byKid = new Map<string, KidRow>();
    const record = (kidId: string, title: string, amount: number, feeId: string, advance: boolean) => {
      const k = kids.find((x) => String(x._id) === kidId)!;
      const row: KidRow = byKid.get(kidId) || { _id: kidId, name: `${k.firstName} ${k.lastName}`, admissionNo: k.admissionNo, lines: [] };
      row.lines.push({ title, amount, feeId, advance });
      byKid.set(kidId, row);
    };
    const pay = async (feeId: string, kidId: string, title: string, amount: number, advance: boolean) => {
      const result = await this.collect(feeId, { amount, method: input.method, date: input.date, note }, actor, `${receiptNo}/${++seq}`);
      if (result.ledgerSyncPending) ledgerSyncPending = true;
      remaining = round(remaining - amount);
      record(kidId, title, amount, feeId, advance);
    };

    for (const f of open) {
      if (remaining <= 0) break;
      const amount = Math.min(round(f.amount - (f.paidAmount || 0)), remaining);
      await pay(String(f._id), String(f.studentId), f.title, amount, false);
    }

    if (remaining > 0) {
      const settings = await Settings.findOne().select("feeDueDay").lean();
      const dueDay = Math.min(28, settings?.feeDueDay || 10);
      const addMonth = (m: string) => {
        const [y, mo] = m.split("-").map(Number);
        const d = new Date(Date.UTC(y, mo, 1));
        return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      };
      // Each child's next month that is not yet billed (never earlier than this month).
      const next = new Map<string, string>();
      for (const k of kids) {
        const last = await Fee.find({ studentId: k._id, billingMonth: { $exists: true, $ne: null } }).sort({ billingMonth: -1 }).limit(1).select("billingMonth").lean();
        const start = last[0]?.billingMonth ? addMonth(last[0].billingMonth) : currentMonth();
        next.set(String(k._id), start < currentMonth() ? currentMonth() : start);
      }
      const withFees = kids.filter((k) => (k.classId as unknown as { feeStructure?: unknown[] } | null)?.feeStructure?.length);
      for (let turn = 0; turn < 36 && remaining > 0; turn++) {
        for (const k of withFees) {
          if (remaining <= 0) break;
          const kidId = String(k._id);
          const cls = k.classId as unknown as { _id: unknown; feeStructure: { head: string; amount: number }[] };
          const month = next.get(kidId)!;
          await feeService.generateBulk({
            classId: String(cls._id),
            studentId: kidId,
            lines: cls.feeStructure,
            title: `Monthly Fee · ${monthLabel(month)}`,
            dueDate: `${month}-${String(dueDay).padStart(2, "0")}`,
            billingMonth: month,
          });
          next.set(kidId, addMonth(month));
          const fee = await Fee.findOne({ studentId: k._id, billingMonth: month }).select("amount paidAmount title").lean();
          if (!fee) continue;
          const balance = round(fee.amount - (fee.paidAmount || 0));
          if (balance <= 0) continue;
          await pay(String(fee._id), kidId, fee.title, Math.min(balance, remaining), true);
        }
      }
    }
    if (remaining > 0.009) {
      throw new ServiceError("VALIDATION", `Received ${round(total - remaining)} of ${total}; ${remaining} could not be placed (no further months to bill). Receipt ${receiptNo} covers what was applied.`, 400);
    }
    const allocations = [...byKid.values()].map((k) => ({ ...k, total: round(k.lines.reduce((t, l) => t + l.amount, 0)) }));
    return {
      receiptNo,
      total,
      paidDues: round(allocations.flatMap((a) => a.lines).filter((l) => !l.advance).reduce((t, l) => t + l.amount, 0)),
      advance: round(allocations.flatMap((a) => a.lines).filter((l) => l.advance).reduce((t, l) => t + l.amount, 0)),
      allocations,
      ledgerSyncPending,
    };
  },

  /** One ledger for the whole family: every child's challans on one side, the parent's payments on the other. */
  async familyLedger(studentId: string) {
    const kids = await this.familyOf(studentId);
    const { feeLedger } = await import("@/backend/services/studentProfile.service");
    const ledgers = await Promise.all(kids.map((k) => feeLedger(String(k._id))));
    const rows = kids
      .flatMap((k, i) => ledgers[i].rows.map((r) => ({ ...r, studentId: String(k._id), student: `${k.firstName} ${k.lastName}` })))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    let balance = 0;
    const withBalance = rows.map((r) => {
      balance = round(balance + r.debit - r.credit);
      return { ...r, balance };
    });
    const receipts = new Map<string, { receiptNo: string; date: unknown; amount: number; students: Set<string> }>();
    for (const r of rows.filter((x) => x.kind === "payment")) {
      const base = String(r.number).split("/")[0];
      const row = receipts.get(base) || { receiptNo: base, date: r.date, amount: 0, students: new Set<string>() };
      row.amount = round(row.amount + r.credit);
      row.students.add(r.student);
      receipts.set(base, row);
    }
    const header = await printHeader(kids[0].branchCode);
    return {
      school: header.school,
      parentName: kids[0].parentName || "",
      parentPhone: kids[0].parentPhone || "",
      students: kids.map((k, i) => ({
        _id: String(k._id),
        name: `${k.firstName} ${k.lastName}`,
        admissionNo: k.admissionNo,
        classLabel: classLabel(k.classId as unknown as { name?: string; section?: string } | null),
        status: k.status,
        charged: ledgers[i].totalDebit,
        paid: ledgers[i].totalCredit,
        balance: ledgers[i].balance,
      })),
      rows: withBalance,
      receipts: [...receipts.values()].map((r) => ({ receiptNo: r.receiptNo, date: r.date, amount: r.amount, students: [...r.students] })),
      totalDebit: round(rows.reduce((t, r) => t + r.debit, 0)),
      totalCredit: round(rows.reduce((t, r) => t + r.credit, 0)),
      balance,
    };
  },

  async collect(feeId: string, data: CollectFeeInput, actor?: SessionUser, sharedReceiptNo?: string) {
    await dbConnect();
    if (!Types.ObjectId.isValid(feeId)) {
      throw new ServiceError("VALIDATION", "Invalid fee voucher ID", 400);
    }
    const amount = round(data.amount);
    const date = data.date ? new Date(data.date) : new Date();
    if (!Number.isFinite(date.getTime())) {
      throw new ServiceError("VALIDATION", "Payment date is invalid", 400);
    }
    const existing = await Fee.findById(feeId).select("amount paidAmount branchCode");
    if (!existing) throw new ServiceError("NOT_FOUND", "Fee voucher not found", 404);
    const balance = round(existing.amount - (existing.paidAmount || 0));
    if (balance <= 0) throw new ServiceError("VALIDATION", "This voucher is already fully paid", 400);
    if (amount > balance) {
      throw new ServiceError("VALIDATION", `Amount is more than the balance due (${balance})`, 400);
    }

    // Atomic balance predicate prevents concurrent counter requests from collecting
    // more than the outstanding amount on the same voucher.
    // Advance payments for several months use one receipt number (see advance()).
    const receiptNo = sharedReceiptNo || (await allocateCode("receipt", existing.branchCode));
    const fee = await Fee.findOneAndUpdate(
      {
        _id: feeId,
        $expr: {
          $lte: [
            { $add: [{ $ifNull: ["$paidAmount", 0] }, amount] },
            "$amount",
          ],
        },
      },
      {
        $inc: { paidAmount: amount },
        $push: {
          payments: { amount, date, method: data.method, receiptNo, receivedBy: actor?.name, note: data.note },
        },
        $set: { paymentDate: date, method: data.method, receiptNo },
      },
      { new: true, runValidators: true }
    );
    if (!fee) {
      const latest = await Fee.findById(feeId).select("amount paidAmount");
      if (!latest) throw new ServiceError("NOT_FOUND", "Fee voucher not found", 404);
      const latestBalance = round(latest.amount - (latest.paidAmount || 0));
      throw new ServiceError("VALIDATION", latestBalance <= 0
        ? "This voucher is already fully paid"
        : `Amount is more than the balance due (${latestBalance})`, 400);
    }
    await Fee.updateOne(
      { _id: fee._id, $expr: { $gte: ["$paidAmount", "$amount"] } },
      { $set: { status: "paid" } }
    );
    await Fee.updateOne(
      { _id: fee._id, status: { $ne: "paid" } },
      { $set: { status: "partial" } }
    );
    const updatedFee = await Fee.findById(fee._id);
    if (!updatedFee) throw new ServiceError("NOT_FOUND", "Fee voucher not found after collection", 404);
    let ledgerSyncPending = false;
    try {
      // Ledger posting is idempotent by source type + fee ID. Do not make the
      // caller repeat a successful collection if accounting is temporarily unavailable.
      await syncFeeLedger(updatedFee);
    } catch (error) {
      console.error("[fees] payment saved; retrying idempotent ledger synchronization", {
        feeId: String(updatedFee._id),
        receiptNo,
        error,
      });
      try {
        await syncFeeLedger(updatedFee);
      } catch (retryError) {
        ledgerSyncPending = true;
        console.error("[fees] payment saved but ledger synchronization failed", {
          feeId: String(updatedFee._id),
          receiptNo,
          error: retryError,
        });
      }
    }
    await recordAudit({
      module: "fees",
      action: "payment-collected",
      entity: "voucher",
      entityId: String(updatedFee._id),
      summary: `Received ${amount} by ${data.method} (receipt ${receiptNo})`,
      before: { paidAmount: round(existing.paidAmount || 0) },
      after: { paidAmount: updatedFee.paidAmount, status: updatedFee.status, method: data.method, receiptNo },
      actor,
    });
    return { fee: updatedFee.toObject(), receiptNo, ledgerSyncPending };
  },

  /**
   * Fee defaulters: one row per student with unpaid challans — how many months, which ones,
   * the total due, the oldest due date and how late it is, the parent's phone and the latest
   * challan (whose arrears line carries the older dues).
   */
  async defaulters(filters: { classId?: string; minMonths?: number; overdueOnly?: boolean; branch?: string } = {}) {
    await dbConnect();
    const now = new Date();
    const query: Record<string, unknown> = { status: { $in: ["pending", "partial", "overdue"] } };
    if (filters.overdueOnly) query.dueDate = { $lt: now };
    if (filters.branch) query.branchCode = filters.branch.toUpperCase();
    if (filters.classId && Types.ObjectId.isValid(filters.classId)) {
      const ids = await Student.find({ classId: filters.classId }).select("_id").lean();
      query.studentId = { $in: ids.map((x) => x._id) };
    }
    const fees = await Fee.find(query)
      .select("studentId title billingMonth dueDate amount paidAmount")
      .sort({ dueDate: 1 })
      .lean();
    const by = new Map<string, { due: number; months: { label: string; feeId: string; due: number }[]; oldest: Date; latestFee: string }>();
    for (const f of fees) {
      const bal = round(f.amount - (f.paidAmount || 0));
      if (bal <= 0) continue;
      const key = String(f.studentId);
      const cur = by.get(key) || { due: 0, months: [] as { label: string; feeId: string; due: number }[], oldest: f.dueDate, latestFee: String(f._id) };
      cur.due = round(cur.due + bal);
      cur.months.push({ label: f.billingMonth ? monthLabel(f.billingMonth) : f.title, feeId: String(f._id), due: bal });
      if (f.dueDate < cur.oldest) cur.oldest = f.dueDate;
      cur.latestFee = String(f._id);
      by.set(key, cur);
    }
    const students = await Student.find({ _id: { $in: [...by.keys()] }, status: "active" })
      .select("firstName lastName admissionNo rollNumber parentName parentPhone phone classId photoUpdatedAt")
      .populate("classId", "name section")
      .lean();
    const min = Math.max(1, filters.minMonths || 1);
    const rows = students
      .map((st) => {
        const d = by.get(String(st._id))!;
        const late = Math.floor((now.getTime() - new Date(d.oldest).getTime()) / 86400000);
        return {
          studentId: String(st._id),
          name: `${st.firstName} ${st.lastName}`,
          admissionNo: st.admissionNo,
          rollNo: st.rollNumber || "",
          classLabel: classLabel(st.classId as never),
          parentName: st.parentName || "",
          phone: st.parentPhone || st.phone || "",
          photoUpdatedAt: st.photoUpdatedAt || null,
          months: d.months,
          monthCount: d.months.length,
          due: d.due,
          oldestDue: d.oldest,
          daysLate: Math.max(0, late),
          latestFeeId: d.latestFee,
        };
      })
      .filter((r) => r.monthCount >= min)
      .sort((a, b) => b.monthCount - a.monthCount || b.due - a.due);
    return {
      currency: (await Settings.findOne().select("currency").lean())?.currency || "PKR",
      rows,
      total: round(rows.reduce((t, r) => t + r.due, 0)),
      count: rows.length,
      threePlus: rows.filter((r) => r.monthCount >= 3).length,
      noPhone: rows.filter((r) => !r.phone).length,
    };
  },

  /**
   * Fee collection report (daily cash closing): every payment received between two dates,
   * with totals by method, by day, by fee head and by class.
   */
  async collections(filters: { from: string; to: string; method?: string; classId?: string; branch?: string }) {
    await dbConnect();
    const from = new Date(`${filters.from}T00:00:00.000Z`);
    const to = new Date(`${filters.to}T23:59:59.999Z`);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
      throw new ServiceError("VALIDATION", "Choose a valid date range", 400);
    }
    // Older vouchers were paid before counter receipts existed: they only carry paidAmount + paymentDate.
    const query: Record<string, unknown> = {
      $or: [
        { "payments.date": { $gte: from, $lte: to } },
        { "payments.0": { $exists: false }, paidAmount: { $gt: 0 }, paymentDate: { $gte: from, $lte: to } },
      ],
    };
    if (filters.branch) query.branchCode = filters.branch.toUpperCase();
    if (filters.classId && Types.ObjectId.isValid(filters.classId)) {
      const ids = await Student.find({ classId: filters.classId }).select("_id").lean();
      query.studentId = { $in: ids.map((x) => x._id) };
    }
    const fees = (await Fee.find(query).populate(studentFields).lean()) as unknown as FeeLean[];

    const rows: {
      date: Date; receiptNo: string; feeId: string; student: string; admissionNo: string; classLabel: string;
      title: string; method: string; amount: number; receivedBy: string; ledgerSourceId: string;
    }[] = [];
    const byHead = new Map<string, number>();
    for (const f of fees) {
      const lines = (f.lines?.length ? f.lines : [{ head: f.title, amount: f.amount }]).filter((l) => l.amount > 0);
      const weight = lines.reduce((t, l) => t + l.amount, 0);
      const payments = f.payments?.length
        ? f.payments
        : f.paidAmount && f.paymentDate
          ? [{ amount: f.paidAmount, date: f.paymentDate, method: f.method || "cash", receiptNo: f.receiptNo || `FEE-${String(f._id).slice(-6).toUpperCase()}` }]
          : [];
      for (const p of payments) {
        const d = new Date(p.date);
        if (d < from || d > to) continue;
        if (filters.method && p.method !== filters.method) continue;
        rows.push({
          date: d,
          receiptNo: p.receiptNo,
          feeId: String(f._id),
          ledgerSourceId: f.payments?.length ? `${f._id}:${p.receiptNo}` : String(f._id),
          student: f.studentId ? `${f.studentId.firstName} ${f.studentId.lastName}` : "—",
          admissionNo: f.studentId?.admissionNo || "",
          classLabel: classLabel(f.studentId?.classId),
          title: f.title,
          method: p.method,
          amount: round(p.amount),
          receivedBy: (p as { receivedBy?: string }).receivedBy || "",
        });
        // Each payment is spread over the challan's heads the same way the ledger posts it.
        for (const l of lines) {
          byHead.set(l.head, round((byHead.get(l.head) || 0) + (weight ? (p.amount * l.amount) / weight : 0)));
        }
      }
    }
    rows.sort((a, b) => a.date.getTime() - b.date.getTime() || a.receiptNo.localeCompare(b.receiptNo));
    const ledger = await LedgerEntry.find({ sourceType: "fee", sourceId: { $in: [...new Set(rows.map(row => row.ledgerSourceId))] } })
      .select("sourceId amount").lean();
    const amounts = new Map<string, number[]>();
    for (const entry of ledger) {
      const key = String(entry.sourceId);
      amounts.set(key, [...(amounts.get(key) ?? []), round(entry.amount)]);
    }
    const reconciliation = rows.flatMap(row => {
      const posted = amounts.get(row.ledgerSourceId) ?? [];
      if (posted.length === 1 && posted[0] === row.amount) return [];
      return [{
        feeId: row.feeId, receiptNo: row.receiptNo, expected: row.amount,
        posted: posted.length ? round(posted.reduce((total, value) => total + value, 0)) : null,
        issue: !posted.length ? "Missing ledger entry" : posted.length > 1 ? "Duplicate ledger entries" : "Amount mismatch",
      }];
    });
    const sumBy = (key: (r: (typeof rows)[number]) => string) => {
      const m = new Map<string, { count: number; amount: number }>();
      for (const r of rows) {
        const k = key(r);
        const cur = m.get(k) || { count: 0, amount: 0 };
        m.set(k, { count: cur.count + 1, amount: round(cur.amount + r.amount) });
      }
      return [...m.entries()].map(([label, v]) => ({ label, ...v }));
    };
    return {
      school: await schoolHeader(filters.branch),
      from: filters.from,
      to: filters.to,
      rows: rows.map(({ ledgerSourceId: _ledgerSourceId, ...row }) => row),
      reconciliation,
      total: round(rows.reduce((t, r) => t + r.amount, 0)),
      byMethod: sumBy((r) => r.method).sort((a, b) => b.amount - a.amount),
      byDay: sumBy((r) => r.date.toISOString().slice(0, 10)).sort((a, b) => a.label.localeCompare(b.label)),
      byClass: sumBy((r) => r.classLabel || "—").sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
      byHead: wholeRupees([...byHead.entries()].map(([label, amount]) => ({ label, amount })), round(rows.reduce((t, r) => t + r.amount, 0))),
    };
  },

  /** Retry the idempotent accounting projection without collecting money again. */
  async syncLedger(feeId: string) {
    await dbConnect();
    if (!Types.ObjectId.isValid(feeId)) {
      throw new ServiceError("VALIDATION", "Invalid fee voucher ID", 400);
    }
    const fee = await Fee.findById(feeId);
    if (!fee) throw new ServiceError("NOT_FOUND", "Fee voucher not found", 404);
    await syncFeeLedger(fee);
    return { feeId: String(fee._id), synchronized: true };
  },

  /** Challans to print in bulk, with each student's earlier unpaid balance as arrears. */
  async challans(filters: { month?: string; classId?: string; status?: string; ids?: string[]; batch?: string }) {
    await dbConnect();
    const query: Record<string, unknown> = {};
    if (filters.ids?.length) query._id = { $in: filters.ids };
    if (filters.batch) query.issueBatch = filters.batch;
    if (filters.month) query.billingMonth = filters.month;
    if (filters.status === "unpaid") query.status = { $in: ["pending", "partial", "overdue"] };
    if (filters.classId) {
      const students = await Student.find({ classId: filters.classId }).select("_id").lean();
      query.studentId = { $in: students.map((s) => s._id) };
    }
    if (!filters.ids?.length && !filters.month && !filters.classId && !filters.batch) {
      throw new ServiceError("VALIDATION", "Pick a month or class to print", 400);
    }
    const header = await schoolHeader();
    const heads = await letterheads();
    const fees = (await Fee.find(query).populate(studentFields).sort({ dueDate: 1 }).lean()) as unknown as FeeLean[];
    const studentIds = [...new Set(fees.map((f) => String(f.studentId?._id)))];
    const open = (await Fee.find({
      studentId: { $in: studentIds },
      status: { $in: ["pending", "partial", "overdue"] },
    })
      .select("studentId amount paidAmount dueDate")
      .lean()) as unknown as { _id: Types.ObjectId; studentId: Types.ObjectId; amount: number; paidAmount: number; dueDate: Date }[];

    const list = fees
      .filter((f) => f.studentId)
      .map((f) => {
        let arrears = round(
          open
            .filter(
              (o) =>
                String(o.studentId) === String(f.studentId!._id) &&
                String(o._id) !== String(f._id) &&
                o.dueDate < f.dueDate
            )
            .reduce((s, o) => s + (o.amount - (o.paidAmount || 0)), 0)
        );
        const balance = round(f.amount - (f.paidAmount || 0));
        // A fully paid challan (e.g. paid in advance) doesn't carry older dues — they stay on their own challans.
        if (balance <= 0) arrears = 0;
        const payable = round(balance + arrears);
        // The late fee is added to the voucher only once (Apply Late Fees); until then show what it would be.
        // Whole rupees, as collected at the counter.
        const lateAfterDue = f.lateFeeApplied ? 0 : Math.round((balance * header.lateFeePercent) / 100);
        const expiry = new Date(f.dueDate);
        expiry.setDate(expiry.getDate() + header.challanValidityDays);
        return {
          _id: String(f._id),
          challanNo: `CH-${String(f._id).slice(-6).toUpperCase()}`,
          title: f.title,
          billingMonth: f.billingMonth || null,
          dueDate: f.dueDate,
          status: f.status,
          lines: f.lines?.length ? f.lines : [{ head: f.title, amount: f.amount }],
          gross: f.originalAmount ?? f.amount,
          discountAmount: f.discountAmount || 0,
          discountLabel: f.discountType && f.discountType !== "none" ? `${f.discountType} ${f.discountPercent || 0}%` : "",
          amount: f.amount,
          paid: f.paidAmount || 0,
          balance,
          arrears,
          payable,
          lateAfterDue,
          payableAfterDue: round(payable + lateAfterDue),
          // Stamped on the challan once money is in: last payment's date, method and receipt.
          lastPayment: (() => {
            const p = f.payments?.length ? f.payments[f.payments.length - 1] : null;
            if (p) return { date: p.date, method: p.method, receiptNo: p.receiptNo };
            return f.paidAmount ? { date: f.paymentDate || null, method: f.method || "cash", receiptNo: f.receiptNo || "" } : null;
          })(),
          // For the QR code / link to this challan's online copy.
          token: challanToken(String(f._id)),
          // Fees saved without a campus belong to the main (default) campus.
          campus: heads(f.branchCode).campus,
          // Each challan carries its own campus letterhead (name, address, phone, logo).
          head: (({ name, campus, address, phone, logoUrl }) => ({ name, campus, address, phone, logoUrl }))(heads(f.branchCode)),
          issueDate: f.createdAt || null,
          expiryDate: expiry,
          student: {
            name: `${f.studentId!.firstName} ${f.studentId!.lastName}`,
            admissionNo: f.studentId!.admissionNo,
            rollNo: f.studentId!.rollNumber || "",
            fatherName: f.studentId!.parentName || "",
            phone: f.studentId!.parentPhone || "",
            classLabel: classLabel(f.studentId!.classId),
          },
        };
      })
      .sort((a, b) => a.student.classLabel.localeCompare(b.student.classLabel, undefined, { numeric: true }) || a.student.rollNo.localeCompare(b.student.rollNo, undefined, { numeric: true }) || a.student.name.localeCompare(b.student.name));
    return { school: header, challans: list };
  },

  /** One payment receipt (latest payment unless a receipt number is given). */
  async receipt(feeId: string, receiptNo?: string | null) {
    await dbConnect();
    if (!Types.ObjectId.isValid(feeId)) {
      throw new ServiceError("VALIDATION", "Invalid fee voucher ID", 400);
    }
    const fee = (await Fee.findById(feeId).populate(studentFields).lean()) as unknown as FeeLean | null;
    if (!fee || !fee.studentId) throw new ServiceError("NOT_FOUND", "Fee voucher not found", 404);
    // Vouchers paid before counter collection existed have no payment rows — show the paid total.
    const payments: IFeePayment[] = fee.payments?.length
      ? fee.payments
      : fee.paidAmount > 0
        ? [{
            amount: fee.paidAmount,
            date: fee.paymentDate || new Date(),
            method: fee.method || "cash",
            receiptNo: fee.receiptNo || `FEE-${String(fee._id).slice(-6).toUpperCase()}`,
          }]
        : [];
    if (!payments.length) throw new ServiceError("VALIDATION", "No payment has been recorded on this voucher", 400);
    const index = receiptNo ? payments.findIndex((p) => p.receiptNo === receiptNo) : payments.length - 1;
    if (index < 0) throw new ServiceError("NOT_FOUND", "Receipt not found on this voucher", 404);
    const payment = payments[index];
    const paidBefore = round(payments.slice(0, index).reduce((s, p) => s + p.amount, 0));
    const paidAfter = round(paidBefore + payment.amount);
    return {
      school: await schoolHeader(fee.branchCode),
      receipt: {
        receiptNo: payment.receiptNo,
        date: payment.date,
        method: payment.method,
        receivedBy: payment.receivedBy || "",
        note: payment.note || "",
        amount: payment.amount,
      },
      fee: {
        _id: String(fee._id),
        title: fee.title,
        billingMonth: fee.billingMonth || null,
        dueDate: fee.dueDate,
        lines: fee.lines?.length ? fee.lines : [{ head: fee.title, amount: fee.amount }],
        discountAmount: fee.discountAmount || 0,
        amount: fee.amount,
        paidBefore,
        paidAfter,
        balance: round(fee.amount - paidAfter),
      },
      student: {
        name: `${fee.studentId.firstName} ${fee.studentId.lastName}`,
        admissionNo: fee.studentId.admissionNo,
        rollNo: fee.studentId.rollNumber || "",
        fatherName: fee.studentId.parentName || "",
        classLabel: classLabel(fee.studentId.classId),
      },
    };
  },
};

export { currentMonth, monthLabel };
