/**
 * Fee vouchers linked to students — paid amounts auto-post to Accounting.
 * Each voucher carries one or more fee-head lines; concessions apply on create.
 */
import { dbConnect } from "@/backend/config/database";
import { Fee } from "@/backend/models/Fee";
import { Student } from "@/backend/models/Student";
import { Attendance } from "@/backend/models/Attendance";
import { parseOptionalDate } from "@/backend/lib/http";
import { ServiceError } from "@/backend/types";
import type { BulkFeeInput, FeeInput, InstallmentFeeInput } from "@/backend/validators/fee.validator";
import { accountingService } from "@/backend/services/accounting.service";
import { DISCOUNT_DEFAULTS } from "@/backend/services/student.service";
import { Settings } from "@/backend/models/Settings";
import { platformService } from "@/backend/services/platform.service";
import { taxService } from "@/backend/services/tax.service";
import type { SessionUser } from "@/backend/types";

const studentPopulate = {
  path: "studentId",
  select:
    "firstName lastName admissionNo classId branchCode discountType discountPercent photoUpdatedAt",
  populate: { path: "classId", select: "name section branchCode" },
} as const;

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function cleanLines(lines: { head: string; amount: number; taxCode?: string; taxAccount?: string }[]) {
  const cleaned = lines
    .map((line) => ({
      head: line.head.trim(),
      amount: roundMoney(Number(line.amount) || 0),
      taxCode: line.taxCode,
      taxAccount: line.taxAccount,
    }))
    .filter((line) => line.head);
  if (!cleaned.length) {
    throw new ServiceError("VALIDATION", "Add at least one fee head", 400);
  }
  if (cleaned.every((line) => line.amount <= 0)) {
    throw new ServiceError("VALIDATION", "Enter an amount on at least one fee head", 400);
  }
  return cleaned;
}

function titleFromLines(lines: { head: string; amount: number; taxCode?: string }[], fallback?: string) {
  const named = lines.filter((l) => l.amount > 0 && !l.taxCode).map((l) => l.head);
  if (fallback?.trim()) return fallback.trim();
  if (named.length <= 2) return named.join(" + ");
  return `${named[0]} + ${named.length - 1} more`;
}

function concessionFor(student: {
  discountType?: string | null;
  discountPercent?: number | null;
}) {
  const type = student.discountType || "none";
  if (type === "none") return { type, percent: 0 };
  const percent =
    student.discountPercent != null && student.discountPercent > 0
      ? student.discountPercent
      : DISCOUNT_DEFAULTS[type] ?? 0;
  return { type, percent };
}

function applyConcession(
  gross: number,
  student: { discountType?: string | null; discountPercent?: number | null }
) {
  const { type, percent } = concessionFor(student);
  const discountAmount = roundMoney((gross * percent) / 100);
  const amount = roundMoney(Math.max(0, gross - discountAmount));
  return {
    originalAmount: gross,
    amount,
    discountPercent: percent,
    discountAmount,
    discountType: type,
  };
}

function toPayload(
  data: FeeInput & {
    title: string;
    lines: { head: string; amount: number }[];
    amount: number;
    originalAmount?: number;
    discountPercent?: number;
    discountAmount?: number;
    discountType?: string;
  }
) {
  return {
    studentId: data.studentId,
    title: data.title,
    lines: data.lines,
    amount: data.amount,
    originalAmount: data.originalAmount,
    discountPercent: data.discountPercent,
    discountAmount: data.discountAmount,
    discountType: data.discountType,
    status: data.status,
    paidAmount: data.paidAmount,
    method: data.method,
    notes: data.notes,
    branchCode: data.branchCode ? data.branchCode.toUpperCase() : undefined,
    dueDate: new Date(data.dueDate),
    paymentDate: parseOptionalDate(data.paymentDate ?? undefined),
  };
}

/** Id shared by challans raised in one go (print all / send all of exactly those). */
export function newBatch() {
  return `B${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
}

export async function syncFeeLedger(fee: {
  _id: { toString(): string };
  title: string;
  paidAmount: number;
  status: string;
  paymentDate?: Date | null;
  method?: string;
  branchCode?: string;
  studentId: unknown;
  payments?: { amount: number; date: Date; method: string; receiptNo: string }[];
  lines?: { head: string; amount: number; taxAccount?: string }[];
}) {
  const paid = fee.paidAmount || 0;
  const id = String(fee._id);
  // The legacy accounting ledger supports cash/bank/online only.
  // Card settlements are deposited through the bank, so map them to bank.
  const ledgerMethod = (m?: string) => (m === "card" ? "bank" : (m as "cash" | "bank" | "online" | undefined));
  if (paid <= 0 || fee.status === "pending") {
    await accountingService.removeBySourcePrefix("fee", id);
    return;
  }
  // Counter collections: one receipt voucher per payment, on its own date and cash/bank account,
  // so the cash book, bank book and cash flow show each payment where and when it was received.
  // Each fee head credits its own income account; a payment is spread over the heads
  // in proportion to their amounts on the voucher.
  const splits = [];
  for (const l of fee.lines || []) {
    // A tax line (advance tax on fee) is owed to the government: it goes to its payable, not income.
    if (l.amount > 0) splits.push({ accountCode: l.taxAccount || (await accountingService.feeHeadAccount(l.head)), amount: l.amount });
  }
  if (fee.payments?.length) {
    await accountingService.removeBySource("fee", id);
    for (const p of fee.payments) {
      await accountingService.upsertLinked({
        type: "income",
        category: "Student Fees",
        title: fee.title,
        amount: p.amount,
        date: p.date,
        method: ledgerMethod(p.method),
        reference: p.receiptNo,
        notes: "Fee collected at counter",
        branchCode: fee.branchCode,
        sourceType: "fee",
        sourceId: `${id}:${p.receiptNo}`,
        splits,
      });
    }
    return;
  }
  await accountingService.upsertLinked({
    type: "income",
    category: "Student Fees",
    title: fee.title,
    amount: paid,
    date: fee.paymentDate || new Date(),
    method: ledgerMethod(fee.method),
    reference: `FEE-${String(fee._id).slice(-6).toUpperCase()}`,
    notes: "Auto-posted from fee voucher",
    branchCode: fee.branchCode,
    sourceType: "fee",
    sourceId: String(fee._id),
    splits,
  });
}

/** Register new fee heads in the COA when the challan is issued, even if unpaid. */
async function ensureFeeLineAccounts(lines: { head: string; taxAccount?: string; taxCode?: string }[]) {
  const heads = [...new Set(lines.filter((line) => !line.taxAccount && !line.taxCode).map((line) => line.head.trim()).filter(Boolean))];
  if (heads.length) await accountingService.ensureFeeHeadAccounts(heads);
}

export const feeService = {
  async list(filters: {
    studentId?: string | null;
    /** Several students at once (a parent's children). */
    studentIds?: string[];
    status?: string | null;
    branchCode?: string | null;
  }) {
    await dbConnect();
    const query: Record<string, unknown> = {};
    if (filters.studentId) query.studentId = filters.studentId;
    else if (filters.studentIds) query.studentId = { $in: filters.studentIds };
    if (filters.status) query.status = filters.status;
    if (filters.branchCode) query.branchCode = filters.branchCode.toUpperCase();

    return Fee.find(query).populate(studentPopulate).sort({ dueDate: -1 }).lean();
  },

  async create(data: FeeInput, options?: { preserveTaxSnapshot?: boolean }) {
    await dbConnect();
    const student = await Student.findById(data.studentId)
      .select("discountType discountPercent branchCode")
      .lean();
    if (!student) throw new ServiceError("NOT_FOUND", "Student not found", 404);

    const lines = options?.preserveTaxSnapshot ? cleanLines(data.lines) : await taxService.withFeeTaxes(cleanLines(data.lines));
    await ensureFeeLineAccounts(lines);
    const gross = roundMoney(lines.reduce((sum, line) => sum + line.amount, 0));
    const priced = applyConcession(gross, student);
    if (data.paidAmount > priced.amount) {
      throw new ServiceError("VALIDATION", "Paid amount cannot exceed the net fee after concession", 400);
    }
    if (data.status === "paid" && data.paidAmount < priced.amount) {
      throw new ServiceError("VALIDATION", "A fee can be marked paid only when the full net amount has been received", 400);
    }
    if (data.status === "partial" && (data.paidAmount <= 0 || data.paidAmount >= priced.amount)) {
      throw new ServiceError("VALIDATION", "A partial payment must be greater than zero and less than the net fee", 400);
    }
    const title = titleFromLines(lines, data.title);
    const note =
      priced.discountAmount > 0
        ? `${data.notes ? `${data.notes} · ` : ""}${priced.discountType} ${priced.discountPercent}% off`
        : data.notes;

    const item = await Fee.create({
      sourceAdmissionId: data.sourceAdmissionId,
      ...toPayload({
        ...data,
        title,
        lines,
        ...priced,
        notes: note,
        branchCode: data.branchCode || student.branchCode,
      }),
      issueBatch: newBatch(),
    });
    await syncFeeLedger(item);
    return Fee.findById(item._id).populate(studentPopulate).lean();
  },

  /** One absence-penalty voucher per absent student on a date; already-billed ones are skipped. */
  async billAbsencePenalty(date: string, classIds: string[], amount: number, dueDate: string) {
    await dbConnect();
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) throw new ServiceError("VALIDATION", "Date must be YYYY-MM-DD", 400);
    if (!Array.isArray(classIds) || !classIds.length) throw new ServiceError("VALIDATION", "Choose at least one class", 400);
    if (!(amount > 0)) throw new ServiceError("VALIDATION", "Penalty amount must be greater than zero", 400);
    const m = /^\\d{4}-\\d{2}-\\d{2}$/.exec(date)!;
    const day = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    const next = new Date(day.getTime() + 86400000);
    const sheets = await Attendance.find({ date: { $gte: day, $lt: next }, classId: { $in: classIds } }).lean();
    const absentIds = [...new Set(sheets.flatMap((sh) => (sh.records || []).filter((r: { status: string }) => r.status === "absent").map((r: { studentId: unknown }) => String(r.studentId))))];
    const title = `Absence penalty ${date}`;
    let created = 0;
    let skipped = 0;
    for (const studentId of absentIds) {
      if (await Fee.findOne({ studentId, title }).lean()) { skipped += 1; continue; }
      await this.create({ studentId, title, lines: [{ head: "Absence penalty", amount }], dueDate, status: "pending", paidAmount: 0 });
      created += 1;
    }
    return { date, created, skipped };
  },

  /** Bill any one-off charge (exam, sports, trip, hostel, custom) to a list of students. */
  async billCharge(head: string, amount: number, studentIds: string[], dueDate: string, title?: string) {
    await dbConnect();
    const cleanHead = String(head || "").trim();
    if (!cleanHead) throw new ServiceError("VALIDATION", "Choose the fee head", 400);
    if (!(amount > 0)) throw new ServiceError("VALIDATION", "Amount must be greater than zero", 400);
    if (!Array.isArray(studentIds) || !studentIds.length) throw new ServiceError("VALIDATION", "Choose at least one student", 400);
    const voucherTitle = title?.trim() || cleanHead;
    let created = 0;
    let skipped = 0;
    for (const studentId of studentIds) {
      if (await Fee.findOne({ studentId, title: voucherTitle }).lean()) { skipped += 1; continue; }
      await this.create({ studentId, title: voucherTitle, lines: [{ head: cleanHead, amount }], dueDate, status: "pending", paidAmount: 0 });
      created += 1;
    }
    return { head: cleanHead, title: voucherTitle, created, skipped };
  },

  async update(id: string, data: FeeInput) {
    await dbConnect();
    const existing = await Fee.findById(id).lean();
    if (!existing) throw new ServiceError("NOT_FOUND", "Fee not found", 404);
    const lines = existing.sourceAdmissionId ? cleanLines(existing.lines || []) : await taxService.withFeeTaxes(cleanLines(data.lines));
    const gross = roundMoney(lines.reduce((sum, line) => sum + line.amount, 0));

    if (existing.sourceAdmissionId) {
      const sameStudent = String(existing.studentId) === data.studentId;
      const sameDueDate = new Date(existing.dueDate).getTime() === new Date(data.dueDate).getTime();
      const sameLines = JSON.stringify((existing.lines || []).map((line: { head: string; amount: number }) => ({ head: line.head, amount: roundMoney(line.amount) }))) ===
        JSON.stringify(cleanLines(data.lines).map((line) => ({ head: line.head, amount: roundMoney(line.amount) })));
      if (!sameStudent || !sameDueDate || !sameLines) throw new ServiceError("CONFLICT", "This admission voucher is a snapshot of the application. Use an approved fee adjustment for changes.", 409);
    }

    // Once money has been collected, protect the billed obligation from silent edits.
    // Payment status, amount received, method, date and notes can still be updated.
    if ((existing.paidAmount || 0) > 0) {
      const oldLines = (existing.lines || []).map((line: { head: string; amount: number }) => ({ head: line.head, amount: roundMoney(line.amount) }));
      const sameLines = JSON.stringify(oldLines) === JSON.stringify(lines.map((line) => ({ head: line.head, amount: roundMoney(line.amount) })));
      const sameStudent = String(existing.studentId) === data.studentId;
      const sameDueDate = new Date(existing.dueDate).getTime() === new Date(data.dueDate).getTime();
      if (!sameLines || !sameStudent || !sameDueDate) {
        throw new ServiceError("CONFLICT", "This fee has recorded payments. Its student, fee heads, and due date cannot be edited; use an approved adjustment or refund workflow.", 409);
      }
    }

    /** Keep original concession ratio when editing heads, if one was applied. */
    let amount = gross;
    let originalAmount = gross;
    let discountAmount = 0;
    const discountPercent = existing.discountPercent || 0;
    const discountType = existing.discountType;
    if ((existing.discountPercent || 0) > 0) {
      discountAmount = roundMoney((gross * (existing.discountPercent || 0)) / 100);
      amount = roundMoney(Math.max(0, gross - discountAmount));
      originalAmount = gross;
    }
    // Counter collections keep a payment-by-payment record; change those only through Collect.
    if (existing.payments?.length && Number(data.paidAmount) !== existing.paidAmount) {
      throw new ServiceError(
        "VALIDATION",
        "Payments on this voucher were collected at the counter — use Collect to record more",
        400
      );
    }
    if (data.paidAmount > amount) {
      throw new ServiceError("VALIDATION", "Paid amount cannot exceed the net fee after concession", 400);
    }
    if (data.status === "paid" && data.paidAmount < amount) {
      throw new ServiceError("VALIDATION", "A fee can be marked paid only when the full net amount has been received", 400);
    }
    if (data.status === "partial" && (data.paidAmount <= 0 || data.paidAmount >= amount)) {
      throw new ServiceError("VALIDATION", "A partial payment must be greater than zero and less than the net fee", 400);
    }

    await ensureFeeLineAccounts(lines);
    const item = await Fee.findByIdAndUpdate(
      id,
      {
        ...toPayload({
          ...data,
          title: titleFromLines(lines, data.title),
          lines,
          amount,
          originalAmount,
          discountAmount,
          discountPercent,
          discountType,
        }),
        paymentDate: data.paymentDate ? new Date(data.paymentDate) : null,
      },
      { new: true }
    ).populate(studentPopulate);
    if (!item) throw new ServiceError("NOT_FOUND", "Fee not found", 404);
    await syncFeeLedger(item);
    return item;
  },

  async remove(id: string) {
    await dbConnect();
    const item = await Fee.findById(id);
    if (!item) throw new ServiceError("NOT_FOUND", "Fee not found", 404);
    if (item.sourceAdmissionId) throw new ServiceError("CONFLICT", "This voucher belongs to an admission application and cannot be deleted separately.", 409);
    if ((item.paidAmount || 0) > 0) {
      throw new ServiceError("CONFLICT", "This fee has recorded payments and cannot be deleted. Use an approved refund or adjustment workflow.", 409);
    }
    await Fee.findByIdAndDelete(id);
    await accountingService.removeBySource("fee", id);
    return { ok: true };
  },

  /**
   * Raises a multi-head challan for every active student of a class.
   * Re-running the same summary title in the same month is skipped.
   */
  async generateBulk(data: BulkFeeInput & { studentId?: string; issueBatch?: string }) {
    await dbConnect();
    const issueBatch = data.issueBatch || newBatch();
    const lines = await taxService.withFeeTaxes(cleanLines(data.lines));
    await ensureFeeLineAccounts(lines);
    const gross = roundMoney(lines.reduce((sum, line) => sum + line.amount, 0));
    const title = titleFromLines(lines, data.title);

    const studentQuery: Record<string, unknown> = { status: "active" };
    if (data.classId) studentQuery.classId = data.classId;
    // One student only (advance fee for coming months).
    if (data.studentId) studentQuery._id = data.studentId;
    if (data.branchCode) studentQuery.branchCode = data.branchCode.toUpperCase();

    const students = await Student.find(studentQuery)
      .select("_id branchCode discountType discountPercent")
      .lean();
    if (!students.length) {
      throw new ServiceError("VALIDATION", "No active students match this selection", 400);
    }

    const dueDate = new Date(data.dueDate);
    const monthStart = new Date(dueDate.getFullYear(), dueDate.getMonth(), 1);
    const monthEnd = new Date(dueDate.getFullYear(), dueDate.getMonth() + 1, 0, 23, 59, 59, 999);
    const already = await Fee.find({
      studentId: { $in: students.map((s) => s._id) },
      ...(data.billingMonth
        ? { billingMonth: data.billingMonth }
        : { title, dueDate: { $gte: monthStart, $lte: monthEnd } }),
    })
      .select("studentId")
      .lean();
    const billed = new Set(already.map((fee) => String(fee.studentId)));

    const pending = students.filter((student) => !billed.has(String(student._id)));
    let billedAmount = 0;
    let discountTotal = 0;
    if (pending.length) {
      const docs = pending.map((student) => {
        const priced = applyConcession(gross, student);
        billedAmount += priced.amount;
        discountTotal += priced.discountAmount;
        return {
          studentId: student._id,
          title,
          lines,
          ...priced,
          dueDate,
          status: "pending" as const,
          paidAmount: 0,
          ...(data.billingMonth ? { billingMonth: data.billingMonth } : {}),
          notes:
            priced.discountAmount > 0
              ? `${priced.discountType} ${priced.discountPercent}% concession`
              : undefined,
          branchCode:
            (data.branchCode || student.branchCode || "").toUpperCase() || undefined,
          issueBatch,
        };
      });
      await Fee.insertMany(docs);
    }

    return {
      issueBatch,
      created: pending.length,
      skipped: students.length - pending.length,
      students: students.length,
      billedAmount: roundMoney(billedAmount),
      discountTotal: roundMoney(discountTotal),
    };
  },

  /** Split one bill into N monthly installment vouchers. */
  async createInstallments(data: InstallmentFeeInput) {
    await dbConnect();
    const student = await Student.findById(data.studentId)
      .select("discountType discountPercent branchCode firstName lastName admissionNo")
      .lean();
    if (!student) throw new ServiceError("NOT_FOUND", "Student not found", 404);

    const lines = await taxService.withFeeTaxes(cleanLines(data.lines));
    await ensureFeeLineAccounts(lines);
    const gross = roundMoney(lines.reduce((sum, line) => sum + line.amount, 0));
    const priced = applyConcession(gross, student);
    const n = data.installments;
    const base = roundMoney(priced.amount / n);
    const parts: number[] = Array.from({ length: n }, () => base);
    parts[n - 1] = roundMoney(priced.amount - base * (n - 1));

    const group = `INST-${Date.now().toString(36).toUpperCase()}`;
    const baseTitle = titleFromLines(lines, data.title);
    const firstDue = new Date(data.firstDueDate);
    const created = [];

    for (let i = 0; i < n; i++) {
      const due = new Date(firstDue);
      due.setMonth(due.getMonth() + i);
      const share = parts[i] / (priced.amount || 1);
      const partLines = lines.map((line) => ({
        ...line,
        amount: roundMoney(line.amount * share),
      }));
      const doc = await Fee.create({
        studentId: data.studentId,
        title: `${baseTitle} · ${i + 1}/${n}`,
        lines: partLines,
        originalAmount: roundMoney(gross * share),
        amount: parts[i],
        discountPercent: priced.discountPercent,
        discountAmount: roundMoney((priced.discountAmount || 0) * share),
        discountType: priced.discountType,
        dueDate: due,
        status: "pending",
        paidAmount: 0,
        branchCode: data.branchCode || student.branchCode,
        installmentGroup: group,
        installmentNo: i + 1,
        installmentTotal: n,
        notes: `Installment ${i + 1} of ${n}`,
      });
      created.push(doc);
    }

    return {
      group,
      created: created.length,
      total: priced.amount,
      fees: await Fee.find({ installmentGroup: group }).populate(studentPopulate).lean(),
    };
  },

  /**
   * Adds late fees to overdue vouchers. Safe to run any number of times a day: each voucher
   * gets exactly the charges it is owed (one, or one per further 30 days when Settings says
   * "monthly"), never more than the cap, and never after an admin waived it.
   */
  async applyLateFees() {
    await dbConnect();
    const settings = await Settings.findOne().lean();
    const grace = settings?.lateFeeGraceDays ?? 7;
    const percent = settings?.lateFeePercent ?? 5;
    const repeat = settings?.lateFeeRepeat === "monthly" ? "monthly" : "once";
    const maxPercent = settings?.lateFeeMaxPercent ?? 0;
    const DAY = 86_400_000;
    const now = Date.now();

    const candidates = await Fee.find({
      status: { $in: ["pending", "partial", "overdue"] },
      dueDate: { $lt: new Date(now - grace * DAY) },
      lateFeeWaived: { $ne: true },
    });

    let updated = 0;
    let charged = 0;
    for (const fee of candidates) {
      const owed = repeat === "monthly"
        ? Math.floor((now - (fee.dueDate.getTime() + grace * DAY)) / (30 * DAY)) + 1
        : 1;
      // Vouchers charged before the counter existed count as one charge.
      const done = fee.lateFeeCount || (fee.lateFeeApplied ? 1 : 0);
      if (owed <= done) continue;

      const principal = Math.max(0, fee.amount - (fee.lateFeeAmount || 0));
      const outstanding = Math.max(0, principal - (fee.paidAmount || 0));
      let add = 0;
      for (let i = done; i < owed; i += 1) add += roundMoney((outstanding * percent) / 100);
      if (maxPercent > 0) {
        const room = Math.max(0, roundMoney((principal * maxPercent) / 100) - (fee.lateFeeAmount || 0));
        add = Math.min(add, room);
      }
      add = roundMoney(add);

      fee.lateFeeCount = owed;
      fee.lateFeeApplied = true;
      if (add > 0) {
        fee.lateFeeAmount = roundMoney((fee.lateFeeAmount || 0) + add);
        fee.amount = roundMoney(fee.amount + add);
        const lines = [...(fee.lines || [])];
        const existing = lines.findIndex((l) => l.head === "Late Fee");
        if (existing >= 0) lines[existing] = { ...lines[existing], amount: fee.lateFeeAmount };
        else lines.push({ head: "Late Fee", amount: fee.lateFeeAmount });
        fee.lines = lines;
        fee.notes = `${fee.notes ? `${fee.notes} · ` : ""}Late fee ${percent}% applied (${new Date().toISOString().slice(0, 10)})`;
        charged = roundMoney(charged + add);
      }
      fee.status = "overdue";
      await fee.save();
      updated += 1;
    }
    return { updated, charged, percent, graceDays: grace, repeat, maxPercent };
  },

  /** Runs from the server clock (see instrumentation.ts) when Settings → automatic late fees is on. */
  async applyLateFeesIfEnabled() {
    await dbConnect();
    const settings = await Settings.findOne().select("autoLateFees").lean();
    if (!settings?.autoLateFees) return null;
    return this.applyLateFees();
  },

  /** An administrator forgives the late fee on one voucher; it is removed and never charged again. */
  async waiveLateFee(feeId: string, actor?: { name?: string }) {
    await dbConnect();
    const fee = await Fee.findById(feeId);
    if (!fee) throw new ServiceError("NOT_FOUND", "Fee voucher not found", 404);
    const late = fee.lateFeeAmount || 0;
    if (late <= 0) throw new ServiceError("VALIDATION", "This voucher has no late fee to waive", 400);
    fee.amount = roundMoney(Math.max(0, fee.amount - late));
    fee.lateFeeAmount = 0;
    fee.lateFeeWaived = true;
    fee.lines = (fee.lines || []).filter((l: { head: string }) => l.head !== "Late Fee");
    fee.notes = `${fee.notes ? `${fee.notes} · ` : ""}Late fee ${late} waived${actor?.name ? ` by ${actor.name}` : ""}`;
    if (fee.paidAmount >= fee.amount) fee.status = "paid";
    else if (fee.status === "overdue" && fee.dueDate.getTime() >= Date.now()) fee.status = fee.paidAmount ? "partial" : "pending";
    await fee.save();
    return { ok: true, waived: late };
  },

  /** Start FEE_WAIVER approval for a student concession change. */
  async requestWaiver(
    input: {
      studentId: string;
      percent: number;
      discountType?: string;
      note?: string;
    },
    session: SessionUser
  ) {
    await dbConnect();
    const student = await Student.findById(input.studentId)
      .select("firstName lastName admissionNo")
      .lean();
    if (!student) throw new ServiceError("NOT_FOUND", "Student not found", 404);
    await platformService.seedDefaults();
    return platformService.startWorkflow(
      {
        workflowCode: "FEE_WAIVER",
        subjectType: "student",
        subjectId: input.studentId,
        title: `Fee waiver · ${student.admissionNo} · ${input.percent}%`,
        payload: {
          percent: input.percent,
          discountType: input.discountType || "need_based",
        },
        note: input.note,
      },
      session
    );
  },
};
