import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { siteService } from "@/backend/services/site.service";

type Ctx = { params: Promise<{ id: string }> };
export async function POST(req: Request, ctx: Ctx) {
  const { error } = await requireAuth(["admin"], "admissions.write");
  if (error) return error;
  try {
    const { id } = await ctx.params;
    const parsed = z.object({ classId: z.string().refine(isValidObjectId), existingAdmissionNo: z.string().trim().min(1).max(80).optional() }).safeParse(await req.json());
    if (!isValidObjectId(id) || !parsed.success) return jsonError("Invalid application or class ID");
    return jsonOk(await siteService.completeEnrollment(id, parsed.data.classId, parsed.data.existingAdmissionNo));
  } catch (cause) { return fromServiceError(cause); }
}
