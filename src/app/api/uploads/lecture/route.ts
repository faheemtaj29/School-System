import { NextRequest } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { requireAuth, jsonError, jsonOk, fromServiceError } from "@/backend/lib/http";
import { homeworkService } from "@/backend/services/homework.service";
import { randomUUID } from "crypto";

/** Study material files: documents, sheets, slides, images, media and archives. */
const MATERIAL_EXT = /\.(pdf|docx?|xlsx?|csv|pptx?|txt|rtf|odt|ods|odp|png|jpe?g|gif|webp|mp4|webm|mov|mp3|m4a|wav|zip)$/i;
/** Visual lesson media: charts, images, narration audio and short recordings. */
const VISUAL_EXT = /\.(png|jpe?g|gif|webp|avif|mp4|webm|mov|mp3|m4a|wav|ogg)$/i;

/**
 * Teachers/admins upload course material; students attach completed homework.
 * Files are stored privately under storage/uploads and served via /api/uploads/files/...
 */
export async function POST(req: NextRequest) {
  const { session, error } = await requireAuth();
  if (error) return error;
  try {
    const form = await req.formData();
    const kind = String(form.get("kind") || "");
    const isSubmission = kind === "submission";
    if (isSubmission ? session!.role !== "student" : !["admin", "teacher"].includes(session!.role)) {
      return jsonError(isSubmission ? "Only students can upload homework files" : "Only teachers and admins can upload course files", 403);
    }
    const homeworkId = String(form.get("homeworkId") || "");
    const studentId = isSubmission ? await homeworkService.submissionUploadOwner(homeworkId, session!) : "";
    const file = form.get("file");
    const material = kind === "material";
    const visual = kind === "visual";
    if (!(file instanceof File)) {
      return jsonError(visual ? "Choose a lesson image, audio or video file to upload" : material ? "Choose a file to upload" : "Choose a recording file to upload");
    }
    const limit = material || isSubmission || visual ? 50 : 200;
    if (file.size > limit * 1024 * 1024) {
      return jsonError(`File too large (max ${limit} MB)`);
    }
    if (material || isSubmission) {
      if (!MATERIAL_EXT.test(file.name)) {
        return jsonError("Upload a PDF, Word, Excel, PowerPoint, image, video, audio or zip file");
      }
    } else if (visual) {
      if (!VISUAL_EXT.test(file.name)) {
        return jsonError("Upload a PNG, JPG, WebP, GIF, MP4, WebM, MOV, MP3, M4A, WAV or OGG file");
      }
    } else {
      const allowed = /^(video|audio)\//i;
      if (!allowed.test(file.type) && !/\.(mp4|webm|mov|mp3|m4a|wav)$/i.test(file.name)) {
        return jsonError("Upload a video or audio recording (mp4, webm, mov, mp3…)");
      }
    }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-180) || "upload";
    const folderParts = isSubmission ? ["submissions", homeworkId, studentId] : [visual ? "visual-lessons" : material ? "materials" : "lectures"];
    const folder = folderParts.join("/");
    const dir = path.join(process.cwd(), "storage", "uploads", ...folderParts);
    await mkdir(dir, { recursive: true });
    const filename = `${Date.now()}-${randomUUID()}-${safeName}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(dir, filename), buffer);
    return jsonOk({ url: `/api/uploads/files/${folder}/${filename}`, name: file.name, size: file.size }, 201);
  } catch (e) {
    return fromServiceError(e);
  }
}
