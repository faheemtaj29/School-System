/**
 * "Send this document" — turns one of the app's print pages into a PDF and downloads it, emails
 * it, or sends it on WhatsApp together with the message text.
 */
import { createHash, randomBytes } from "crypto";
import { z } from "zod";
import { dbConnect } from "@/backend/config/database";
import { firstZodError, fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { isPrintPath, renderPdf } from "@/backend/lib/pdf";
import { mailReady, sendMail } from "@/backend/lib/mailer";
import { MessageAttachment } from "@/backend/models/MessageAttachment";
import { messagingService } from "@/backend/services/messaging.service";

const schema = z.object({
  path: z.string().max(600),
  filename: z.string().trim().max(100).optional(),
  channel: z.enum(["download", "email", "whatsapp"]),
  to: z.string().trim().max(160).optional(),
  subject: z.string().trim().max(160).optional(),
  text: z.string().trim().max(1500).optional(),
});

export const documentSendController = {
  async send(req: Request) {
    const { session, error } = await requireAuth(["admin", "staff", "teacher"]);
    if (error) return error;
    try {
      const parsed = schema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const { path, channel, to, subject, text } = parsed.data;
      if (!isPrintPath(path)) return jsonError("This page cannot be sent as a PDF");
      if (channel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to || "")) return jsonError("Enter a valid email address");
      if (channel === "email" && !mailReady()) return jsonError("Email is not set up yet. Add SMTP_HOST, SMTP_USER and SMTP_PASS to .env.local and restart the server.");
      if (channel === "whatsapp" && !String(to || "").replace(/\D/g, "")) return jsonError("Enter the WhatsApp number");

      const origin = new URL(req.url);
      const internal = process.env.INTERNAL_BASE_URL || `http://127.0.0.1:${origin.port || (origin.protocol === "https:" ? 443 : 80)}`;
      const pdf = await renderPdf(path, req.headers.get("cookie") || "", internal);
      const filename = (parsed.data.filename || "document").replace(/[^a-zA-Z0-9._ -]/g, "_").replace(/\.pdf$/i, "") + ".pdf";

      if (channel === "download") {
        return new Response(new Uint8Array(pdf), {
          headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}"` },
        });
      }
      if (channel === "email") {
        await sendMail({
          to: to!,
          subject: subject || filename.replace(/\.pdf$/, ""),
          text: text || "Please find the document attached.",
          attachment: { filename, content: pdf },
        });
        return jsonOk({ sent: true, channel });
      }
      // WhatsApp: keep the PDF for 48 hours behind an unguessable link, then send text + PDF.
      await dbConnect();
      const token = randomBytes(32).toString("base64url");
      await MessageAttachment.create({
        tokenHash: createHash("sha256").update(token).digest("hex"),
        filename,
        data: pdf,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      });
      const result = await messagingService.sendDocument(to, text || "Please find the document.", token);
      void session;
      return jsonOk({ channel, ...result });
    } catch (e) {
      if (e instanceof Error && !("code" in e)) {
        // Raw messages can contain server paths and internal details — log, don't echo.
        console.error("Document send failed:", e);
        return jsonError("The document could not be prepared or sent. Please try again.", 500);
      }
      return fromServiceError(e);
    }
  },
};
