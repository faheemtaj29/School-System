/**
 * Chat HTTP — public (website visitors, no login, rate limited) and staff (live chat inbox).
 */
import { z } from "zod";
import { firstZodError, fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { hitRateLimit } from "@/backend/lib/rateLimit";
import { chatService } from "@/backend/services/chat.service";

type Ctx = { params: Promise<{ id: string }> };

const startSchema = z.object({
  action: z.literal("start"),
  name: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  text: z.string().trim().min(1, "Type your message").max(500),
});
const sendSchema = z.object({ action: z.literal("send"), token: z.string().min(20).max(80), text: z.string().trim().min(1).max(500) });
const visitorSchema = z.discriminatedUnion("action", [startSchema, sendSchema]);

function ip(req: Request) {
  return (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
}

export const chatController = {
  /** GET /api/public/chat?info=1 → WhatsApp link + school name · ?token=… → the conversation so far. */
  async publicGet(req: Request) {
    try {
      const p = new URL(req.url).searchParams;
      const token = p.get("token");
      if (token) {
        if (!hitRateLimit(`chat-poll:${token.slice(0, 12)}`, 60, 60_000).allowed) return jsonError("Please slow down", 429);
        return jsonOk(await chatService.visitorPoll(token));
      }
      return jsonOk(await chatService.info());
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async publicPost(req: Request) {
    try {
      if (!hitRateLimit(`chat:${ip(req)}`, 40, 10 * 60_000).allowed) return jsonError("Too many messages — please try again in a few minutes", 429);
      const parsed = visitorSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      if (parsed.data.action === "start") {
        if (!hitRateLimit(`chat-new:${ip(req)}`, 6, 60 * 60_000).allowed) return jsonError("Too many chats started — please try again later", 429);
        return jsonOk(await chatService.start({ name: parsed.data.name || "", phone: parsed.data.phone, text: parsed.data.text }), 201);
      }
      return jsonOk(await chatService.visitorSend(parsed.data.token, parsed.data.text));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async staffGet(req: Request) {
    const { error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const p = new URL(req.url).searchParams;
      const id = p.get("id");
      if (id) return jsonOk({ thread: await chatService.get(id) });
      if (p.get("count")) return jsonOk({ waiting: await chatService.waiting() });
      return jsonOk({ threads: await chatService.list(p.get("status")) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async staffReply(req: Request) {
    const { session, error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const parsed = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i), text: z.string().trim().min(1).max(1000) }).safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ thread: await chatService.agentReply(parsed.data.id, parsed.data.text, session!) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async staffStatus(req: Request, ctx: Ctx) {
    const { error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const parsed = z.object({ status: z.enum(["closed", "bot", "waiting"]) }).safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(await chatService.setStatus(id, parsed.data.status));
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
