/**
 * Fee HTTP handlers — students only see their own vouchers.
 */
import {
  firstZodError,
  fromServiceError,
  jsonError,
  jsonOk,
  requireAuth,
} from "@/backend/lib/http";
import { recordAudit } from "@/backend/lib/audit";
import { dbConnect } from "@/backend/config/database";
import { Student } from "@/backend/models/Student";
import { feeService } from "@/backend/services/fee.service";
import { feeBillingService } from "@/backend/services/feeBilling.service";
import { resolveChildren } from "@/backend/lib/portal";
import { advanceFeeSchema, bulkFeeSchema, feeSchema, installmentFeeSchema } from "@/backend/validators/fee.validator";
import { z } from "zod";

const waiverSchema = z.object({
  studentId: z.string().min(1),
  percent: z.coerce.number().min(1).max(100),
  discountType: z.string().optional(),
  note: z.string().optional(),
});

type Ctx = { params: Promise<{ id: string }> };

export const feeController = {
  async list(req: Request) {
    const { session, error } = await requireAuth(["admin", "staff", "student", "parent"], "fees.read");
    if (error) return error;
    try {
      const { searchParams } = new URL(req.url);
      const studentId = searchParams.get("studentId");
      let studentIds: string[] | undefined;
      if (session!.role === "student" || session!.role === "parent") {
        // A parent sees every child's fees (or one child's when asked); a student only their own.
        const kids = (await resolveChildren(session!)).map((k) => String(k._id));
        if (!kids.length) return jsonOk({ fees: [], portal: "student", linked: false });
        if (studentId && !kids.includes(studentId)) return jsonOk({ fees: [] });
        if (!studentId) studentIds = kids;
      }
      // Staff opening the fee screen also triggers this month's automatic billing if it is due.
      if (session!.role === "admin" || session!.role === "staff") {
        await feeBillingService.runAutoIfDue().catch(() => null);
      }
      const fees = await feeService.list({
        studentId,
        studentIds,
        status: searchParams.get("status"),
      });
      return jsonOk({ fees });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async create(req: Request) {
    const { session, error } = await requireAuth(["admin", "staff"], "fees.write");
    if (error) return error;
    try {
      const body = await req.json();
      if (body.kind === "bulk") {
        const parsed = bulkFeeSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk(await feeService.generateBulk(parsed.data), 201);
      }
      if (body.kind === "advance") {
        const parsed = advanceFeeSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk(await feeBillingService.advance(parsed.data, session!), 201);
      }
      if (body.kind === "installments") {
        const parsed = installmentFeeSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk(await feeService.createInstallments(parsed.data), 201);
      }
      if (body.kind === "late-fees") {
        if (session!.role !== "admin") {
          return jsonError("Only an administrator can apply late fees in bulk", 403);
        }
        const result = await feeService.applyLateFees();
        await recordAudit({ module: "fees", action: "late-fees-applied", entity: "voucher", summary: "Applied late fees in bulk", after: { result: JSON.stringify(result) }, actor: session });
        return jsonOk(result);
      }
      if (body.kind === "waive-late-fee") {
        if (session!.role !== "admin") return jsonError("Only an administrator can waive a late fee", 403);
        if (!body.feeId) return jsonError("Select a voucher");
        const result = await feeService.waiveLateFee(String(body.feeId), session!);
        await recordAudit({ module: "fees", action: "late-fee-waived", entity: "voucher", entityId: String(body.feeId), summary: `Waived late fee of ${result.waived}`, before: { lateFeeAmount: result.waived }, after: { lateFeeAmount: 0 }, actor: session });
        return jsonOk(result);
      }
      if (body.kind === "waiver") {
        const parsed = waiverSchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk(
          { instance: await feeService.requestWaiver(parsed.data, session!) },
          201
        );
      }
      if (body.kind === "absence-penalty") {
        const parsed = z.object({ date: z.string(), classIds: z.array(z.string()).min(1), amount: z.coerce.number().positive(), dueDate: z.string().min(1) }).safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk(await feeService.billAbsencePenalty(parsed.data.date, parsed.data.classIds, parsed.data.amount, parsed.data.dueDate), 201);
      }
      if (body.kind === "charge") {
        const parsed = z.object({ head: z.string().min(1), amount: z.coerce.number().positive(), studentIds: z.array(z.string()).min(1).optional(), classIds: z.array(z.string()).optional(), dueDate: z.string().min(1), title: z.string().optional() }).safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        let studentIds = parsed.data.studentIds || [];
        if (!studentIds.length && parsed.data.classIds?.length) {
          await dbConnect();
          const students = await Student.find({ classId: { $in: parsed.data.classIds }, status: "active" }).select("_id").lean();
          studentIds = students.map((s) => String(s._id));
        }
        return jsonOk(await feeService.billCharge(parsed.data.head, parsed.data.amount, studentIds, parsed.data.dueDate, parsed.data.title), 201);
      }
      const parsed = feeSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const fee = await feeService.create(parsed.data);
      await recordAudit({ module: "fees", action: "created", entity: "voucher", entityId: String(fee._id), summary: "Created fee voucher", after: { amount: fee.amount, status: fee.status, dueDate: fee.dueDate }, actor: session });
      return jsonOk({ fee }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async update(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin", "staff"], "fees.write");
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const body = await req.json();
      const parsed = feeSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const fee = await feeService.update(id, parsed.data);
      await recordAudit({ module: "fees", action: "updated", entity: "voucher", entityId: id, summary: "Edited fee voucher", after: { amount: fee.amount, paidAmount: fee.paidAmount, status: fee.status }, actor: session });
      return jsonOk({ fee });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async remove(_: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const result = await feeService.remove(id);
      await recordAudit({ module: "fees", action: "deleted", entity: "voucher", entityId: id, summary: "Deleted fee voucher", actor: session });
      return jsonOk(result);
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
