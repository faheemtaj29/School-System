import { randomUUID } from "crypto";
import path from "path";
import { mkdir, readFile, writeFile } from "fs/promises";
import { z } from "zod";
import { dbConnect } from "@/backend/config/database";
import { requireAuth, jsonError, jsonOk, fromServiceError } from "@/backend/lib/http";
import { resolveTeacher } from "@/backend/lib/portal";
import { AcademicArtifact } from "@/backend/models/AcademicArtifact";
import { Student } from "@/backend/models/Student";
import type { SessionUser } from "@/backend/types";

const id = z.string().regex(/^[a-f0-9]{24}$/i);
const root = path.resolve(process.cwd(), "uploads", "checked-scripts");

async function assigned(session: SessionUser, classId: string, subjectId: string) {
  if (session.role === "admin") return true;
  const teacher = await resolveTeacher(session);
  return Boolean(teacher?.classes?.some((item: unknown) => String(item) === classId) && teacher.subjects?.some((item: unknown) => String(item) === subjectId));
}

export async function POST(req: Request) {
  const { session, error } = await requireAuth(["admin", "teacher"]);
  if (error) return error;
  try {
    const form = await req.formData();
    const parsed = z.object({ paperId: id, studentId: id, classId: id, subjectId: id }).safeParse(Object.fromEntries(["paperId", "studentId", "classId", "subjectId"].map((key) => [key, form.get(key)])));
    const file = form.get("file");
    if (!parsed.success || !(file instanceof File)) return jsonError("Choose a paper, student and checked PDF or image");
    if (file.size > 15 * 1024 * 1024) return jsonError("Checked script is too large (maximum 15 MB)", 413);
    const allowed = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
    if (!allowed.has(file.type)) return jsonError("Upload a PDF, JPG, PNG or WEBP checked script");
    await dbConnect();
    if (!await assigned(session!, parsed.data.classId, parsed.data.subjectId)) return jsonError("Class and subject are not assigned to you", 403);
    const paper = await AcademicArtifact.exists({ _id: parsed.data.paperId, ownerId: session!.id, kind: "paper", classId: parsed.data.classId, subjectId: parsed.data.subjectId });
    const student = await Student.exists({ _id: parsed.data.studentId, classId: parsed.data.classId });
    if (!paper || !student) return jsonError("Paper or student record not found", 404);
    const attempt = await AcademicArtifact.db.collection("academicPaperAttempts").findOne({ paperId: parsed.data.paperId, studentId: parsed.data.studentId });
    if (!attempt) return jsonError("Student submission not found", 404);
    await mkdir(root, { recursive: true });
    const extension = ({ "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string, string>)[file.type];
    const storedName = `${parsed.data.paperId}-${parsed.data.studentId}-${randomUUID()}.${extension}`;
    await writeFile(path.join(root, storedName), Buffer.from(await file.arrayBuffer()));
    const checkedScript = { name: file.name.slice(0, 180), storedName, mime: file.type, size: file.size, uploadedAt: new Date(), uploadedBy: session!.id };
    await AcademicArtifact.db.collection("academicPaperAttempts").updateOne({ paperId: parsed.data.paperId, studentId: parsed.data.studentId }, { $set: { checkedScript } });
    return jsonOk({ checkedScript: { name: checkedScript.name, size: checkedScript.size, uploadedAt: checkedScript.uploadedAt } });
  } catch (cause) { return fromServiceError(cause); }
}

export async function GET(req: Request) {
  const { session, error } = await requireAuth(["admin", "teacher"]);
  if (error) return error;
  try {
    const query = new URL(req.url).searchParams;
    const parsed = z.object({ paperId: id, studentId: id, classId: id, subjectId: id }).safeParse(Object.fromEntries(query));
    if (!parsed.success) return jsonError("Invalid checked script request");
    await dbConnect();
    if (!await assigned(session!, parsed.data.classId, parsed.data.subjectId)) return jsonError("Class and subject are not assigned to you", 403);
    const paper = await AcademicArtifact.exists({ _id: parsed.data.paperId, ownerId: session!.id, kind: "paper", classId: parsed.data.classId, subjectId: parsed.data.subjectId });
    if (!paper) return jsonError("Paper not found", 404);
    const attempt = await AcademicArtifact.db.collection<{ checkedScript?: { storedName: string; name: string; mime: string } }>("academicPaperAttempts").findOne({ paperId: parsed.data.paperId, studentId: parsed.data.studentId }, { projection: { checkedScript: 1 } });
    if (!attempt?.checkedScript) return jsonError("Checked script not found", 404);
    const stored = path.resolve(root, attempt.checkedScript.storedName);
    if (!stored.startsWith(root + path.sep)) return jsonError("Invalid file", 400);
    const buf = await readFile(stored);
    return new Response(new Uint8Array(buf), { headers: { "content-type": attempt.checkedScript.mime, "content-disposition": `inline; filename="${encodeURIComponent(attempt.checkedScript.name)}"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
  } catch (cause) { return fromServiceError(cause); }
}
