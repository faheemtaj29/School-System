/**
 * Attendance sheets (upsert by class + calendar date).
 */
import { dbConnect } from "@/backend/config/database";
import { Attendance } from "@/backend/models/Attendance";
import { Student } from "@/backend/models/Student";
import { ClassModel } from "@/backend/models/Class";
import { ServiceError } from "@/backend/types";
import type { AttendanceInput } from "@/backend/validators/attendance.validator";
import type { IAttendance } from "@/backend/models/Attendance";

function calendarDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) throw new ServiceError("VALIDATION", "Invalid attendance date", 400);
    return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  }
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (date.getUTCFullYear() !== Number(match[1]) || date.getUTCMonth() !== Number(match[2]) - 1 || date.getUTCDate() !== Number(match[3])) {
    throw new ServiceError("VALIDATION", "Invalid attendance date", 400);
  }
  return date;
}

export const attendanceService = {
  async dailySummary(value: string, classIds?: string[]) {
    await dbConnect();
    const date = calendarDate(value);
    const next = new Date(date);
    next.setUTCDate(next.getUTCDate() + 1);
    const classFilter = classIds ? { _id: { $in: classIds } } : {};
    const attendanceFilter = classIds ? { classId: { $in: classIds } } : {};
    const [classes, sheets] = await Promise.all([
      ClassModel.find(classFilter).select("name section").sort({ name: 1, section: 1 }).lean(),
      Attendance.find({ ...attendanceFilter, date: { $gte: date, $lt: next } }).select("classId records.status").lean(),
    ]);
    const byClass = new Map<string, Pick<IAttendance["records"][number], "status">[]>(
      sheets.map(sheet => [String(sheet.classId), sheet.records]),
    );
    return classes.map(cls => {
      const records = byClass.get(String(cls._id));
      return {
        classId: String(cls._id), name: cls.name, section: cls.section,
        marked: Boolean(records), total: records?.length ?? 0,
        absent: records?.filter(record => record.status === "absent").length ?? 0,
      };
    });
  },

  async list(filters: { classId?: string | null; classIds?: string[]; date?: string | null; page?: number; pageSize?: number }) {
    await dbConnect();
    const query: Record<string, unknown> = {};
    if (filters.classId) query.classId = filters.classId;
    else if (filters.classIds) query.classId = { $in: filters.classIds };
    if (filters.date) {
      const d = calendarDate(filters.date);
      const next = new Date(d);
      next.setUTCDate(next.getUTCDate() + 1);
      query.date = { $gte: d, $lt: next };
    }

    const total = await Attendance.countDocuments(query);
    const pageSize = filters.pageSize || 50;
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(filters.page || 1, pageCount);
    const attendance = await Attendance.find(query)
      .populate("classId", "name section")
      .populate("records.studentId", "firstName lastName admissionNo rollNumber")
      .sort({ date: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean();
    return { attendance, pagination: { page, pageSize, total, pageCount } };
  },

  async upsert(data: AttendanceInput, takenBy?: string) {
    if (data.records.length === 0) {
      throw new ServiceError("VALIDATION", "An attendance sheet must include at least one student", 400);
    }
    await dbConnect();
    const cls = await ClassModel.findById(data.classId).select("_id").lean();
    if (!cls) throw new ServiceError("NOT_FOUND", "Class not found", 404);

    const studentIds = [...new Set(data.records.map((record) => record.studentId))];
    if (studentIds.length !== data.records.length) {
      throw new ServiceError("VALIDATION", "A student can appear only once on an attendance sheet", 400);
    }
    const date = calendarDate(data.date);
    const existing = await Attendance.findOne({ classId: data.classId, date }).lean<IAttendance>();
    const eligible = await Student.find({ classId: data.classId, status: "active" }).select("_id").lean();
    const eligibleIds = new Set(eligible.map(student => String(student._id)));
    const submittedIds = new Set(data.records.map(record => record.studentId));
    const submittedActiveIds = new Set([...submittedIds].filter(id => eligibleIds.has(id)));
    const previouslyMarkedActiveIds = new Set(
      (existing?.records || [])
        .map(record => String(record.studentId))
        .filter(id => eligibleIds.has(id))
    );
    const unmarkedActive = [...eligibleIds].filter(id =>
      !submittedActiveIds.has(id) && !previouslyMarkedActiveIds.has(id)
    );
    if (unmarkedActive.length) {
      throw new ServiceError("VALIDATION", "Mark attendance for every active student before saving", 400);
    }

    // Keep historical rows even if the learner has since left or changed class.
    const retained = (existing?.records || []).filter(record => !eligibleIds.has(String(record.studentId)));
    const retainedById = new Map(retained.map(record => [String(record.studentId), record]));
    for (const record of data.records) {
      if (eligibleIds.has(record.studentId)) continue;
      const previous = retainedById.get(record.studentId);
      if (!previous) {
        throw new ServiceError("VALIDATION", "New attendance can only be recorded for active students in this class", 400);
      }
      if (previous.status !== record.status || (previous.note || "") !== (record.note || "")) {
        throw new ServiceError("VALIDATION", "Historical attendance for inactive or transferred students is read-only", 409);
      }
    }
    return Attendance.findOneAndUpdate(
      { classId: data.classId, date },
      {
        classId: data.classId,
        date,
        records: [
          ...data.records.filter(record => eligibleIds.has(record.studentId)),
          ...(existing?.records || []).filter(record =>
            eligibleIds.has(String(record.studentId)) && !submittedIds.has(String(record.studentId))
          ),
          ...retained,
        ],
        takenBy: takenBy || undefined,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )
      .populate("classId", "name section")
      .populate("records.studentId", "firstName lastName admissionNo rollNumber");
  },
};
