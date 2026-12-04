import { nameOf, recordAudit } from "@/backend/lib/audit";
/**
 * Teacher HTTP handlers.
 */
import {
  firstZodError,
  fromServiceError,
  jsonError,
  jsonOk,
  requireAuth,
} from "@/backend/lib/http";
import { teacherService } from "@/backend/services/teacher.service";
import { cascadeService } from "@/backend/services/cascade.service";
import { isValidObjectId } from "mongoose";
import { teacherSchema, teacherUpdateSchema } from "@/backend/validators/teacher.validator";

type Ctx = { params: Promise<{ id: string }> };

export const teacherController = {
  async list(req: Request) {
    const { error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const teachers = await teacherService.list(new URL(req.url).searchParams.get("branch"));
      return jsonOk({ teachers });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async get(_: Request, ctx: Ctx) {
    const { error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const teacher = await teacherService.getById(id);
      return jsonOk({ teacher });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async create(req: Request) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const body = await req.json();
      const parsed = teacherSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const teacher = await teacherService.create(parsed.data);
      await recordAudit({ module: "teachers", action: "created", entity: "teacher", entityId: String((teacher as { _id?: unknown })._id), summary: `Added teacher ${nameOf(parsed.data)}`, actor: session });
      return jsonOk({ teacher }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async update(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const body = await req.json();
      const parsed = teacherUpdateSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const teacher = await teacherService.update(id, parsed.data);
      await recordAudit({ module: "teachers", action: "updated", entity: "teacher", entityId: id, summary: `Edited teacher ${nameOf(parsed.data)}`, actor: session });
      return jsonOk({ teacher });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** GET — what deleting this teacher will also remove, for the confirmation. */
  async impact(_: Request, ctx: Ctx) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      if (!isValidObjectId(id)) return jsonError("Invalid ID", 400);
      return jsonOk(await cascadeService.teacherImpact(id));
    } catch (e) {
      return fromServiceError(e);
    }
  },
  async remove(_: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const removed = await teacherService.remove(id);
      await recordAudit({ module: "teachers", action: "deleted", entity: "teacher", entityId: id, summary: "Deleted teacher record", actor: session });
      return jsonOk(removed);
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
