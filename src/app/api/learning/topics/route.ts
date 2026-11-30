import { dbConnect } from "@/backend/config/database";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { resolveTeacher } from "@/backend/lib/portal";
import { Syllabus, type ISyllabus } from "@/backend/models/ELearning";

const validId = (value: string | null) => Boolean(value && /^[a-f\d]{24}$/i.test(value));

/** Returns only the selected class/subject's approved curriculum units and topics. */
export async function GET(req: Request) {
  const { session, error } = await requireAuth(["admin", "teacher"]);
  if (error) return error;
  const query = new URL(req.url).searchParams;
  const classId = query.get("classId"); const subjectId = query.get("subjectId");
  if (!validId(classId) || !validId(subjectId)) return jsonError("Choose class and subject");
  try {
    await dbConnect();
    if (session!.role === "teacher") {
      const teacher = await resolveTeacher(session!);
      if (!teacher?.classes?.some((item: unknown) => String(item) === classId) || !teacher.subjects?.some((item: unknown) => String(item) === subjectId)) return jsonError("Class and subject are not assigned to you", 403);
    }
    const syllabus = await Syllabus.findOne({ classId, subjectId }).sort({ updatedAt: -1 }).select("title units published updatedAt").lean<Pick<ISyllabus, "title" | "units" | "published" | "updatedAt"> | null>();
    return jsonOk({ syllabus: syllabus ? { title: syllabus.title, published: Boolean(syllabus.published), updatedAt: syllabus.updatedAt, units: syllabus.units.map((unit) => ({ no: unit.no, title: unit.title, topics: unit.topics || [] })) } : null });
  } catch (cause) { return fromServiceError(cause); }
}
