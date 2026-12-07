/**
 * Timetable / period schedule service.
 * One timetable per class per academic year.
 */
import { Types } from "mongoose";
import { dbConnect } from "@/backend/config/database";
import { Timetable, type ITimetableSlot, type Weekday } from "@/backend/models/Timetable";
import { TimetableSlot } from "@/backend/models/CampusModules";
import { ClassModel } from "@/backend/models/Class";
import { Subject } from "@/backend/models/Subject";
import { Teacher } from "@/backend/models/Teacher";
import { AcademicSession } from "@/backend/models/AcademicSession";
import { ServiceError } from "@/backend/types";

type SlotInput = Omit<ITimetableSlot, "_id">;

export type TimetableView = {
  _id: string;
  classId: string;
  className: string;
  section: string;
  academicYear: string;
  days: Weekday[];
  periodsPerDay: number;
  publishedAt?: string;
  slots: {
    _id: string;
    day: Weekday;
    period: number;
    startTime?: string;
    endTime?: string;
    subjectId?: string;
    subjectName?: string;
    teacherId?: string;
    teacherName?: string;
    room?: string;
    label?: string;
    isBreak?: boolean;
  }[];
};

export type ConflictWarning = { day: Weekday; period: number; teacherName: string; conflictClass: string };

export type TimetableAcademicYears = { academicYears: string[]; defaultAcademicYear: string };

export type LegacyTimetableAudit = {
  scanned: number;
  readyToImport: number;
  alreadyPresent: number;
  exactDuplicates: number;
  conflicts: number;
  unresolved: number;
  canonicalDuplicateSlots: number;
  examples: { className: string; academicYear?: string; day?: string; period?: number; issue: string }[];
};

export const timetableService = {
  /** Read-only reconciliation preview. It never changes or deletes either timetable collection. */
  async auditLegacy(): Promise<LegacyTimetableAudit> {
    await dbConnect();
    const [legacySlots, schedules] = await Promise.all([
      TimetableSlot.find().lean(),
      Timetable.find().select("classId academicYear branchCode slots").lean(),
    ]);
    const classIds = [...new Set(legacySlots.flatMap((slot) => slot.classId ? [String(slot.classId)] : []))]
      .filter((id) => Types.ObjectId.isValid(id)).map((id) => new Types.ObjectId(id));
    const classes = await ClassModel.find({ _id: { $in: classIds } }).select("name section academicYear branchCode").lean();
    const classById = new Map(classes.map((cls) => [String(cls._id), cls]));
    const canonicalByKey = new Map<string, { slot: ITimetableSlot; branchCode?: string }[]>();
    let canonicalDuplicateSlots = 0;
    for (const schedule of schedules) {
      for (const slot of schedule.slots) {
        const key = timetableKey(String(schedule.classId), schedule.academicYear, slot.day, slot.period);
        const items = canonicalByKey.get(key) || [];
        items.push({ slot, branchCode: schedule.branchCode });
        canonicalByKey.set(key, items);
      }
    }
    for (const items of canonicalByKey.values()) if (items.length > 1) canonicalDuplicateSlots += items.length - 1;

    const report: LegacyTimetableAudit = {
      scanned: legacySlots.length,
      readyToImport: 0,
      alreadyPresent: 0,
      exactDuplicates: 0,
      conflicts: 0,
      unresolved: 0,
      canonicalDuplicateSlots,
      examples: [],
    };
    const example = (className: string, issue: string, academicYear?: string, day?: string, period?: number) => {
      if (report.examples.length < 30) report.examples.push({ className, academicYear, day, period, issue });
    };
    const legacyByKey = new Map<string, typeof legacySlots[number]>();
    for (const slot of legacySlots) {
      const classId = slot.classId ? String(slot.classId) : "";
      const cls = classById.get(classId);
      const className = cls ? `${cls.name}${cls.section ? `-${cls.section}` : ""}` : classId ? "Missing class" : "Unassigned";
      const year = cls?.academicYear?.trim();
      const day = weekdayFromLegacy(slot.day);
      if (!cls || !year || !day || !Number.isInteger(slot.period) || slot.period < 1) {
        report.unresolved++;
        example(className, !cls ? "Class is missing" : !year ? "Class has no academic year" : !day ? "Day cannot be mapped" : "Period is invalid", year, slot.day, slot.period);
        continue;
      }
      const key = timetableKey(classId, year, day, slot.period);
      const canonicalMatches = canonicalByKey.get(key) || [];
      if (canonicalMatches.length > 1) {
        report.conflicts++;
        example(className, "Planner already has multiple slots at this period", year, day, slot.period);
        continue;
      }
      if (canonicalMatches.length === 1) {
        if (sameMappedSlot(slot, canonicalMatches[0].slot) && normalizeBranch(slot.branchCode) === normalizeBranch(canonicalMatches[0].branchCode)) {
          report.alreadyPresent++;
        } else {
          report.conflicts++;
          example(className, "Legacy and planner entries differ", year, day, slot.period);
        }
        continue;
      }
      if ((slot.kind && slot.kind !== "class") || slot.notes?.trim()) {
        report.conflicts++;
        example(className, "Planner cannot yet preserve this slot type or its notes", year, day, slot.period);
        continue;
      }
      const prior = legacyByKey.get(key);
      if (!prior) {
        legacyByKey.set(key, slot);
        report.readyToImport++;
      } else if (sameMappedSlot(slot, prior) && normalizeBranch(slot.branchCode) === normalizeBranch(prior.branchCode)) {
        report.exactDuplicates++;
        example(className, "Repeated legacy entry (exact match)", year, day, slot.period);
      } else {
        report.conflicts++;
        example(className, "Multiple different legacy entries share this period", year, day, slot.period);
      }
    }
    return report;
  },

  async academicYears(): Promise<TimetableAcademicYears> {
    await dbConnect();
    const [storedYears, activeSession] = await Promise.all([
      ClassModel.distinct("academicYear", { academicYear: { $type: "string", $ne: "" } }),
      AcademicSession.findOne({ status: "active" }).select("name").lean<{ name: string } | null>(),
    ]);
    const academicYears = [...new Set(storedYears.map((year) => String(year).trim()).filter(Boolean))].sort((a, b) => {
      const yearA = Number(a.match(/\d{4}/)?.[0] || 0);
      const yearB = Number(b.match(/\d{4}/)?.[0] || 0);
      return yearB - yearA || a.localeCompare(b);
    });
    const activeYear = activeSession?.name?.trim();
    return {
      academicYears,
      defaultAcademicYear: activeYear && academicYears.includes(activeYear) ? activeYear : academicYears[0] || "",
    };
  },

  async list(academicYear: string, branchCode?: string): Promise<TimetableView[]> {
    await dbConnect();
    const q: Record<string, unknown> = { academicYear };
    if (branchCode) q.branchCode = branchCode;
    const docs = await Timetable.find(q)
      .populate("classId", "name section")
      .populate("slots.subject", "name")
      .populate("slots.teacher", "firstName lastName")
      .lean();
    return docs.map(toView);
  },

  async getByClass(classId: string, academicYear: string): Promise<TimetableView | null> {
    await dbConnect();
    const doc = await Timetable.findOne({ classId, academicYear })
      .populate("classId", "name section")
      .populate("slots.subject", "name")
      .populate("slots.teacher", "firstName lastName")
      .lean();
    return doc ? toView(doc) : null;
  },

  async upsert(classId: string, academicYear: string, data: { days?: Weekday[]; periodsPerDay?: number; branchCode?: string }): Promise<TimetableView> {
    await dbConnect();
    const cls = await ClassModel.findById(classId).lean();
    if (!cls) throw new ServiceError("NOT_FOUND", "Class not found", 404);
    const tt = await Timetable.findOneAndUpdate(
      { classId, academicYear },
      { $setOnInsert: { classId, academicYear, slots: [] }, $set: { ...(data.days ? { days: data.days } : {}), ...(data.periodsPerDay ? { periodsPerDay: data.periodsPerDay } : {}), ...(data.branchCode ? { branchCode: data.branchCode } : {}) } },
      { upsert: true, new: true }
    )
      .populate("classId", "name section")
      .populate("slots.subject", "name")
      .populate("slots.teacher", "firstName lastName");
    return toView(tt.toObject());
  },

  async setSlot(classId: string, academicYear: string, slot: SlotInput): Promise<{ timetable: TimetableView; conflicts: ConflictWarning[] }> {
    await dbConnect();
    let tt = await Timetable.findOne({ classId, academicYear });
    if (!tt) {
      const cls = await ClassModel.findById(classId).lean();
      if (!cls) throw new ServiceError("NOT_FOUND", "Class not found", 404);
      tt = await Timetable.create({ classId, academicYear, slots: [] });
    }
    // Remove existing slot at same day+period then add new
    tt.slots = tt.slots.filter((s: ITimetableSlot) => !(s.day === slot.day && s.period === slot.period)) as typeof tt.slots;
    if (!slot.isBreak || slot.label) {
      tt.slots.push(slot as ITimetableSlot);
    }
    await tt.save();

    // Check teacher conflicts across other classes
    const conflicts: ConflictWarning[] = [];
    if (slot.teacher && !slot.isBreak) {
      const others = await Timetable.find({ classId: { $ne: classId }, academicYear })
        .populate("classId", "name section")
        .lean();
      for (const other of others) {
        const clash = other.slots.find((s: ITimetableSlot) => s.day === slot.day && s.period === slot.period && s.teacher?.toString() === slot.teacher?.toString());
        if (clash) {
          const teacher = await Teacher.findById(slot.teacher).select("firstName lastName").lean<{ firstName: string; lastName: string }>();
          const cls = other.classId as unknown as { name: string; section: string };
          conflicts.push({ day: slot.day, period: slot.period, teacherName: teacher ? `${teacher.firstName} ${teacher.lastName}` : "Teacher", conflictClass: `${cls.name} ${cls.section}` });
        }
      }
    }

    const populated = await Timetable.findById(tt._id)
      .populate("classId", "name section")
      .populate("slots.subject", "name")
      .populate("slots.teacher", "firstName lastName")
      .lean();
    return { timetable: toView(populated!), conflicts };
  },

  async clearSlot(classId: string, academicYear: string, day: Weekday, period: number): Promise<void> {
    await dbConnect();
    await Timetable.updateOne({ classId, academicYear }, { $pull: { slots: { day, period } } });
  },

  async publish(classId: string, academicYear: string): Promise<void> {
    await dbConnect();
    await Timetable.updateOne({ classId, academicYear }, { $set: { publishedAt: new Date() } });
  },

  /** Teacher's weekly view: all slots assigned to this teacher. */
  async teacherView(teacherId: string, academicYear: string): Promise<TimetableView[]> {
    await dbConnect();
    const docs = await Timetable.find({ academicYear, "slots.teacher": new Types.ObjectId(teacherId) })
      .populate("classId", "name section")
      .populate("slots.subject", "name")
      .populate("slots.teacher", "firstName lastName")
      .lean();
    // Return only the matching teacher's slots
    return docs.map((d) => toView({ ...d, slots: d.slots.filter((s: ITimetableSlot) => s.teacher?.toString() === teacherId) }));
  },

  async listClasses(academicYear: string): Promise<{ _id: string; name: string; section: string; hasTimetable: boolean }[]> {
    await dbConnect();
    const [classes, tts] = await Promise.all([
      ClassModel.find({ academicYear }).sort({ level: 1, name: 1, section: 1 }).select("name section").lean<{ _id: Types.ObjectId; name: string; section: string }[]>(),
      Timetable.find({ academicYear }).select("classId").lean<{ classId: Types.ObjectId }[]>(),
    ]);
    const hasSet = new Set(tts.map((t) => t.classId.toString()));
    return classes.map((c) => ({ _id: String(c._id), name: c.name, section: c.section, hasTimetable: hasSet.has(String(c._id)) }));
  },

  async subjectsAndTeachers() {
    await dbConnect();
    const [subjects, teachers] = await Promise.all([
      Subject.find({}).sort({ name: 1 }).select("name code").lean<{ _id: Types.ObjectId; name: string; code: string }[]>(),
      Teacher.find({ status: "active" }).sort({ firstName: 1 }).select("firstName lastName").lean<{ _id: Types.ObjectId; firstName: string; lastName: string }[]>(),
    ]);
    return {
      subjects: subjects.map((s) => ({ _id: String(s._id), name: s.name, code: s.code })),
      teachers: teachers.map((t) => ({ _id: String(t._id), name: `${t.firstName} ${t.lastName}` })),
    };
  },
};

function timetableKey(classId: string, year: string, day: Weekday, period: number) {
  return `${classId}:${year}:${day}:${period}`;
}

function weekdayFromLegacy(day: string): Weekday | null {
  const days: Record<string, Weekday> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };
  return days[day.toLowerCase()] || null;
}

function normalizeBranch(branch?: string) {
  return branch?.trim().toUpperCase() || "";
}

function sameMappedSlot(
  legacy: { startTime?: string; endTime?: string; subjectId?: Types.ObjectId; teacherId?: Types.ObjectId; room?: string; kind?: string; notes?: string },
  canonical: ITimetableSlot,
) {
  // The academic planner currently cannot represent legacy lab/exam/free types or notes.
  if ((legacy.kind && legacy.kind !== "class") || legacy.notes?.trim()) return false;
  return (legacy.startTime || "") === (canonical.startTime || "") &&
    (legacy.endTime || "") === (canonical.endTime || "") &&
    String(legacy.subjectId || "") === String(canonical.subject || "") &&
    String(legacy.teacherId || "") === String(canonical.teacher || "") &&
    (legacy.room || "").trim() === (canonical.room || "").trim();
}

function toView(doc: Record<string, unknown>): TimetableView {
  const cls = doc.classId as { _id?: unknown; name?: string; section?: string } | null;
  return {
    _id: String((doc._id as Types.ObjectId) || ""),
    classId: cls ? String(cls._id || doc.classId) : String(doc.classId),
    className: cls?.name || "",
    section: cls?.section || "",
    academicYear: doc.academicYear as string,
    days: (doc.days as Weekday[]) || ["Mon", "Tue", "Wed", "Thu", "Fri"],
    periodsPerDay: (doc.periodsPerDay as number) || 8,
    publishedAt: doc.publishedAt ? new Date(doc.publishedAt as string | Date).toISOString() : undefined,
    slots: ((doc.slots as Record<string, unknown>[]) || []).map((s) => {
      const subj = s.subject as { _id?: unknown; name?: string } | null;
      const tchr = s.teacher as { _id?: unknown; firstName?: string; lastName?: string } | null;
      return {
        _id: String(s._id || ""),
        day: s.day as Weekday,
        period: s.period as number,
        startTime: s.startTime as string | undefined,
        endTime: s.endTime as string | undefined,
        subjectId: subj ? String(subj._id || s.subject) : undefined,
        subjectName: subj?.name || undefined,
        teacherId: tchr ? String(tchr._id || s.teacher) : undefined,
        teacherName: tchr ? `${tchr.firstName || ""} ${tchr.lastName || ""}`.trim() : undefined,
        room: s.room as string | undefined,
        label: s.label as string | undefined,
        isBreak: s.isBreak as boolean | undefined,
      };
    }),
  };
}
