import { nameOf, recordAudit } from "@/backend/lib/audit";
/**
 * Staff HTTP handlers.
 */
import {
  firstZodError,
  fromServiceError,
  jsonError,
  jsonOk,
  requireAuth,
} from "@/backend/lib/http";
import { staffService } from "@/backend/services/staff.service";
import { staffSchema, staffUpdateSchema } from "@/backend/validators/auth.validator";

type Ctx = { params: Promise<{ id: string }> };

export const staffController = {
  async list(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const branch = new URL(req.url).searchParams.get("branch");
      return jsonOk({ staff: await staffService.list(branch) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async create(req: Request) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const parsed = staffSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const staff = await staffService.create(parsed.data);
      await recordAudit({ module: "staff", action: "created", entity: "staff", entityId: String((staff as { _id?: unknown })._id), summary: `Added staff member ${nameOf(parsed.data)}`, actor: session });
      return jsonOk({ staff }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async update(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const parsed = staffUpdateSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const staff = await staffService.update(id, parsed.data);
      await recordAudit({ module: "staff", action: "updated", entity: "staff", entityId: id, summary: `Edited staff member ${nameOf(parsed.data)}`, actor: session });
      return jsonOk({ staff });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async remove(_: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const removed = await staffService.remove(id);
      await recordAudit({ module: "staff", action: "deleted", entity: "staff", entityId: id, summary: "Deleted staff record", actor: session });
      return jsonOk(removed);
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
