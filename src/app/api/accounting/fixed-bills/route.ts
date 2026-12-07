import { z } from "zod";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { accountingService } from "@/backend/services/accounting.service";

const input = z.object({
  name: z.string().trim().min(2).max(120),
  billKind: z.enum(["fixed", "variable"]),
  branchCode: z.string().trim().min(1).max(20),
  dueDay: z.coerce.number().int().min(1).max(28),
  amount: z.coerce.number().finite().min(0).optional(),
  expenseAccountCode: z.string().trim().min(1).max(20),
});

export async function GET(req: Request) {
  const { error } = await requireAuth(["admin"], "accounting.read");
  if (error) return error;
  try {
    const branch = new URL(req.url).searchParams.get("branch") || "";
    return jsonOk({ bills: await accountingService.fixedBills(branch) });
  } catch (cause) {
    return fromServiceError(cause);
  }
}

export async function POST(req: Request) {
  const { session, error } = await requireAuth(["admin"], "accounting.write");
  if (error) return error;
  try {
    const parsed = input.safeParse(await req.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid recurring bill");
    return jsonOk({ bill: await accountingService.createFixedBill(parsed.data, session!) }, 201);
  } catch (cause) {
    return fromServiceError(cause);
  }
}
