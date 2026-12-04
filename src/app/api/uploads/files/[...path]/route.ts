import { NextRequest, NextResponse } from "next/server";
import { createReadStream } from "fs";
import { realpath, stat } from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { requireAuth } from "@/backend/lib/http";

export const runtime = "nodejs";

const TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".csv": "text/csv",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".txt": "text/plain; charset=utf-8",
  ".rtf": "application/rtf",
  ".odt": "application/vnd.oasis.opendocument.text",
  ".ods": "application/vnd.oasis.opendocument.spreadsheet",
  ".odp": "application/vnd.oasis.opendocument.presentation",
  ".zip": "application/zip",
};

function safeParts(parts: string[]) {
  if (!parts?.length) return null;
  for (const p of parts) {
    if (!p || p === "." || p === ".." || /[\\/:\0]/.test(p)) return null;
  }
  return parts;
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { error } = await requireAuth();
  if (error) return error;
  const { path: raw } = await params;
  const parts = safeParts(raw || []);
  if (!parts) return NextResponse.json({ message: "Not found" }, { status: 404 });

  const bases = [
    path.join(process.cwd(), "storage", "uploads"),
    path.join(process.cwd(), "public", "uploads"), // legacy public files
  ];

  for (const base of bases) {
    try {
      const root = await realpath(base);
      const full = await realpath(path.join(root, ...parts));
      const relative = path.relative(root, full);
      if (!relative || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) continue;
      const s = await stat(full);
      if (!s.isFile()) continue;
      const ext = path.extname(full).toLowerCase();
      const stream = createReadStream(full);
      return new NextResponse(Readable.toWeb(stream) as unknown as BodyInit, {
        headers: {
          "Content-Type": TYPES[ext] || "application/octet-stream",
          "Content-Length": String(s.size),
          "Cache-Control": "private, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      // try next base
    }
  }

  return NextResponse.json({ message: "Not found" }, { status: 404 });
}
