/**
 * Resolve linked Teacher / Student / Staff records for the signed-in user.
 */
import { Teacher } from "@/backend/models/Teacher";
import { Student } from "@/backend/models/Student";
import { Staff } from "@/backend/models/Staff";
import { ClassModel } from "@/backend/models/Class";
import type { SessionUser } from "@/backend/types";

export async function resolveTeacher(session: SessionUser) {
  const linked = await Teacher.findOne({ user: session.id }).lean();
  if (linked) return linked;

  // Legacy fallback only for records not explicitly linked to another account.
  return Teacher.findOne({
    email: session.email.toLowerCase(),
    $or: [{ user: { $exists: false } }, { user: null }],
  }).lean();
}

export async function resolveStudent(session: SessionUser) {
  const linked = await Student.findOne({ user: session.id }).lean();
  if (linked) return linked;

  // Legacy fallback only for records not explicitly linked to another account.
  return Student.findOne({
    email: session.email.toLowerCase(),
    $or: [{ user: { $exists: false } }, { user: null }],
  }).lean();
}

export async function resolveStaff(session: SessionUser) {
  const linked = await Staff.findOne({ user: session.id }).lean();
  if (linked) return linked;

  // Legacy fallback only for records not explicitly linked to another account.
  return Staff.findOne({
    email: session.email.toLowerCase(),
    $or: [{ user: { $exists: false } }, { user: null }],
  }).lean();
}

/**
 * Students a student/parent login may see: a student sees themself; a parent sees every
 * child linked to their login (parentUser), falling back to an older direct link.
 */
export async function resolveChildren(session: SessionUser) {
  if (session.role === "student") {
    const me = await resolveStudent(session);
    return me ? [me] : [];
  }
  if (session.role === "parent") {
    const kids = await Student.find({ parentUser: session.id }).sort({ firstName: 1 }).lean();
    if (kids.length) return kids;
    const legacy = await resolveStudent(session);
    return legacy ? [legacy] : [];
  }
  return [];
}

/** Office/admin staff may see any student; teachers only their assigned classes. */
export async function canSeeStudent(session: SessionUser, studentId: string) {
  if (session.role === "admin" || session.role === "staff") return true;
  if (session.role === "teacher") {
    const teacher = await resolveTeacher(session);
    if (!teacher) return false;
    const student = await Student.findById(studentId).select("classId").lean();
    if (!student?.classId) return false;
    if ((teacher.classes || []).some((id: unknown) => String(id) === String(student.classId))) return true;
    return Boolean(await ClassModel.exists({ _id: student.classId, classTeacher: teacher._id }));
  }
  const kids = await resolveChildren(session);
  return kids.some((k) => String(k._id) === String(studentId));
}

/** Teachers may act only on classes they teach or are assigned to. */
export async function canAccessClass(session: { role: string; id: string; email: string }, classId: string) {
  if (session.role === "admin") return true;
  if (session.role !== "teacher") return false;
  const teacher = await resolveTeacher(session as SessionUser);
  if (!teacher) return false;
  if ((teacher.classes || []).some((id: unknown) => String(id) === classId)) return true;
  return Boolean(await ClassModel.exists({ _id: classId, classTeacher: teacher._id }));
}
