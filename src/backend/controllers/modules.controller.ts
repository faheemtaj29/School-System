import { recordAudit } from "@/backend/lib/audit";
import { z } from "zod";
import { isValidObjectId } from "mongoose";
import {
  firstZodError,
  fromServiceError,
  jsonError,
  jsonOk,
  requireAuth,
} from "@/backend/lib/http";
import { settingsService } from "@/backend/services/settings.service";
import { sessionService } from "@/backend/services/session.service";
import { accountingService } from "@/backend/services/accounting.service";
import { inventoryService } from "@/backend/services/inventory.service";
import { hrService } from "@/backend/services/hr.service";
import { noticeService } from "@/backend/services/notice.service";
import { reportsService } from "@/backend/services/reports.service";
import { academicService, elearningService } from "@/backend/services/elearning.service";
import { siteService } from "@/backend/services/site.service";
import { canSeeStudent, resolveChildren, resolveStaff, resolveTeacher } from "@/backend/lib/portal";
import { ServiceError, type SessionUser } from "@/backend/types";
import {
  settingsSchema,
  ledgerSchema,
  inventorySchema,
  stockVoucherSchema,
  leaveSchema,
  payslipSchema,
  noticeSchema,
  courseSchema,
  lectureSchema,
  materialSchema,
  enrollmentSchema,
  diplomaSchema,
  quizSchema,
  quizAttemptSchema,
  externalLearnerSchema,
  programSchema,
  programAwardSchema,
  courseProgressActionSchema,
  siteContentSchema,
  admissionSchema,
  admissionStatusSchema,
  optionListSchema,
  accountSchema,
  voucherSchema,
  voucherActionSchema,
  academicSessionSchema,
  sessionActionSchema,
} from "@/backend/validators/modules.validator";

type Ctx = { params: Promise<{ id: string }> };

/** Limit a teacher to their actual timetable assignment; admins retain school-wide access. */
async function academicScope(session: SessionUser) {
  if (session.role !== "teacher") return null;
  const teacher = await resolveTeacher(session);
  if (!teacher) throw new ServiceError("FORBIDDEN", "Your account is not linked to a teacher record", 403);
  return {
    classIds: (teacher.classes || []).map((id: unknown) => String(id)),
    subjectIds: (teacher.subjects || []).map((id: unknown) => String(id)),
  };
}

function assertAcademicScope(scope: Awaited<ReturnType<typeof academicScope>>, classId?: string, subjectId?: string) {
  if (!scope) return;
  if (classId && !scope.classIds.includes(classId)) throw new ServiceError("FORBIDDEN", "This class is not assigned to you", 403);
  if (subjectId && !scope.subjectIds.includes(subjectId)) throw new ServiceError("FORBIDDEN", "This subject is not assigned to you", 403);
}

export const settingsController = {
  async get() {
    const { session, error } = await requireAuth(undefined, "workspace.read");
    if (error) return error;
    try {
      const settings = await settingsService.get();
      if (session?.role === "admin" && !session.accessRoleKey) return jsonOk({ settings });
      const visible = { ...settings };
      delete visible.messaging;
      delete visible.branchLogos;
      return jsonOk({ settings: visible });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async update(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const parsed = settingsSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ settings: await settingsService.update(parsed.data) });
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async addOption(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const parsed = optionListSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const value = await settingsService.addOption(parsed.data.key, parsed.data.value);
      return jsonOk({ value }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },
};

export const sessionController = {
  async list() {
    const { error } = await requireAuth(undefined, "workspace.read");
    if (error) return error;
    try {
      return jsonOk({
        sessions: await sessionService.list(),
        active: await sessionService.active(),
      });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async create(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const parsed = academicSessionSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(await sessionService.create(parsed.data), 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async update(req: Request, ctx: Ctx) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const parsed = sessionActionSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(await sessionService.applyAction(id, parsed.data));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async remove(_: Request, ctx: Ctx) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      return jsonOk(await sessionService.remove(id));
    } catch (e) {
      return fromServiceError(e);
    }
  },
};

export const accountingController = {
  async list(req: Request) {
    const { error } = await requireAuth(["admin"], "accounting.read");
    if (error) return error;
    try {
      const url = new URL(req.url);
      const view = url.searchParams.get("view");
      const type = url.searchParams.get("type");
      const status = url.searchParams.get("status");
      const branchCode = url.searchParams.get("branch");
      const range = {
        branchCode,
        from: url.searchParams.get("from"),
        to: url.searchParams.get("to"),
      };
      if (view === "accounts") {
        return jsonOk({ accounts: await accountingService.accounts() });
      }
      if (view === "vouchers") {
        return jsonOk({
          vouchers: await accountingService.vouchers({ type, status, branchCode }),
        });
      }
      if (view === "voucher") {
        return jsonOk(await accountingService.voucherForPrint(url.searchParams.get("id") || ""));
      }
      if (view === "next-voucher-number") {
        const voucherType = url.searchParams.get("type") || "journal";
        const date = url.searchParams.get("date") || new Date().toISOString();
        return jsonOk({
          number: await accountingService.nextVoucherNumberPreview(
            voucherType,
            branchCode || "MAIN",
            date,
            url.searchParams.get("series")
          ),
        });
      }
      if (view === "audit-log") {
        const voucherId = url.searchParams.get("voucherId");
        if (!voucherId) return jsonError("Select a voucher to view its audit history");
        return jsonOk({ events: await accountingService.auditTrail(voucherId) });
      }
      if (view === "trial-balance") {
        return jsonOk(await accountingService.trialBalance(range));
      }
      if (view === "statements") {
        return jsonOk(await accountingService.statements(range));
      }
      if (view === "profit-loss") {
        return jsonOk(await accountingService.profitAndLoss(range));
      }
      if (view === "balance-sheet") {
        return jsonOk(await accountingService.balanceSheet(range));
      }
      if (view === "cash-flow") {
        return jsonOk(await accountingService.cashFlow(range));
      }
      if (view === "day-book") {
        return jsonOk(await accountingService.dayBook(range));
      }
      if (view === "ledger-statement") {
        const accountCode = url.searchParams.get("account");
        if (!accountCode) return jsonError("Select an account");
        return jsonOk(await accountingService.ledgerStatement({ ...range, accountCode }));
      }
      if (view === "equity-statement") {
        return jsonOk(await accountingService.equityStatement(range));
      }
      if (view === "adjusted-trial-balance") {
        return jsonOk(await accountingService.adjustedTrialBalance(range));
      }
      if (view === "full-ledger") {
        return jsonOk(
          await accountingService.fullLedger({
            ...range,
            accountCode: url.searchParams.get("account"),
            head: url.searchParams.get("head"),
          })
        );
      }
      if (view === "budget") {
        return jsonOk(await accountingService.budgetVsActual(range));
      }
      if (view === "aging") {
        return jsonOk(
          await accountingService.aging({
            kind: url.searchParams.get("kind") === "receivable" ? "receivable" : "payable",
            asOf: range.to,
            branchCode,
          })
        );
      }
      if (view === "partners") {
        return jsonOk({ partners: await accountingService.partners() });
      }
      if (view === "ledger-index") {
        return jsonOk(await accountingService.ledgerIndex(range));
      }
      if (view === "general-ledger") {
        const accountCode = url.searchParams.get("account");
        if (!accountCode) return jsonError("Select an account to view its ledger");
        return jsonOk(await accountingService.generalLedger({ ...range, accountCode }));
      }
      const [entries, summary] = await Promise.all([
        accountingService.list(type, branchCode),
        accountingService.summary(branchCode),
      ]);
      return jsonOk({ entries, summary });
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async create(req: Request) {
    const { session, error } = await requireAuth(["admin"], "accounting.write");
    if (error) return error;
    try {
      const body = await req.json();
      if (body.kind === "seed") {
        return jsonOk(await accountingService.seedAccounts(), 201);
      }
      if (body.kind === "account") {
        const parsed = accountSchema.safeParse(body.account);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk({ account: await accountingService.createAccount(parsed.data) }, 201);
      }
      if (body.kind === "branch-opening") {
        const parsed = z.object({
          accountCode: z.string().trim().min(1).max(20),
          branchCode: z.string().trim().min(1).max(20),
          amount: z.number().finite().min(0).max(1e12),
          side: z.enum(["debit", "credit"]),
          moveLegacy: z.boolean().default(false),
          reason: z.string().trim().min(3).max(200),
        }).safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk({ account: await accountingService.setBranchOpening(parsed.data, session!) });
      }
      if (body.kind === "category") {
        const type = body.type;
        if (!["expense", "income", "asset", "liability", "bank", "cash"].includes(type)) {
          return jsonError("Pick what kind of category this is");
        }
        return jsonOk(
          {
            account: await accountingService.createCategory(String(body.name || ""), type, {
              bankName: body.bankName ? String(body.bankName) : undefined,
              accountNumber: body.accountNumber ? String(body.accountNumber) : undefined,
            }, body.groupCode ? String(body.groupCode) : undefined),
          },
          201
        );
      }
      if (body.kind === "voucher") {
        const parsed = voucherSchema.safeParse(body.voucher);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk(
          { voucher: await accountingService.createVoucher(parsed.data, session!) },
          201
        );
      }
      if (body.kind === "budget") {
        const parsed = z
          .object({
            branchCode: z.string().max(20).optional().nullable(),
            lines: z.array(z.object({ accountCode: z.string().min(1).max(20), monthly: z.coerce.number().finite().min(0) })).max(500),
          })
          .safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk(await accountingService.saveBudget(parsed.data.branchCode, parsed.data.lines, session!.id));
      }
      if (body.kind === "reconcile") {
        return jsonOk({
          entry: await accountingService.setReconciled(body.id, Boolean(body.reconciled)),
        });
      }
      if (body.kind === "wht") {
        return jsonOk({ entry: await accountingService.applyWht(body.id) });
      }
      const parsed = ledgerSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const entry = await accountingService.create(parsed.data, session!.id);
      return jsonOk({ entry }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async update(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin"], "accounting.write");
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const body = await req.json();
      if (body.kind === "account") {
        return jsonOk({
          account: await accountingService.setAccountActive(id, Boolean(body.isActive)),
        });
      }
      if (body.kind === "voucher_update") {
        const parsed = voucherSchema.safeParse(body.voucher);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk({
          voucher: await accountingService.updateVoucherDraft(id, parsed.data, session!),
        });
      }
      const parsed = voucherActionSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      switch (parsed.data.action) {
        case "post":
          return jsonOk({ voucher: await accountingService.postVoucher(id, session!) });
        case "void":
          return jsonOk({
            voucher: await accountingService.voidVoucher(
              id,
              parsed.data.reason || "",
              session!
            ),
          });
        case "approve":
          return jsonOk({
            voucher: await accountingService.approveVoucher(id, session!),
          });
        case "reject":
          return jsonOk({
            voucher: await accountingService.rejectVoucher(
              id,
              parsed.data.reason || "Rejected",
              session!
            ),
          });
        case "cancel":
          return jsonOk({
            voucher: await accountingService.cancelVoucher(
              id,
              parsed.data.reason || "Cancelled",
              session!
            ),
          });
        case "reverse":
          return jsonOk({
            voucher: await accountingService.reverseVoucher(
              id,
              parsed.data.reason || "Reversed",
              session!
            ),
          });
        default:
          return jsonError("Unsupported action");
      }
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async remove(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin"], "accounting.write");
    if (error) return error;
    try {
      const { id } = await ctx.params;
      if (new URL(req.url).searchParams.get("kind") === "voucher") {
        const body = await req.json().catch(() => ({}));
        return jsonOk(await accountingService.removeVoucher(id, body.reason || "", session!));
      }
      return jsonOk(await accountingService.remove(id));
    } catch (e) {
      return fromServiceError(e);
    }
  },
};

export const inventoryController = {
  async list(req: Request) {
    const { error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const params = new URL(req.url).searchParams;
      const branchCode = params.get("branch");
      if (params.get("view") === "reports") {
        return jsonOk({ vouchers: await inventoryService.reportVouchers(
          params.get("from") || "", params.get("to") || "", branchCode
        ) });
      }
      if (params.get("view") === "voucher") {
        return jsonOk(await inventoryService.voucherForPrint(params.get("id") || ""));
      }
      if (params.get("view") === "stock-ledger") {
        return jsonOk(
          await inventoryService.stockLedger(params.get("item") || "", {
            branchCode: params.get("branch"),
            from: params.get("from"),
            to: params.get("to"),
          })
        );
      }
      if (params.get("view") === "audit-log") {
        const voucherId = params.get("voucherId");
        if (!voucherId) return jsonError("Select a voucher to view its audit history");
        return jsonOk({ events: await inventoryService.auditTrail(voucherId) });
      }
      const [items, stats, vouchers] = await Promise.all([
        inventoryService.list(branchCode),
        inventoryService.stats(branchCode),
        inventoryService.vouchers({
          branchCode,
          type: params.get("type"),
          status: params.get("status"),
        }),
      ]);
      return jsonOk({ items, stats, vouchers });
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async create(req: Request) {
    const { session, error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const body = await req.json();
      if (body.kind === "voucher") {
        const parsed = stockVoucherSchema.safeParse(body.voucher);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk(
          { voucher: await inventoryService.createVoucher(parsed.data, session!) },
          201
        );
      }
      const parsed = inventorySchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ item: await inventoryService.create(parsed.data) }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async update(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const body = await req.json();
      if (body.kind === "voucher") {
        const parsed = voucherActionSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        if (parsed.data.action === "post") {
          return jsonOk({ voucher: await inventoryService.postVoucher(id, session!) });
        }
        return jsonOk({
          voucher: await inventoryService.voidVoucher(
            id,
            parsed.data.reason || "",
            session!
          ),
        });
      }
      const parsed = inventorySchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ item: await inventoryService.update(id, parsed.data) });
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async remove(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      if (new URL(req.url).searchParams.get("kind") === "voucher") {
        const body = await req.json().catch(() => ({}));
        return jsonOk(await inventoryService.removeVoucher(id, body.reason || "", session!));
      }
      return jsonOk(await inventoryService.remove(id));
    } catch (e) {
      return fromServiceError(e);
    }
  },
};

export const hrController = {
  async overview() {
    const { session, error } = await requireAuth(["admin", "teacher", "staff"]);
    if (error) return error;
    try {
      if (session!.role === "teacher" || session!.role === "staff") {
        const employeeModel = session!.role === "staff" ? "Staff" : "Teacher";
        const employee = session!.role === "staff" ? await resolveStaff(session!) : await resolveTeacher(session!);
        if (!employee) {
          return jsonOk({ leaves: [], payslips: [], payroll: null, portal: session!.role, linked: false });
        }
        const tid = String(employee._id);
        const [leaves, payslips] = await Promise.all([
          hrService.listLeavesForEmployee(tid, employeeModel),
          hrService.listPayslipsForEmployee(tid, employeeModel),
        ]);
        return jsonOk({ leaves, payslips, payroll: null, portal: session!.role, linked: true });
      }
      const [leaves, payslips, payroll] = await Promise.all([
        hrService.listLeaves(),
        hrService.listPayslips(),
        hrService.payrollSummary(),
      ]);
      return jsonOk({ leaves, payslips, payroll, portal: "admin" });
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async createLeave(req: Request) {
    const { session, error } = await requireAuth(["admin", "teacher", "staff"]);
    if (error) return error;
    try {
      const body = await req.json();
      const parsed = leaveSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const data = { ...parsed.data };
      if (session!.role === "teacher" || session!.role === "staff") {
        const employeeModel = session!.role === "staff" ? "Staff" : "Teacher";
        const employee = session!.role === "staff" ? await resolveStaff(session!) : await resolveTeacher(session!);
        if (!employee) return jsonError("Employee profile not linked", 400);
        data.teacherId = String(employee._id);
        data.employeeModel = employeeModel;
      }
      return jsonOk({ leave: await hrService.createLeave(data, session) }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async updateLeave(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      if (!isValidObjectId(id)) return jsonError("Invalid record ID.", 400);
      const body = await req.json();
      const statusResult = z.enum(["pending", "approved", "rejected"]).safeParse(body?.status);
      if (!statusResult.success) {
        return jsonError("Status must be pending, approved, or rejected.");
      }
      const leave = await hrService.updateLeaveStatus(id, statusResult.data, session!.id);
      await recordAudit({ module: "hr", action: `leave-${statusResult.data}`, entity: "leave", entityId: id, summary: `Leave request marked ${statusResult.data}`, after: { status: statusResult.data }, actor: session });
      return jsonOk({ leave });
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async removeLeave(_: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      if (!isValidObjectId(id)) return jsonError("Invalid record ID.", 400);
      const removed = await hrService.removeLeave(id);
      await recordAudit({ module: "hr", action: "leave-deleted", entity: "leave", entityId: id, summary: "Deleted leave request", actor: session });
      return jsonOk(removed);
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async createPayslip(req: Request) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const body = await req.json();
      const parsed = payslipSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const payslip = await hrService.createPayslip(parsed.data);
      await recordAudit({ module: "hr", action: "payslip-created", entity: "payslip", entityId: String((payslip as { _id?: unknown })._id), summary: "Created payslip", after: { month: (parsed.data as { month?: string }).month }, actor: session });
      return jsonOk({ payslip }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async updatePayslip(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      if (!isValidObjectId(id)) return jsonError("Invalid record ID.", 400);
      const body = await req.json();
      const parsed = payslipSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const payslip = await hrService.updatePayslip(id, parsed.data);
      await recordAudit({ module: "hr", action: "payslip-updated", entity: "payslip", entityId: id, summary: "Edited payslip (salary figures)", after: parsed.data as Record<string, unknown>, actor: session });
      return jsonOk({ payslip });
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async payrollAutomation() {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try { return jsonOk(await hrService.payrollAutomation()); }
    catch (cause) { return fromServiceError(cause); }
  },
  async savePayrollAutomation(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { enabled, day } = await req.json();
      if (typeof enabled !== "boolean" || !Number.isInteger(day) || day < 1 || day > 28) {
        return jsonError("Choose a payroll day from 1 to 28.");
      }
      return jsonOk(await hrService.savePayrollAutomation(enabled, day));
    } catch (cause) { return fromServiceError(cause); }
  },
  /** POST { month: "YYYY-MM", branchCode? } — this month's payslips for all active staff. */
  async generatePayroll(req: Request) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const body = await req.json().catch(() => ({}));
      const month = String(body?.month || "");
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return jsonError("Month must use YYYY-MM format.");
      const result = await hrService.generateMonth(month, body?.branchCode || null, { actor: session! });
      return jsonOk(result);
    } catch (e) {
      return fromServiceError(e);
    }
  },
  /** GET — the salary slip for printing; a teacher may only open their own. */
  async payslipPrint(_: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      if (!isValidObjectId(id)) return jsonError("Invalid record ID.", 400);
      const data = await hrService.payslipForPrint(id);
      if (session!.role === "teacher") {
        const { resolveTeacher } = await import("@/backend/lib/portal");
        const me = await resolveTeacher(session!);
        if (!me || String(me._id) !== String(data.payslip.teacherId)) return jsonError("Forbidden", 403);
      }
      return jsonOk(data);
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async removePayslip(_: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      if (!isValidObjectId(id)) return jsonError("Invalid record ID.", 400);
      const removed = await hrService.removePayslip(id);
      await recordAudit({ module: "hr", action: "payslip-deleted", entity: "payslip", entityId: id, summary: "Deleted payslip", actor: session });
      return jsonOk(removed);
    } catch (e) {
      return fromServiceError(e);
    }
  },
};

export const noticeController = {
  async list() {
    const { session, error } = await requireAuth();
    if (error) return error;
    try {
      return jsonOk({ notices: await noticeService.list(session!) });
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async get(_: Request, ctx: Ctx) {
    const { session, error } = await requireAuth();
    if (error) return error;
    try {
      const { id } = await ctx.params;
      return jsonOk(await noticeService.printable(id, session!));
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async create(req: Request) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const body = await req.json();
      const parsed = noticeSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ notice: await noticeService.create(parsed.data, session!.id) }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async update(req: Request, ctx: Ctx) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const body = await req.json();
      const parsed = noticeSchema.partial().safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ notice: await noticeService.update(id, parsed.data) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async remove(_: Request, ctx: Ctx) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      return jsonOk(await noticeService.remove(id));
    } catch (e) {
      return fromServiceError(e);
    }
  },
};

export const reportsController = {
  async run(req: Request) {
    const { session, error } = await requireAuth(["admin", "teacher", "staff", "student", "parent"]);
    if (error) return error;
    try {
      const params = new URL(req.url).searchParams;
      const type = params.get("type") || "overview";
      const canReadFinance = session!.role === "admin" ||
        (session!.role === "staff" && !session!.accessRoleKey);
      if (
        (session!.role === "student" || session!.role === "parent") &&
        type !== "transcript" &&
        type !== "result-cards"
      ) {
        return jsonError("Parents and students can open transcripts and result cards only", 403);
      }
      switch (type) {
        case "result-cards": {
          let classId = params.get("classId") || "all";
          let studentIds: string[] | undefined;
          if (session!.role === "student" || session!.role === "parent") {
            // Parents/students must never receive classmates' cards via a supplied classId.
            const { resolveChildren } = await import("@/backend/lib/portal");
            const kids = await resolveChildren(session!);
            studentIds = kids.map((k) => String(k._id));
            if (!studentIds.length) return jsonError("No linked student profile", 400);
            classId = "all";
          }
          return jsonOk({
            report: "result-cards",
            data: await reportsService.resultCardsBatch({
              classId,
              examType: params.get("examType"),
              branchCode: params.get("branch"),
              studentIds,
            }),
          });
        }
        case "transcript": {
          let studentId = params.get("studentId");
          if (session!.role === "student" || session!.role === "parent") {
            const { resolveChildren } = await import("@/backend/lib/portal");
            const children = await resolveChildren(session!);
            const student = studentId
              ? children.find(child => String(child._id) === studentId)
              : children.length === 1 ? children[0] : undefined;
            if (!student) return jsonError(studentId ? "Student not found" : "Choose a linked student", studentId ? 404 : 400);
            studentId = String(student._id);
          }
          if (!studentId) return jsonError("studentId is required", 400);
          // Teachers can only read transcripts for students in assigned classes.
          if (session!.role === "teacher" && !(await canSeeStudent(session!, studentId))) {
            return jsonError("You are not assigned to this student's class", 403);
          }
          return jsonOk({
            report: "transcript",
            data: await reportsService.transcript(studentId),
          });
        }
        case "students":
        case "classes": {
          const branch = (params.get("branch") || "").trim().toUpperCase();
          const rows = type === "students" ? await reportsService.studentsByClass(branch) : await reportsService.classStrength(branch);
          const { letterhead } = await import("@/backend/lib/letterhead");
          return jsonOk({ report: type, branch, rows, school: branch ? await letterhead(branch) : null });
        }
        case "fees":
          return jsonOk({ report: "fees", rows: await reportsService.feeDefaulters() });
        case "attendance":
          return jsonOk({ report: "attendance", rows: await reportsService.attendanceSummary() });
        case "exams":
          return jsonOk({ report: "exams", rows: await reportsService.examOverview() });
        case "staff":
          if (!canReadFinance) return jsonError("Finance and staff records require administrator or office access", 403);
          return jsonOk({ report: "staff", rows: await reportsService.staffDirectory() });
        case "finance":
          if (!canReadFinance) return jsonError("Finance records require administrator or office access", 403);
          return jsonOk({ report: "finance", data: await reportsService.financeSnapshot() });
        case "inventory":
          if (!canReadFinance) return jsonError("Inventory records require administrator or office access", 403);
          return jsonOk({ report: "inventory", rows: await reportsService.inventoryReport() });
        default:
          return jsonOk({
            report: "overview",
            data: {
              classes: await reportsService.classStrength(),
              finance: canReadFinance ? await reportsService.financeSnapshot() : null,
              attendance: await reportsService.attendanceSummary(),
            },
          });
      }
    } catch (e) {
      return fromServiceError(e);
    }
  },
};

type EKind = "course" | "catalogue" | "lecture" | "material" | "enrollment" | "diploma" | "program" | "program-award" | "quiz" | "quiz-attempt" | "progress" | "external-learner";

function eKind(req: Request): EKind {
  const k = new URL(req.url).searchParams.get("kind") || "course";
  if (
    k === "lecture" ||
    k === "catalogue" ||
    k === "material" ||
    k === "enrollment" ||
    k === "diploma" ||
    k === "quiz" ||
    k === "quiz-attempt" ||
    k === "program" ||
    k === "program-award" ||
    k === "progress" ||
    k === "external-learner"
  )
    return k;
  return "course";
}

/** Distance learning — one controller, ?kind=course|lecture|enrollment|diploma|quiz */
export const elearningController = {
  async getDiploma(_: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin", "teacher", "student", "parent"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      if (!isValidObjectId(id)) return jsonError("Invalid diploma ID.", 400);
      const diploma = await elearningService.diploma(id);
      if (session!.role === "teacher") {
        const scope = await elearningService.scopeFor(session!);
        const visible = scope.teacherId ? await elearningService.listDiplomas({ teacherId: scope.teacherId }) : [];
        if (!visible.some((item) => String(item._id) === id)) return jsonError("Forbidden", 403);
      } else if (!(await canSeeStudent(session!, diploma.student._id))) {
        return jsonError("Forbidden", 403);
      }
      return jsonOk({ diploma });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async list(req: Request) {
    const { session, error } = await requireAuth(["admin", "teacher", "student", "parent"]);
    if (error) return error;
    try {
      const kind = eKind(req);
      const courseId = new URL(req.url).searchParams.get("courseId");
      const quizId = new URL(req.url).searchParams.get("quizId");
      const enrollmentId = new URL(req.url).searchParams.get("enrollmentId");
      const programId = new URL(req.url).searchParams.get("programId");
      const portal = await elearningService.scopeFor(session!);
      const scope =
        portal.role === "teacher" && portal.teacherId
          ? { teacherId: portal.teacherId }
          : portal.role === "student"
            ? { studentId: portal.studentId || undefined, studentIds: portal.studentIds }
            : undefined;
      if (portal.role === "teacher" && !portal.teacherId) {
        return jsonOk({
          kind,
          stats: await elearningService.stats(scope),
          courses: [],
          lectures: [],
          enrollments: [],
          diplomas: [],
          quizzes: [],
          portal,
        });
      }
      if (portal.role === "student" && !portal.studentIds.length && !(session!.role === "parent" && kind === "diploma")) {
        return jsonOk({
          kind,
          stats: await elearningService.stats(scope),
          courses: [],
          lectures: [],
          enrollments: [],
          diplomas: [],
          quizzes: [],
          portal,
        });
      }
      const stats = await elearningService.stats(scope);
      if (kind === "program") {
        if (programId) {
          return jsonOk({
            kind,
            stats,
            portal,
            progress: await elearningService.programProgress(programId, scope),
          });
        }
        return jsonOk({
          kind,
          stats,
          portal,
          programs: await elearningService.listPrograms(scope),
        });
      }
      if (kind === "program-award") {
        const awardScope = session!.role === "parent"
          ? { studentIds: (await resolveChildren(session!)).map((student) => String(student._id)) }
          : scope;
        return jsonOk({ kind, stats, portal, awards: await elearningService.listProgramAwards(awardScope) });
      }
      if (kind === "external-learner") {
        if (session!.role !== "admin") return jsonError("Only admins can manage external learner profiles", 403);
        return jsonOk({ learners: await elearningService.listExternalLearners() });
      }
      if (kind === "progress") {
        if (enrollmentId) {
          const progressScope = portal.role === "teacher" && portal.teacherId
            ? { teacherId: portal.teacherId }
            : portal.role === "student"
              ? { studentIds: portal.studentIds }
              : undefined;
          return jsonOk({ progress: await elearningService.getCourseProgress(enrollmentId, progressScope) });
        }
        if (!courseId || (session!.role !== "admin" && session!.role !== "teacher")) {
          return jsonError("Choose a course progress roster", 400);
        }
        return jsonOk({
          roster: await elearningService.listCourseProgress(
            courseId,
            portal.role === "teacher" && portal.teacherId ? { teacherId: portal.teacherId } : undefined,
          ),
        });
      }
      if (kind === "catalogue") {
        return jsonOk({ kind, stats, portal, catalogue: await elearningService.catalogue(portal.role === "student" ? portal.studentIds : null) });
      }
      if (kind === "lecture") {
        return jsonOk({
          kind,
          stats,
          portal,
          lectures: await elearningService.listLectures(courseId, scope),
        });
      }
      if (kind === "material") {
        return jsonOk({
          kind,
          stats,
          portal,
          materials: await elearningService.listMaterials(courseId, scope),
        });
      }
      if (kind === "enrollment") {
        return jsonOk({
          kind,
          stats,
          portal,
          enrollments: await elearningService.listEnrollments(courseId, scope),
        });
      }
      if (kind === "diploma") {
        const diplomaScope =
          session!.role === "parent"
            ? { studentIds: (await resolveChildren(session!)).map((student) => String(student._id)) }
            : scope;
        return jsonOk({
          kind,
          stats,
          portal,
          diplomas: await elearningService.listDiplomas(diplomaScope),
        });
      }
      if (kind === "quiz") {
        return jsonOk({
          kind,
          stats,
          portal,
          quizzes: await elearningService.listQuizzes(courseId, scope),
        });
      }
      if (kind === "quiz-attempt") {
        return jsonOk({
          kind,
          stats,
          portal,
          attempts: await elearningService.listAttempts(quizId, scope),
        });
      }
      return jsonOk({
        kind,
        stats,
        portal,
        courses: await elearningService.listCourses(scope),
      });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async create(req: Request) {
    const { session, error } = await requireAuth(["admin", "teacher", "student", "parent"]);
    if (error) return error;
    try {
      const kind = eKind(req);
      const body = await req.json();
      const portal = await elearningService.scopeFor(session!);
      if (kind === "progress") {
        if (session!.role !== "student" || !portal.studentId) {
          return jsonError("Only a linked student can update their own course progress", 403);
        }
        const parsed = courseProgressActionSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        const { action, enrollmentId, ...progressInput } = parsed.data;
        return jsonOk({
          progress: await elearningService.updateCourseProgress(
            enrollmentId,
            portal.studentId,
            action,
            progressInput,
          ),
        });
      }
      if (kind === "program-award") {
        if (session!.role !== "admin" && session!.role !== "teacher") {
          return jsonError("Only an authorized issuer can issue a program award", 403);
        }
        const parsed = programAwardSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk({
          award: await elearningService.issueProgramAward(parsed.data, {
            role: session!.role,
            userId: session!.id,
          }),
        }, 201);
      }
      if (kind === "program") {
        if (session!.role !== "admin") return jsonError("Only admins can create programs", 403);
        const parsed = programSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk({ program: await elearningService.createProgram(parsed.data) }, 201);
      }
      if (kind === "external-learner") {
        if (session!.role !== "admin") return jsonError("Only admins can create external learner profiles", 403);
        const parsed = externalLearnerSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk({ learner: await elearningService.createExternalLearner(parsed.data) }, 201);
      }
      if (kind === "quiz-attempt") {
        if (session!.role !== "student") return jsonError("Sign in as a student to submit a quiz", 403);
        const parsed = quizAttemptSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        if (parsed.data.action === "start") {
          const started = await elearningService.startQuiz(parsed.data, session!);
          const durationMin = started.quiz.durationMin || 0;
          const deadline = new Date(started.attempt.startedAt).getTime() + durationMin * 60_000;
          return jsonOk({ attempt: { _id: started.attempt._id, answers: started.attempt.answers, startedAt: started.attempt.startedAt, durationMin, secondsLeft: durationMin ? Math.max(0, Math.floor((deadline - Date.now()) / 1000)) : null } }, 201);
        }
        if (parsed.data.action === "save") return jsonOk({ attempt: await elearningService.saveQuizProgress(parsed.data, session!) });
        return jsonOk(
          { attempt: await elearningService.submitQuiz(parsed.data, session!) },
          201
        );
      }
      if (kind === "catalogue") {
        // A student (or their parent) asks to join a course from the catalogue.
        if (portal.role !== "student" || !portal.studentId) return jsonError("Only students can join courses here", 403);
        if (typeof body.courseId !== "string" || !/^[a-f0-9]{24}$/i.test(body.courseId)) return jsonError("Choose a course");
        return jsonOk(await elearningService.selfEnroll(portal.studentId, body.courseId), 201);
      }
      if (session!.role === "student" || session!.role === "parent") {
        return jsonError("Students can only submit quiz attempts", 403);
      }
      if (kind === "lecture") {
        const parsed = lectureSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        const data = { ...parsed.data };
        if (portal.role === "teacher" && portal.teacherId) {
          data.teacherId = data.teacherId || portal.teacherId;
        }
        return jsonOk({ lecture: await elearningService.createLecture(data) }, 201);
      }
      if (kind === "material") {
        const parsed = materialSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        const scope = portal.role === "teacher" && portal.teacherId ? { teacherId: portal.teacherId } : undefined;
        return jsonOk({ material: await elearningService.createMaterial(parsed.data, session!.id, scope) }, 201);
      }
      if (kind === "enrollment") {
        if (session!.role === "teacher") {
          return jsonError("Teachers cannot enroll students — ask an admin", 403);
        }
        const parsed = enrollmentSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk({ enrollment: await elearningService.enroll(parsed.data) }, 201);
      }
      if (kind === "diploma") {
        if (session!.role !== "admin" && session!.role !== "teacher") {
          return jsonError("Only an authorized course issuer can issue a credential", 403);
        }
        const parsed = diplomaSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk({
          diploma: await elearningService.issueDiploma(parsed.data, {
            issuerRole: session!.role,
            teacherId: portal.role === "teacher" ? portal.teacherId || undefined : undefined,
          }),
        }, 201);
      }
      if (kind === "quiz") {
        const parsed = quizSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        const scope = portal.role === "teacher" ? { teacherId: portal.teacherId } : undefined;
        return jsonOk({ quiz: await elearningService.createQuiz(parsed.data, scope) }, 201);
      }
      if (body.kind === "project-library") {
        if (session!.role !== "admin") {
          return jsonError("Only admins can import the project course library", 403);
        }
        return jsonOk(await elearningService.seedProjectLibrary(), 201);
      }
      if (session!.role !== "admin") return jsonError("Only admins can create and publish courses", 403);
      const parsed = courseSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const data = { ...parsed.data };
      return jsonOk({ course: await elearningService.createCourse(data) }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async update(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin", "teacher", "student", "parent"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const kind = eKind(req);
      const body = await req.json();
      if (session!.role === "student" || session!.role === "parent") {
        if (
          kind !== "enrollment" ||
          body.action !== "markLecture" ||
          typeof body.lectureId !== "string" ||
          typeof body.completed !== "boolean"
        ) {
          return jsonError("Students can only update their own lecture progress", 403);
        }
        const portal = await elearningService.scopeFor(session!);
        if (portal.role !== "student" || !portal.studentId) {
          return jsonError("Student portal is not linked to an admission", 403);
        }
        return jsonOk({
          enrollment: await elearningService.markLectureComplete(
            id,
            portal.studentId,
            body.lectureId,
            body.completed
          ),
        });
      }
      if (kind === "program") {
        if (session!.role !== "admin") return jsonError("Only admins can edit programs", 403);
        const parsed = programSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk({ program: await elearningService.updateProgram(id, parsed.data) });
      }
      if (kind === "course" && session!.role !== "admin") {
        const portal = await elearningService.scopeFor(session!);
        const owns = portal.role === "teacher" && portal.teacherId
          ? await elearningService.teacherOwnsCourse(id, portal.teacherId)
          : false;
        if (!owns) return jsonError("You can only edit a course assigned to you", 403);
      }
      if (kind === "lecture") {
        const parsed = lectureSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk({ lecture: await elearningService.updateLecture(id, parsed.data) });
      }
      if (kind === "enrollment") {
        if (session!.role === "teacher") {
          return jsonError("Teachers cannot edit enrollments", 403);
        }
        const parsed = enrollmentSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk({ enrollment: await elearningService.updateEnrollment(id, parsed.data) });
      }
      if (kind === "diploma") {
        return jsonError("Diplomas cannot be edited — revoke by deleting", 400);
      }
      if (kind === "course" && session!.role !== "admin") {
        const portal = await elearningService.scopeFor(session!);
        const owns = portal.role === "teacher" && portal.teacherId
          ? await elearningService.teacherOwnsCourse(id, portal.teacherId)
          : false;
        if (!owns) return jsonError("You can only edit a course assigned to you", 403);
      }
      const parsed = courseSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ course: await elearningService.updateCourse(id, parsed.data) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async remove(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const kind = eKind(req);
      if (session!.role === "teacher" && kind !== "lecture" && kind !== "material" && kind !== "quiz") {
        return jsonError("Teachers can only delete their own lectures, materials, and assigned-course quizzes", 403);
      }
      if (kind === "lecture") return jsonOk(await elearningService.removeLecture(id));
      if (kind === "material") {
        const portal = await elearningService.scopeFor(session!);
        const scope = portal.role === "teacher" ? { teacherId: portal.teacherId || "none" } : undefined;
        return jsonOk(await elearningService.removeMaterial(id, scope));
      }
      if (kind === "enrollment") return jsonOk(await elearningService.removeEnrollment(id));
      if (kind === "diploma") return jsonOk(await elearningService.removeDiploma(id));
      if (kind === "program-award") {
        if (session!.role !== "admin") return jsonError("Only admins can revoke program awards", 403);
        return jsonOk(await elearningService.removeProgramAward(id));
      }
      if (kind === "program") {
        if (session!.role !== "admin") return jsonError("Only admins can remove programs", 403);
        return jsonOk(await elearningService.removeProgram(id));
      }
      if (kind === "quiz") {
        const portal = await elearningService.scopeFor(session!);
        const scope = portal.role === "teacher" ? { teacherId: portal.teacherId } : undefined;
        return jsonOk(await elearningService.removeQuiz(id, scope));
      }
      return jsonOk(await elearningService.removeCourse(id));
    } catch (e) {
      return fromServiceError(e);
    }
  },
};

/** Public website + CMS. GET is public; writes require admin. */
export const siteController = {
  async publicData() {
    try {
      return jsonOk(await siteService.publicData());
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async updateContent(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const body = await req.json();
      const parsed = siteContentSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ content: await siteService.updateContent(parsed.data) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** Public application form submit. */
  async apply(req: Request) {
    try {
      const { currentApplicant } = await import("@/backend/services/admissionApplicant.service");
      const applicant = await currentApplicant();
      if (!applicant) return jsonError("Verify your applicant account before opening the form.", 401);
      const body = await req.json();
      const parsed = admissionSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const application = await siteService.apply({ ...parsed.data, email: applicant.email }, String(applicant._id));
      return jsonOk({ ok: true, applicationId: application._id, challan: application.challan }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async ownAdmission() {
    try {
      const { currentApplicant } = await import("@/backend/services/admissionApplicant.service");
      const applicant = await currentApplicant();
      if (!applicant) return jsonError("Verify your applicant account first.", 401);
      const application = await siteService.ownApplication(String(applicant._id));
      const feeId = application?.challan?.feeId;
      const officialChallanUrl = feeId ? `/challan/${(await import("@/backend/lib/challanLink")).challanToken(String(feeId))}` : null;
      return jsonOk({ application, officialChallanUrl });
    } catch (error) { return fromServiceError(error); }
  },

  async listAdmissions(req: Request) {
    const { error } = await requireAuth(["admin"], "admissions.read");
    if (error) return error;
    try {
      const url = new URL(req.url);
      return jsonOk(
        await siteService.listAdmissions(
          url.searchParams.get("status"),
          url.searchParams.get("branch")
        )
      );
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async updateAdmission(req: Request, ctx: Ctx) {
    const { error } = await requireAuth(["admin"], "admissions.write");
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const body = await req.json();
      const parsed = admissionStatusSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ application: await siteService.setAdmissionStatus(id, parsed.data.status) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async removeAdmission(_: Request, ctx: Ctx) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      return jsonOk(await siteService.removeAdmission(id));
    } catch (e) {
      return fromServiceError(e);
    }
  },
};

/**
 * Academics — syllabus, lesson plans, question papers, date sheets, question bank, tutor.
 * GET  /api/academics?kind=syllabi|questions|coverage
 * POST /api/academics { action, ...data }
 */
export const academicController = {
  async list(req: Request) {
    const { session, error } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    try {
      const q = new URL(req.url).searchParams;
      const kind = q.get("kind") || "syllabi";
      const classId = q.get("classId") || undefined;
      const subjectId = q.get("subjectId") || undefined;
      const scope = await academicScope(session!);
      assertAcademicScope(scope, classId, subjectId);
      if (kind === "questions") return jsonOk({ questions: await academicService.listQuestions({ classId, subjectId, classIds: scope?.classIds, subjectIds: scope?.subjectIds, type: q.get("type") || undefined }) });
      if (kind === "coverage") return jsonOk({ coverage: await academicService.coverage(scope?.classIds) });
      if (kind === "curriculum") return jsonOk(await academicService.curriculumOverview({ classIds: scope?.classIds, subjectIds: scope?.subjectIds }));
      if (kind === "syllabus-years") return jsonOk({ years: await academicService.syllabusYears({ classIds: scope?.classIds, subjectIds: scope?.subjectIds }) });
      if (kind === "syllabus-history") return jsonOk(await academicService.syllabusRevisions(q.get("id") || "", session!));
      return jsonOk({ syllabi: await academicService.listSyllabi({ classId, subjectId, classIds: scope?.classIds, subjectIds: scope?.subjectIds, year: q.get("year") || undefined }) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async act(req: Request) {
    const { session, error } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    try {
      const b = (await req.json()) as Record<string, unknown> & { action?: string };
      const str = (k: string) => (typeof b[k] === "string" ? (b[k] as string) : "");
      const num = (k: string) => (typeof b[k] === "number" ? (b[k] as number) : Number(b[k]) || undefined);
      const scope = await academicScope(session!);
      const classId = str("classId");
      const subjectId = str("subjectId");
      if (["draft-syllabus", "save-syllabus", "lesson", "paper", "add-question", "seed-question-bank", "import-lesson-questions", "tutor"].includes(str("action"))) {
        assertAcademicScope(scope, classId || undefined, subjectId || undefined);
      }
      switch (b.action) {
        case "seed-class-syllabi":
          if (session!.role !== "admin") return jsonError("Only admins can add starter syllabuses", 403);
          return jsonOk(await academicService.seedClassSyllabi());
        case "draft-syllabus":
          return jsonOk(await academicService.draftSyllabus(str("classId"), str("subjectId"), { weeks: num("weeks"), year: str("academicYear") || undefined }));
        case "save-syllabus":
          return jsonOk({ syllabus: await academicService.saveSyllabus(b as never, session!) });
        case "seed-early-years":
          if (session!.role !== "admin") return jsonError("Only admins can add the starter pack", 403);
          return jsonOk(await academicService.seedEarlyYears({ classId: classId || undefined, publish: b.publish !== false }, session!));
        case "publish-class-syllabi":
          return jsonOk(await academicService.setSyllabiPublished(classId || undefined, b.published !== false, session!));
        case "unit-status":
          return jsonOk(await academicService.setUnitStatus(str("id"), num("no") || 0, (["pending", "teaching", "done"].includes(str("status")) ? str("status") : "pending") as "pending", session!));
        case "remove-syllabus":
          if (session!.role !== "admin") return jsonError("Only the administrator can delete a syllabus", 403);
          return jsonOk(await academicService.removeSyllabus(str("id"), session!));
        case "restore-syllabus":
          return jsonOk(await academicService.restoreSyllabusRevision(str("id"), num("revisionIndex") || 0, session!));
        case "lesson":
          return jsonOk(await academicService.lessonPlan({ topic: str("topic"), classId: str("classId") || undefined, subjectId: str("subjectId") || undefined, minutes: num("minutes") }));
        case "paper":
          return jsonOk(await academicService.paper({ classId: str("classId"), subjectId: str("subjectId"), totalMarks: num("totalMarks"), mcq: num("mcq"), short: num("short"), long: num("long"), term: str("term") || undefined, minutes: num("minutes"), seed: num("seed"), units: Array.isArray(b.units) ? (b.units as unknown[]).map(Number).filter(Boolean) : undefined }));
        case "draft-datesheet":
        case "save-datesheet":
          return jsonError("Plan and publish date sheets from Exam Center → Date Sheet.", 409);
        case "add-question":
          return jsonOk({ question: await academicService.addQuestion(b as never, session!) }, 201);
        case "seed-question-bank":
          return jsonOk(await academicService.seedQuestionBank({ classId, subjectId }, session!));
        case "import-lesson-questions":
          return jsonOk(await academicService.importLessonQuestions({ classId, subjectId }, session!));
        case "remove-question":
          return jsonOk(await academicService.removeQuestion(str("id"), session!));
        case "tutor":
          return jsonOk(await academicService.tutor(str("topic"), { classId: str("classId"), subjectId: str("subjectId") }));
        default:
          return jsonError("Unknown action");
      }
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
