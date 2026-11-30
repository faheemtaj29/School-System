import { Types } from "mongoose";
import { dbConnect } from "@/backend/config/database";
import { Homework } from "@/backend/models/Homework";
import { ClassModel } from "@/backend/models/Class";
import { parseOptionalDate } from "@/backend/lib/http";
import { canAccessClass, resolveChildren } from "@/backend/lib/portal";
import { ServiceError, type SessionUser } from "@/backend/types";

export type HomeworkInput = {
  kind: "homework" | "diary";
  title: string;
  details?: string;
  classId: string;
  subjectId?: string | null;
  assignedDate?: string;
  dueDate?: string | null;
};

function validate(data: HomeworkInput) {
  if (!Types.ObjectId.isValid(data.classId)) throw new ServiceError("VALIDATION", "Select a class", 400);
  if (data.subjectId && !Types.ObjectId.isValid(data.subjectId)) {
    throw new ServiceError("VALIDATION", "Invalid subject", 400);
  }
  const assigned = parseOptionalDate(data.assignedDate) ?? new Date();
  const due = data.kind === "homework" ? parseOptionalDate(data.dueDate ?? undefined) : undefined;
  if (data.dueDate && data.kind === "homework" && !due) throw new ServiceError("VALIDATION", "Due date is invalid", 400);
  if (due && due.getTime() < new Date(assigned.toDateString()).getTime()) {
    throw new ServiceError("VALIDATION", "Due date cannot be before the day it is given", 400);
  }
  return { assigned, due };
}

export const homeworkService = {
  /**
   * Admins and teachers see every class (optionally filtered); a student or parent sees only
   * the classes their own (or their children's) records are in.
   */
  async list(
    filters: { classId?: string | null; kind?: string | null; from?: string | null; to?: string | null },
    session: SessionUser
  ) {
    await dbConnect();
    const query: Record<string, unknown> = {};
    if (filters.classId && Types.ObjectId.isValid(filters.classId)) query.classId = new Types.ObjectId(filters.classId);

    if (session.role === "student" || session.role === "parent") {
      const kids = await resolveChildren(session);
      const allowed = kids.map((k) => String(k.classId)).filter((id) => Types.ObjectId.isValid(id));
      if (!allowed.length) return [];
      if (filters.classId && !allowed.includes(filters.classId)) return [];
      if (!filters.classId) query.classId = { $in: allowed.map((id) => new Types.ObjectId(id)) };
    }
    if (filters.kind === "homework" || filters.kind === "diary") query.kind = filters.kind;
    const from = parseOptionalDate(filters.from ?? undefined);
    const to = parseOptionalDate(filters.to ?? undefined);
    if (from || to) {
      const range: Record<string, Date> = {};
      if (from) range.$gte = from;
      if (to) range.$lt = new Date(to.getTime() + 86_400_000);
      query.assignedDate = range;
    }
    return Homework.find(query)
      .populate("classId", "name section")
      .populate("subjectId", "name")
      .sort({ assignedDate: -1, createdAt: -1 })
      .limit(300)
      .lean();
  },

  async create(data: HomeworkInput, actor: SessionUser) {
    await dbConnect();
    const { assigned, due } = validate(data);
    if (!(await ClassModel.exists({ _id: data.classId }))) throw new ServiceError("NOT_FOUND", "Class not found", 404);
    if (actor.role === "teacher" && !(await canAccessClass(actor, data.classId))) {
      throw new ServiceError("FORBIDDEN", "You are not assigned to this class", 403);
    }
    return Homework.create({
      kind: data.kind,
      title: data.title,
      details: data.details || undefined,
      classId: data.classId,
      subjectId: data.subjectId || undefined,
      assignedDate: assigned,
      dueDate: due,
      createdBy: Types.ObjectId.isValid(actor.id) ? actor.id : undefined,
      createdByName: actor.name,
    });
  },

  /** Admins can change any entry; a teacher only the ones they posted. */
  async update(id: string, data: HomeworkInput, actor: SessionUser) {
    await dbConnect();
    const existing = await Homework.findById(id);
    if (!existing) throw new ServiceError("NOT_FOUND", "Entry not found", 404);
    this.assertOwner(existing, actor);
    const { assigned, due } = validate(data);
    if (actor.role === "teacher" && !(await canAccessClass(actor, data.classId))) {
      throw new ServiceError("FORBIDDEN", "You are not assigned to this class", 403);
    }
    existing.set({
      kind: data.kind,
      title: data.title,
      details: data.details || undefined,
      classId: data.classId,
      subjectId: data.subjectId || undefined,
      assignedDate: assigned,
      dueDate: due,
    });
    await existing.save();
    return existing;
  },

  async remove(id: string, actor: SessionUser) {
    await dbConnect();
    const existing = await Homework.findById(id);
    if (!existing) throw new ServiceError("NOT_FOUND", "Entry not found", 404);
    this.assertOwner(existing, actor);
    await existing.deleteOne();
    return { ok: true };
  },

  assertOwner(entry: { createdBy?: unknown }, actor: SessionUser) {
    if (actor.role === "admin") return;
    if (!entry.createdBy || String(entry.createdBy) !== actor.id) {
      throw new ServiceError("FORBIDDEN", "You can only change entries you posted", 403);
    }
  },
};
