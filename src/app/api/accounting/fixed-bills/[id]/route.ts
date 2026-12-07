import { z } from "zod";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { accountingService } from "@/backend/services/accounting.service";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, ctx: Ctx) {
  const { session, error } = await requireAuth(["admin"], "accounting.write");
  if (error) return error;
  try {
    const { id } = await ctx.params;
    const body = await req.json();
    if (body.action === "approve") {
      return jsonOk({ bill: await accountingService.approveFixedBill(id, session!) });
    }
    if (body.action === "pause" || body.action === "resume") {
      return jsonOk({ bill: await accountingService.setFixedBillStatus(id, body.action === "pause" ? "paused" : "approved", session!) });
    }
    if (body.action === "generate") {
      const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).parse(body.month);
      const amount = body.variableAmount == null ? undefined : z.coerce.number().finite().min(0).parse(body.variableAmount);
      return jsonOk(await accountingService.generateFixedBill(id, month, amount, session!), 201);
    }
    const input = z.object({
      name: z.string().trim().min(2).max(120),
      billKind: z.enum(["fixed", "variable"]),
      branchCode: z.string().trim().min(1).max(20),
      dueDay: z.coerce.number().int().min(1).max(28),
      amount: z.coerce.number().finite().min(0).optional(),
      expenseAccountCode: z.string().trim().min(1).max(20),
    }).safeParse(body);
    if (!input.success) return jsonError(input.error.issues[0]?.message || "Invalid recurring bill");
    return jsonOk({ bill: await accountingService.updateFixedBill(id, input.data) });
  } catch (cause) {
    return fromServiceError(cause);
  }
}
