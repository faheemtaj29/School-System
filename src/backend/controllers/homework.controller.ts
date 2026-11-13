/**
 * Homework & daily diary HTTP — teachers and admins post; students and parents read their own class.
 */
import { firstZodError, fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { homeworkService } from "@/backend/services/homework.service";
import { z } from "zod";

type Ctx = { params: Promise<{ id: string }> };

const homeworkSchema = z.object({
  kind: z.enum(["homework", "diary"]).default("homework"),
  title: z.string().trim().min(1, "Enter a title").max(200),
  details: z.string().trim().max(4000).optional(),
  classId: z.string().min(1, "Select a class"),
  subjectId: z.string().nullish(),
  assignedDate: z.string().optional(),
  dueDate: z.string().nullish(),
});

export const homeworkController = {
  async list(req: Request) {
    const { session, error } = await requireAuth(["admin", "teacher", "student", "parent"]);
    if (error) return error;
    try {
      const p = new URL(req.url).searchParams;
      const items = await homeworkService.list(
        { classId: p.get("classId"), kind: p.get("kind"), from: p.get("from"), to: p.get("to") },
        session!
      );
      return jsonOk({ items });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async create(req: Request) {
    const { session, error } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    try {
      const parsed = homeworkSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ item: await homeworkService.create(parsed.data, session!) }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async update(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const parsed = homeworkSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ item: await homeworkService.update(id, parsed.data, session!) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async remove(_: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      return jsonOk(await homeworkService.remove(id, session!));
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
