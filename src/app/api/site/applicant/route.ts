import { z } from "zod";
import { admissionApplicantService, currentApplicant } from "@/backend/services/admissionApplicant.service";
import { firstZodError, fromServiceError, jsonError, jsonOk } from "@/backend/lib/http";
import { hitRateLimit } from "@/backend/lib/rateLimit";

const signup = z.object({ email: z.email(), phone: z.string().min(10), password: z.string().min(8).regex(/[A-Za-z]/).regex(/\d/) });
const verify = z.object({ email: z.email(), code: z.string().regex(/^\d{6}$/) });
const login = z.object({ email: z.email(), password: z.string().min(1) });

export async function GET() {
  try { const applicant = await currentApplicant(); return jsonOk({ applicant: applicant ? { email: applicant.email, phone: applicant.phone } : null }); }
  catch (error) { return fromServiceError(error); }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (body.action === "signup") {
      const parsed = signup.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      if (!hitRateLimit(`applicant:signup:${parsed.data.email.toLowerCase()}`, 6, 3600_000).allowed) return jsonError("Too many code requests. Try again later.", 429);
      return jsonOk(await admissionApplicantService.signup(parsed.data.email, parsed.data.phone, parsed.data.password));
    }
    if (body.action === "verify") {
      const parsed = verify.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      if (!hitRateLimit(`applicant:verify:${parsed.data.email.toLowerCase()}`, 12, 10 * 60_000).allowed) return jsonError("Too many attempts. Try again later.", 429);
      return jsonOk(await admissionApplicantService.verify(parsed.data.email, parsed.data.code));
    }
    if (body.action === "login") {
      const parsed = login.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      if (!hitRateLimit(`applicant:login:${parsed.data.email.toLowerCase()}`, 10, 10 * 60_000).allowed) return jsonError("Too many sign-in attempts. Try again later.", 429);
      return jsonOk(await admissionApplicantService.login(parsed.data.email, parsed.data.password));
    }
    if (body.action === "logout") { await admissionApplicantService.logout(); return jsonOk({ ok: true }); }
    return jsonError("Unknown action");
  } catch (error) { return fromServiceError(error); }
}
