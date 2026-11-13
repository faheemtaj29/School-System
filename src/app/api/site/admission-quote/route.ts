import { z } from "zod";
import { currentApplicant } from "@/backend/services/admissionApplicant.service";
import { siteService } from "@/backend/services/site.service";
import { fromServiceError, jsonError, jsonOk } from "@/backend/lib/http";

export async function GET(req: Request) {
  try {
    if (!await currentApplicant()) return jsonError("Verify your applicant account first", 401);
    const query = new URL(req.url).searchParams;
    const parsed = z.object({ classApplied: z.string().default(""), branchCode: z.string().min(1), interest: z.enum(["school", "course"]), courseId: z.string().default("") }).safeParse(Object.fromEntries(query));
    if (!parsed.success) return jsonError("Select a campus and class or course");
    return jsonOk(await siteService.feeQuote(parsed.data.classApplied, parsed.data.branchCode, parsed.data.interest, parsed.data.courseId));
  } catch (cause) { return fromServiceError(cause); }
}
