/**
 * One payment for all of a parent's children, and the family's combined ledger.
 */
import { z } from "zod";
import { firstZodError, fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { recordAudit } from "@/backend/lib/audit";
import { feeBillingService } from "@/backend/services/feeBilling.service";

const collectSchema = z.object({
  studentId: z.string().regex(/^[a-f\d]{24}$/i, "Choose a student"),
  amount: z.coerce.number().positive("Enter the amount received").max(100000000),
  method: z.enum(["cash", "card", "bank", "online"]),
  date: z.string().optional(),
  note: z.string().max(500).optional(),
  advance: z.boolean().optional(),
});

export const familyFeeController = {
  async get(req: Request) {
    const { error } = await requireAuth(["admin", "staff"], "fees.read");
    if (error) return error;
    try {
      const p = new URL(req.url).searchParams;
      const studentId = p.get("studentId") || "";
      if (!/^[a-f\d]{24}$/i.test(studentId)) return jsonError("Choose a student");
      return jsonOk(p.get("view") === "ledger" ? await feeBillingService.familyLedger(studentId) : await feeBillingService.familyOverview(studentId));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async collect(req: Request) {
    const { session, error } = await requireAuth(["admin", "staff"], "fees.write");
    if (error) return error;
    try {
      const parsed = collectSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const result = await feeBillingService.collectFamily(parsed.data, session!);
      await recordAudit({
        module: "fees",
        action: "family-payment",
        entity: "receipt",
        entityId: result.receiptNo,
        summary: `Family payment ${result.total} by ${parsed.data.method} (receipt ${result.receiptNo}) — dues ${result.paidDues}, advance ${result.advance}`,
        after: { total: result.total, paidDues: result.paidDues, advance: result.advance },
        actor: session,
      });
      return jsonOk(result, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
