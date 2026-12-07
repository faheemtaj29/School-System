import { NextRequest, NextResponse } from "next/server";
import { createReadStream } from "fs";
import { realpath, stat } from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { requireAuth } from "@/backend/lib/http";
import { homeworkService } from "@/backend/services/homework.service";
import { resolveChildren, resolveStudent, resolveTeacher } from "@/backend/lib/portal";
import { dbConnect } from "@/backend/config/database";
import { Course, Enrollment, Lecture, Material, VisualLesson } from "@/backend/models/ELearning";
import type { SessionUser } from "@/backend/types";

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

async function canReadCourseFile(parts: string[], session: SessionUser) {
  if (!parts[1] || parts.length !== 2 || !["materials", "lectures"].includes(parts[0])) return false;
  await dbConnect();
  const url = `/api/uploads/files/${parts.join("/")}`;
  const resource = parts[0] === "materials"
    ? await Material.findOne({ url }).select("courseId").lean()
    : await Lecture.findOne({ recordingUrl: url }).select("courseId teacherId").lean();
  if (!resource) return false;
  if (session.role === "admin") return true;
  const course = await Course.findById(resource.courseId).select("teacherId").lean();
  if (!course) return false;
  if (session.role === "teacher") {
    const teacher = await resolveTeacher(session);
    if (!teacher) return false;
    return String(course.teacherId) === String(teacher._id) ||
      ("teacherId" in resource && String(resource.teacherId) === String(teacher._id));
  }
  const students = session.role === "student"
    ? [await resolveStudent(session)].filter(Boolean)
    : session.role === "parent"
      ? await resolveChildren(session)
      : [];
  if (!students.length) return false;
  return Boolean(await Enrollment.exists({
    courseId: resource.courseId,
    studentId: { $in: students.map((student) => student!._id) },
    status: { $in: ["active", "completed"] },
  }));
}

async function canReadVisualLessonFile(parts: string[], session: SessionUser) {
  if (parts[0] !== "visual-lessons" || parts.length !== 2) return false;
  await dbConnect();
  const url = `/api/uploads/files/${parts.join("/")}`;
  const lesson = await VisualLesson.findOne({ $or: [{ videoUrl: url }, { visualUrl: url }, { audioUrl: url }] })
    .select("classId subjectId status").lean<{ classId: unknown; subjectId: unknown; status: string } | null>();
  if (!lesson) return false;
  if (session.role === "admin") return true;
  if (session.role === "teacher") {
    const teacher = await resolveTeacher(session);
    return Boolean(
      teacher?.classes?.some((item: unknown) => String(item) === String(lesson.classId)) &&
      teacher.subjects?.some((item: unknown) => String(item) === String(lesson.subjectId)),
    );
  }
  if (lesson.status !== "published") return false;
  const students = session.role === "student"
    ? [await resolveStudent(session)].filter(Boolean)
    : session.role === "parent"
      ? await resolveChildren(session)
      : [];
  return students.some((student) => student && String(student.classId) === String(lesson.classId));
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { session, error } = await requireAuth();
  if (error) return error;
  const { path: raw } = await params;
  const parts = safeParts(raw || []);
  if (!parts) return NextResponse.json({ message: "Not found" }, { status: 404 });
  if (parts[0] === "submissions") {
    const url = `/api/uploads/files/${parts.join("/")}`;
    if (!(await homeworkService.canReadSubmissionFile(url, session!))) return NextResponse.json({ message: "Not found" }, { status: 404 });
  } else if (["materials", "lectures"].includes(parts[0])) {
    if (!(await canReadCourseFile(parts, session!))) return NextResponse.json({ message: "Not found" }, { status: 404 });
  } else if (parts[0] === "visual-lessons") {
    if (!(await canReadVisualLessonFile(parts, session!))) return NextResponse.json({ message: "Not found" }, { status: 404 });
  } else {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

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
