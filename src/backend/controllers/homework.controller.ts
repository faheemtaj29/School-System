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
  classId: z.string().nullish(),
  subjectId: z.string().nullish(),
  courseId: z.string().nullish(),
  lectureId: z.string().nullish(),
  assignedDate: z.string().optional(),
  dueDate: z.string().nullish(),
});

const submissionSchema = z.object({
  requestId: z.string().uuid(),
  responseText: z.string().trim().max(10000).default(""),
  attachments: z.array(z.object({
    url: z.string().startsWith("/api/uploads/files/submissions/"),
    name: z.string().min(1).max(200),
    size: z.number().int().min(0).max(50 * 1024 * 1024),
  })).max(5).default([]),
});

const gradeSchema = z.object({
  grade: z.string().trim().min(1, "Enter a grade or mark").max(40),
  feedback: z.string().trim().max(4000).default(""),
});

export const homeworkController = {
  async list(req: Request) {
    const { session, error } = await requireAuth(["admin", "teacher", "student", "parent"]);
    if (error) return error;
    try {
      const p = new URL(req.url).searchParams;
      const items = await homeworkService.list(
        {
          assignmentId: p.get("assignment"),
          classId: p.get("classId"), courseId: p.get("courseId"), kind: p.get("kind"),
          from: p.get("from"), to: p.get("to"), reviewCounts: p.get("reviewCounts") === "1",
        },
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

  async submissions(_: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      return jsonOk({ submissions: await homeworkService.listSubmissions(id, session!) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async submit(req: Request, ctx: Ctx) {
    const { session, error } = await requireAuth(["student"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const parsed = submissionSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ submission: await homeworkService.submit(id, parsed.data, session!) }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async gradeSubmission(req: Request, ctx: { params: Promise<{ submissionId: string }> }) {
    const { session, error } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    try {
      const { submissionId } = await ctx.params;
      const parsed = gradeSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ submission: await homeworkService.grade(submissionId, parsed.data, session!) });
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
