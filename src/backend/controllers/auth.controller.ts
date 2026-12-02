/**
 * Auth HTTP handlers.
 */
import { clearSessionCookie, getSession } from "@/backend/lib/cookies";
import {
  firstZodError,
  fromServiceError,
  jsonError,
  jsonOk,
  requireAuth,
} from "@/backend/lib/http";
import { clientIp, hitRateLimit, resetRateLimit } from "@/backend/lib/rateLimit";
import { authService } from "@/backend/services/auth.service";
import { liveAccess } from "@/backend/services/accessRole.service";
import {
  loginSchema,
  portalAccessSchema,
  setupAdminSchema,
  studentSignupSchema,
} from "@/backend/validators/auth.validator";

export const authController = {
  async login(req: Request) {
    try {
      const body = await req.json();
      const parsed = loginSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      // Account-based lockout: 10 attempts per 15 minutes per email.
      // Deliberately not keyed on client IP — X-Forwarded-For is spoofable unless a
      // trusted proxy is configured, and an attacker could otherwise dodge the limit.
      const limitKey = `login:${parsed.data.email.toLowerCase()}`;
      const limit = hitRateLimit(limitKey, 10, 15 * 60 * 1000);
      if (!limit.allowed) {
        const res = jsonError("Too many login attempts. Please try again later.", 429);
        res.headers.set("Retry-After", String(limit.retryAfter));
        return res;
      }
      const data = await authService.login(parsed.data);
      resetRateLimit(limitKey);
      return jsonOk(data);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async setup(req: Request) {
    try {
      const body = await req.json();
      const parsed = setupAdminSchema.safeParse(body);
      if (!parsed.success) {
        return jsonError(firstZodError(parsed.error.issues) || "Name, email and password are required");
      }
      const data = await authService.setupAdmin(parsed.data);
      return jsonOk(data, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async signupStudent(req: Request) {
    try {
      const limit = hitRateLimit(`student-signup:${clientIp(req)}`, 10, 15 * 60 * 1000);
      if (!limit.allowed) {
        const res = jsonError("Too many registration attempts. Please try again later.", 429);
        res.headers.set("Retry-After", String(limit.retryAfter));
        return res;
      }
      const parsed = studentSignupSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(await authService.signupStudent(parsed.data), 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async logout() {
    await clearSessionCookie();
    return jsonOk({ ok: true });
  },

  async me() {
    const cookieSession = await getSession();
    const session = cookieSession ? await liveAccess(cookieSession) : null;
    if (!session) return jsonError("Unauthorized", 401);
    return jsonOk({ user: session });
  },

  async grantAccess(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const body = await req.json();
      const parsed = portalAccessSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(await authService.grantPortalAccess(parsed.data), 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
