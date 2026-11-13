import { z } from "zod";
import { admissionApplicantService } from "@/backend/services/admissionApplicant.service";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";

export async function GET() {
  const { error } = await requireAuth(["admin"], "admissions.read");
  if (error) return error;
  try { return jsonOk({ applicants: await admissionApplicantService.pending() }); }
  catch (cause) { return fromServiceError(cause); }
}

export async function POST(req: Request) {
  const { error } = await requireAuth(["admin"], "admissions.write");
  if (error) return error;
  try {
    const parsed = z.object({ email: z.email() }).safeParse(await req.json());
    if (!parsed.success) return jsonError("Valid applicant email is required");
    return jsonOk(await admissionApplicantService.issueOfficeCode(parsed.data.email));
  } catch (cause) { return fromServiceError(cause); }
}
