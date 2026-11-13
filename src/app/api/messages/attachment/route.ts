import { randomBytes, createHash } from "crypto";
import { dbConnect } from "@/backend/config/database";
import { requireAuth, jsonError, jsonOk, fromServiceError } from "@/backend/lib/http";
import { MessageAttachment } from "@/backend/models/MessageAttachment";

export const runtime = "nodejs";
const MAX_PDF_BYTES = 5 * 1024 * 1024;

export async function POST(req: Request) {
  const { error } = await requireAuth(["admin", "staff"]);
  if (error) return error;
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return jsonError("Choose a PDF file");
    if (!file.size || file.size > MAX_PDF_BYTES) return jsonError("PDF must be 5 MB or smaller");
    if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) return jsonError("Only PDF files are accepted");
    const data = Buffer.from(await file.arrayBuffer());
    if (data.subarray(0, 5).toString("ascii") !== "%PDF-") return jsonError("Invalid PDF file");
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const filename = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || "school-document.pdf";
    await dbConnect();
    await MessageAttachment.create({ tokenHash, filename, data, expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) });
    return jsonOk({ token, filename, expiresInHours: 48 }, 201);
  } catch (cause) { return fromServiceError(cause); }
}
