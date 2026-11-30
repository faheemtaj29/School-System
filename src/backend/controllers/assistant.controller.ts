/**
 * Assistant HTTP — the floating in-app assistant (admin, staff, teacher).
 */
import { z } from "zod";
import { firstZodError, fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { hitRateLimit } from "@/backend/lib/rateLimit";
import { assistantService } from "@/backend/services/assistant.service";
import { activeAssessmentFor } from "@/backend/services/assessment.service";

const body = z.union([
  z.object({ publishCurriculum: z.string().regex(/^[a-f0-9]{24}$/i) }),
  z.object({ text: z.string().max(500) }),
  z.object({ confirm: z.string().regex(/^[a-f0-9]{16}$/) }),
  z.object({ feedback: z.object({ id: z.string().max(40), helpful: z.boolean() }) }),
  z.object({ reset: z.literal(true) }),
  z.object({ pullModel: z.literal(true) }),
  z.object({ testModel: z.literal(true) }),
  z.object({ saveChat: z.object({ id: z.string().regex(/^[a-f0-9]{24}$/i).optional(), title: z.string().max(200), messages: z.array(z.unknown()).max(200) }) }),
  z.object({ deleteChat: z.string().regex(/^[a-f0-9]{24}$/i) }),
  z.object({ removeDoc: z.string().regex(/^[a-f0-9]{24}$/) }),
]);

export const assistantController = {
  /**
   * GET /api/assistant              → { ai, provider, mode }
   * GET /api/assistant?docs=1       → documents I have learnt
   * GET /api/assistant?doc=<id>     → open one learnt document
   */
  async status(req: Request) {
    const { session, error } = await requireAuth(["admin", "staff", "teacher", "student"]);
    if (error) return error;
    try {
      const q = new URL(req.url).searchParams;
      if (q.get("chats") && session!.role === "student") return jsonError("Forbidden", 403);
      if (q.get("chats")) return jsonOk({ chats: await assistantService.chats(session!) });
      const chatId = q.get("chat");
      if (chatId && session!.role !== "student") return jsonOk(await assistantService.chat(chatId, session!));
      if (q.get("docs") && session!.role === "student") return jsonError("Forbidden", 403);
      if (q.get("docs")) return jsonOk({ documents: await assistantService.documents(session!) });
      const id = q.get("doc");
      if (id) {
        if (await activeAssessmentFor(session!)) return jsonError("Study material is locked while an online paper is in progress", 423);
        const f = await assistantService.documentFile(id, session!);
        return new Response(new Uint8Array(f.buf), { headers: { "content-type": "application/octet-stream", "x-content-type-options": "nosniff", "content-disposition": `attachment; filename="${encodeURIComponent(f.name)}"`, "cache-control": "private, no-store" } });
      }
      return jsonOk(session!.role === "student" ? { ai: false, mode: "rules", status: "class_material_only" } : await assistantService.status());
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /**
   * POST /api/assistant
   *   { text }                     → { text, table?, links?, chips?, action?, id, mode }
   *   { confirm: actionId }        → runs an action the assistant offered
   *   { feedback: { id, helpful } } → thumbs up / down
   *   { reset: true }              → forget the conversation
   */
  async ask(req: Request) {
    const { session, error } = await requireAuth(["admin", "staff", "teacher", "student"]);
    if (error) return error;
    const limit = hitRateLimit(`assistant:${session!.id}`, 40, 60_000);
    if (!limit.allowed) return jsonError(`Too many questions — please wait ${limit.retryAfter} seconds.`, 429);
    try {
      if (session!.role === "student") {
        if (await activeAssessmentFor(session!)) return jsonError("AI is locked while an online paper is in progress", 423);
        const parsed = z.object({ text: z.string().trim().min(1).max(500) }).safeParse(await req.json());
        if (!parsed.success) return jsonError("Enter a question about your class material");
        return jsonOk(await assistantService.askStudent(parsed.data.text, session!));
      }
      // A document to learn (multipart upload from the 📎 button).
      if ((req.headers.get("content-type") || "").includes("multipart/form-data")) {

        const form = await req.formData();
        const file = form.get("file");
        if (!(file instanceof File)) return jsonError("Choose a PDF, Word or text file");
        if (file.size > 25 * 1024 * 1024) return jsonError("File too large (max 25 MB)", 413);
        const classId = form.get("classId");
        const subjectId = form.get("subjectId");
        const curriculum = classId || subjectId ? z.object({
          classId: z.string().regex(/^[a-f0-9]{24}$/i),
          subjectId: z.string().regex(/^[a-f0-9]{24}$/i),
          published: z.boolean(),
        }).safeParse({ classId, subjectId, published: form.get("published") === "true" }) : undefined;
        if (curriculum && !curriculum.success) return jsonError("Select both a class and a subject");
        const learnt = await assistantService.learnFile({ name: file.name, type: file.type, buf: Buffer.from(await file.arrayBuffer()) }, session!, { title: String(form.get("title") || "") || undefined, curriculum: curriculum?.data, audience: form.get("audience") === "all" ? "all" : "staff" });
        return jsonOk({ text: `Seekh liya ✔ "${learnt.title}" — ${learnt.pages} page(s), ${learnt.words.toLocaleString()} words. Ab is ke baare mein kuch bhi poochein.`, chips: ["documents list"], learnt }, 201);
      }
      const parsed = body.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const b = parsed.data;
      if ("publishCurriculum" in b) {
        if (!["admin", "teacher"].includes(session!.role)) return jsonError("Only an assigned teacher or administrator can publish curriculum sources", 403);
        return jsonOk(await assistantService.publishCurriculum(b.publishCurriculum, session!));
      }
      if ("saveChat" in b) return jsonOk(await assistantService.saveChat(b.saveChat as { id?: string; title: string; messages: unknown[] }, session!));
      if ("deleteChat" in b) return jsonOk(await assistantService.deleteChat(b.deleteChat, session!));
      if ("pullModel" in b) {
        if (session!.role !== "admin") return jsonError("Only the administrator can download the AI model", 403);
        return jsonOk(await assistantService.pullModel());
      }
      if ("testModel" in b) {
        if (session!.role !== "admin") return jsonError("Only the administrator can test the AI model", 403);
        return jsonOk(await assistantService.testModel());
      }
      if ("confirm" in b) return jsonOk(await assistantService.confirm(b.confirm, session!));
      if ("feedback" in b) return jsonOk(await assistantService.feedback(b.feedback.id, b.feedback.helpful, session!));
      if ("reset" in b) return jsonOk(assistantService.reset(session!));
      if ("removeDoc" in b) {
        if (session!.role !== "admin") return jsonError("Only the administrator can delete a learnt document", 403);
        return jsonOk(await assistantService.removeDocument(b.removeDoc));
      }
      return jsonOk(await assistantService.ask(b.text, session!));
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
