import { createHash } from "crypto";
import { dbConnect } from "@/backend/config/database";
import { MessageAttachment } from "@/backend/models/MessageAttachment";

export const runtime = "nodejs";

export async function GET(_: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return new Response("Not found", { status: 404 });
  try {
    await dbConnect();
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const doc = await MessageAttachment.findOne({ tokenHash, expiresAt: { $gt: new Date() } }).select("+data");
    if (!doc) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(doc.data), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(doc.data.length),
        "Content-Disposition": `inline; filename="${doc.filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch { return new Response("Unavailable", { status: 503 }); }
}
