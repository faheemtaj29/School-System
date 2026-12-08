/**
 * Start fresh — GET shows what each group holds, POST clears the chosen groups (admin only,
 * the word RESET must be typed to confirm).
 */
import { z } from "zod";
import { firstZodError, fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { RESET_GROUPS, resetService } from "@/backend/services/reset.service";
import { learningDemoService } from "@/backend/services/learningDemo.service";
import { sampleDataService } from "@/backend/services/sampleData.service";

const runSchema = z.object({
  groups: z.array(z.enum(RESET_GROUPS.map((g) => g.key) as [string, ...string[]])).min(1, "Tick at least one thing to clear"),
  confirm: z.literal("RESET", { message: "Type RESET to confirm" }),
});

export const resetController = {
  async preview() {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      return jsonOk({ groups: resetService.groups(), counts: await resetService.preview() });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async run(req: Request) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const parsed = runSchema.safeParse(await req.json().catch(() => ({})));
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(await resetService.run(parsed.data.groups as never, session!));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** GET — whether sample data is loaded. */
  async sampleStatus() {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      return jsonOk(await sampleDataService.status());
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** POST — load the sample school (students, teachers, exams, fees, attendance, payslips). */
  async sampleLoad() {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      return jsonOk(await sampleDataService.load(session!), 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** DELETE { confirm: "DELETE" } — remove the sample records and everything linked to them. */
  async sampleRemove(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const body = await req.json().catch(() => ({}));
      if (body?.confirm !== "DELETE") return jsonError("Type DELETE to confirm");
      return jsonOk(await sampleDataService.remove());
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** GET — whether the learning demo is loaded. */
  async learningDemoStatus() {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      return jsonOk(await learningDemoService.status());
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** POST — load the learning demo (early-years students, two teachers, distance learning). */
  async learningDemoLoad() {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      return jsonOk(await learningDemoService.load(session!), 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** DELETE { confirm: "DELETE" } — remove the learning demo records. */
  async learningDemoRemove(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const body = await req.json().catch(() => ({}));
      if (body?.confirm !== "DELETE") return jsonError("Type DELETE to confirm");
      return jsonOk(await learningDemoService.remove());
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
