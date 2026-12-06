/**
 * Student CRUD, class filter and automatic promotion of passed learners.
 */
import { dbConnect } from "@/backend/config/database";
import { DISCOUNT_DEFAULTS } from "@/backend/lib/feeMath";
import { Types } from "mongoose";
import { Student } from "@/backend/models/Student";
import { ClassModel } from "@/backend/models/Class";
import { Settings } from "@/backend/models/Settings";
import { AccountingCounter } from "@/backend/models/Accounting";
import { parseOptionalDate } from "@/backend/lib/http";
import { ServiceError } from "@/backend/types";
import type { IssueTcInput, PromoteAllInput, PromoteInput, StudentInput, StudentUpdateInput } from "@/backend/validators/student.validator";
import { cascadeService } from "@/backend/services/cascade.service";
import { reportsService } from "@/backend/services/reports.service";
import { numberingService } from "@/backend/services/numbering.service";
import { setupRevision } from "@/backend/lib/setupHistory";

type HistoryActor = { name?: string };

async function placementSnapshot(
  student: {
    classId?: string | Types.ObjectId | null;
    admissionNo: string;
    firstName: string;
    lastName?: string;
    rollNumber?: string;
    branchCode?: string;
    status?: string;
  }
) {
  const classId = student.classId ? String(student.classId) : "";
  const cls = classId ? await ClassModel.findById(classId).select("name section academicYear").lean() : null;
  return {
    admissionNo: student.admissionNo,
    studentName: `${student.firstName} ${student.lastName || ""}`.trim(),
    classId,
    classLabel: cls ? `${cls.name}${cls.section ? `-${cls.section}` : ""} · ${cls.academicYear}` : classId || "External learner",
    rollNumber: student.rollNumber || "",
    branchCode: student.branchCode || "",
    status: student.status || "active",
  };
}

/** Default fee concessions — used when percent is left blank on the form. */
export { DISCOUNT_DEFAULTS };

function resolveDiscount(data: StudentInput) {
  const type = data.discountType || "none";
  const percent =
    data.discountPercent != null && data.discountPercent > 0
      ? data.discountPercent
      : DISCOUNT_DEFAULTS[type] ?? 0;
  return {
    discountType: type,
    discountPercent: type === "none" ? 0 : percent,
    linkedTeacherId:
      type === "teacher_child" || type === "staff_child"
        ? data.linkedTeacherId || undefined
        : undefined,
  };
}

function toPayload(data: StudentInput) {
  const discount = resolveDiscount(data);
  const studentData = { ...data };
  delete studentData.rollNumberMode;
  return {
    ...studentData,
    ...discount,
    email: data.email || undefined,
    parentEmail: data.parentEmail || undefined,
    gender: data.gender || undefined,
    branchCode: data.branchCode ? data.branchCode.toUpperCase() : undefined,
    dateOfBirth: parseOptionalDate(data.dateOfBirth),
    admissionDate: parseOptionalDate(data.admissionDate) ?? new Date(),
  };
}

function numericRollNumber(value: unknown) {
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return 0;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : 0;
}

async function rollNumberSequence(classId: string, allocate: boolean) {
  if (!Types.ObjectId.isValid(classId)) throw new ServiceError("VALIDATION", "Choose a valid class before generating a roll number", 400);
  await dbConnect();
  if (!await ClassModel.exists({ _id: classId })) throw new ServiceError("VALIDATION", "Choose an existing class before generating a roll number", 400);

  const students = await Student.find({ classId }).select("rollNumber").lean();
  const highestExisting = students.reduce((highest, student) => Math.max(highest, numericRollNumber(student.rollNumber)), 0);
  const counterId = `STUDENT_ROLL:${classId}`;
  const existingCounter = await AccountingCounter.findById(counterId).lean();
  const current = Math.max(highestExisting, existingCounter?.seq || 0);
  if (!allocate) return String(current + 1);

  // Seed from existing class rolls, then use Mongo's atomic increment so two
  // simultaneous admissions cannot receive the same automatically generated number.
  await AccountingCounter.updateOne({ _id: counterId }, { $max: { seq: highestExisting } }, { upsert: true, setDefaultsOnInsert: true });
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const counter = await AccountingCounter.findByIdAndUpdate(
      counterId,
      { $inc: { seq: 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    if (!counter) throw new ServiceError("CONFLICT", "Could not allocate a roll number. Retry the admission.", 409);
    const candidate = String(counter.seq);
    if (!await Student.exists({ classId, rollNumber: candidate })) return candidate;
  }
  throw new ServiceError("CONFLICT", "Could not find a free roll number for this class. Review the class register.", 409);
}

const populate = [
  { path: "classId", select: "name section academicYear level stream branchCode" },
  { path: "linkedTeacherId", select: "firstName lastName employeeId" },
];

export const studentService = {
  async lifecycle(id: string, input: { action: "strike-off" | "readmit"; reason: string; effectiveDate: string; classId?: string; requestId: string }, actor: { id: string; name: string }) {
    await dbConnect();
    if (!Types.ObjectId.isValid(id)) throw new ServiceError("VALIDATION", "Invalid student ID", 400);
    const existing = await Student.findById(id).lean();
    if (!existing) throw new ServiceError("NOT_FOUND", "Student not found", 404);
    if (!existing.classId || existing.learnerType === "external") throw new ServiceError("VALIDATION", "External learners do not use school class lifecycle actions", 400);
    const expected = input.action === "strike-off" ? "active" : "inactive";
    const status = input.action === "strike-off" ? "inactive" : "active";
    if (existing.status !== expected) throw new ServiceError("CONFLICT", `Only ${expected} students can use this action`, 409);
    const targetClass = input.action === "readmit" ? input.classId || String(existing.classId) : String(existing.classId);
    const placement = await ClassModel.findById(targetClass).lean();
    if (!placement) throw new ServiceError("VALIDATION", "Choose an existing class", 400);
    const before = await placementSnapshot(existing);
    const after = await placementSnapshot({ ...existing, status, classId: targetClass, branchCode: placement.branchCode || existing.branchCode });
    const updated = await Student.findOneAndUpdate({
      _id: id, status: expected, updatedAt: existing.updatedAt,
      "setupHistory.snapshot.requestId": { $ne: input.requestId },
    }, {
      $set: { status, classId: targetClass, branchCode: placement.branchCode || existing.branchCode },
      $push: { setupHistory: setupRevision(input.action === "strike-off" ? "Student struck off" : "Student readmitted", { before, after, reason: input.reason, effectiveDate: input.effectiveDate, requestId: input.requestId, actorId: actor.id }, actor.name) },
    }, { new: true, runValidators: true }).populate(populate);
    if (!updated) throw new ServiceError("CONFLICT", "Student changed or this request was already processed. Refresh before trying again.", 409);
    return updated;
  },
  async list(classId?: string | null, branchCode?: string | null) {
    await dbConnect();
    const filter: Record<string, unknown> = { learnerType: { $ne: "external" } };
    if (classId) filter.classId = classId;
    if (branchCode) filter.branchCode = branchCode.toUpperCase();
    return Student.find(filter).populate(populate).sort({ firstName: 1 }).lean();
  },

  async getById(id: string) {
    await dbConnect();
    const item = await Student.findById(id).populate(populate).lean();
    if (!item) throw new ServiceError("NOT_FOUND", "Student not found", 404);
    return item;
  },

  async peekNextRollNumber(classId: string) {
    return rollNumberSequence(classId, false);
  },

  async create(data: StudentInput, actor?: HistoryActor) {
    await dbConnect();
    const modes = await numberingService.idModes();
    const admissionNo = await numberingService.resolveCode({
      kind: "student",
      provided: data.admissionNo,
      mode: modes.studentIdMode,
      branch: data.branchCode,
      label: "Admission No.",
    });
    const exists = await Student.findOne({ admissionNo }).lean();
    if (exists) {
      throw new ServiceError("VALIDATION", `Admission No. ${admissionNo} already exists`, 409);
    }
    const rollNumberMode = data.rollNumberMode || (data.rollNumber?.trim() ? "manual" : "auto");
    const rollNumber = rollNumberMode === "auto" ? await rollNumberSequence(data.classId, true) : data.rollNumber?.trim();
    if (!rollNumber) throw new ServiceError("VALIDATION", "Roll Number is required when roll numbering is set to Manual", 400);
    if (await Student.exists({ classId: data.classId, rollNumber })) {
      throw new ServiceError("VALIDATION", `Roll Number ${rollNumber} already exists in this class`, 409);
    }
    const payload = { ...toPayload(data), admissionNo, rollNumber };
    const setup = await placementSnapshot(payload);
    const item = await Student.create({
      ...payload,
      setupHistory: [setupRevision(`Enrolled in ${setup.classLabel}`, setup, actor?.name)],
    });
    return Student.findById(item._id).populate(populate).lean();
  },

  async update(id: string, data: StudentUpdateInput, actor?: HistoryActor) {
    await dbConnect();
    const existing = await Student.findById(id)
      .select("admissionNo firstName lastName classId rollNumber branchCode status updatedAt")
      .lean();
    if (!existing) throw new ServiceError("NOT_FOUND", "Student not found", 404);
    if (data.status !== undefined && data.status !== existing.status) {
      throw new ServiceError("CONFLICT", "Enrollment status cannot be changed in Edit. Refresh and use Strike off, Readmit, or the promotion workflow.", 409);
    }
    const requestedRollNumber = data.rollNumber?.trim();
    if (requestedRollNumber && await Student.exists({ _id: { $ne: id }, classId: data.classId, rollNumber: requestedRollNumber })) {
      throw new ServiceError("VALIDATION", `Roll Number ${requestedRollNumber} already exists in this class`, 409);
    }
    const payload: Record<string, unknown> = {
      ...toPayload({ ...data, status: existing.status }),
      admissionDate: parseOptionalDate(data.admissionDate),
    };
    // The lifecycle workflows own status; a stale details form cannot overwrite it.
    delete payload.status;
    const placementChanged =
      String(existing.classId) !== data.classId ||
      (existing.rollNumber || "") !== (data.rollNumber || "") ||
      (existing.branchCode || "") !== (data.branchCode || "");
    const update: Record<string, unknown> = { $set: payload };
    const cleared: Record<string, 1> = {};
    for (const key of ["email", "parentEmail", "gender", "branchCode", "dateOfBirth", "admissionDate"] as const) {
      if (data[key] !== "") continue;
      delete payload[key];
      cleared[key] = 1;
    }
    if (!payload.linkedTeacherId && (
      data.linkedTeacherId === null || data.linkedTeacherId === "" ||
      (data.discountType !== "teacher_child" && data.discountType !== "staff_child")
    )) {
      delete payload.linkedTeacherId;
      cleared.linkedTeacherId = 1;
    }
    if (Object.keys(cleared).length) update.$unset = cleared;
    if (placementChanged) {
      const before = await placementSnapshot(existing);
      const after = await placementSnapshot({
        ...existing,
        classId: data.classId,
        rollNumber: data.rollNumber,
        branchCode: data.branchCode || undefined,
        status: existing.status,
      });
      update.$push = {
        setupHistory: setupRevision(
          `Enrollment updated: ${before.classLabel} → ${after.classLabel}`,
          { before, after },
          actor?.name
        ),
      };
    }
    const item = await Student.findOneAndUpdate({ _id: id, updatedAt: existing.updatedAt }, update, { new: true, runValidators: true }).populate(populate);
    if (!item) throw new ServiceError("CONFLICT", "Student changed while saving. Refresh before trying again.", 409);
    return item;
  },

  async setupHistory(id: string) {
    await dbConnect();
    const item = await Student.findById(id).select("+setupHistory").lean();
    if (!item) throw new ServiceError("NOT_FOUND", "Student not found", 404);
    return item.setupHistory || [];
  },

  /** Removes the student and everything linked to them (see cascadeService). */
  async remove(id: string) {
    return cascadeService.removeStudent(id);
  },

  /**
   * Promotes every student who passed the selected exams to the next class
   * on the curriculum ladder (matched by level + stream). Failures stay put;
   * students already at the top of the ladder are marked graduated.
   */
  async promotePassed(input: PromoteInput, actor?: HistoryActor) {
    await dbConnect();
    const fromClass = await ClassModel.findById(input.classId).lean();
    if (!fromClass) throw new ServiceError("NOT_FOUND", "Class not found", 404);

    const cards = await reportsService.resultCards(input.classId, input.examType);
    const settings = await Settings.findOne().select("passPercent").lean();
    const passMark = input.passMark ?? settings?.passPercent ?? 40;

    const nextQuery: Record<string, unknown> = {
      level: (fromClass.level || 0) + 1,
    };
    if (fromClass.stream) nextQuery.stream = fromClass.stream;
    if (fromClass.branchCode) nextQuery.branchCode = fromClass.branchCode;

    let nextClass = await ClassModel.findOne(nextQuery).sort({ name: 1, section: 1 }).lean();
    if (!nextClass && fromClass.stream) {
      nextClass = await ClassModel.findOne({
        level: (fromClass.level || 0) + 1,
        stream: fromClass.stream,
      })
        .sort({ name: 1, section: 1 })
        .lean();
    }

    const promoted: { studentId: string; name: string; to: string }[] = [];
    const held: { studentId: string; name: string; percentage: number }[] = [];
    const graduated: { studentId: string; name: string }[] = [];

    for (const card of cards.cards) {
      const passed = card.percentage >= passMark && card.result === "PASS";
      if (!passed) {
        held.push({
          studentId: card.student._id,
          name: card.student.name,
          percentage: card.percentage,
        });
        continue;
      }

      if (!nextClass) {
        if (!input.dryRun) {
          await Student.findByIdAndUpdate(card.student._id, {
            $set: { status: "graduated" },
            $push: {
              setupHistory: setupRevision(
                `Graduated from ${fromClass.name}-${fromClass.section}`,
                {
                  studentName: card.student.name,
                  admissionNo: card.student.admissionNo,
                  fromClass: `${fromClass.name}-${fromClass.section}`,
                  status: "graduated",
                },
                actor?.name
              ),
            },
          });
        }
        graduated.push({ studentId: card.student._id, name: card.student.name });
        continue;
      }

      if (!input.dryRun) {
        await Student.findByIdAndUpdate(card.student._id, {
          $set: { classId: nextClass._id },
          $push: {
            setupHistory: setupRevision(
              `Promoted from ${fromClass.name}-${fromClass.section} to ${nextClass.name}-${nextClass.section}`,
              {
                studentName: card.student.name,
                admissionNo: card.student.admissionNo,
                fromClass: `${fromClass.name}-${fromClass.section}`,
                toClass: `${nextClass.name}-${nextClass.section}`,
                rollNumber: card.student.rollNumber,
                status: "active",
              },
              actor?.name
            ),
          },
        });
      }
      promoted.push({
        studentId: card.student._id,
        name: card.student.name,
        to: `${nextClass.name}-${nextClass.section}`,
      });
    }

    return {
      from: `${fromClass.name}-${fromClass.section}`,
      next: nextClass ? `${nextClass.name}-${nextClass.section}` : null,
      dryRun: input.dryRun,
      passMark,
      promoted,
      held,
      graduated,
      summary: {
        promoted: promoted.length,
        held: held.length,
        graduated: graduated.length,
      },
    };
  },

  /** Move every student in fromClassId to toClassId. Roll numbers unchanged. */
  async promoteAll(input: PromoteAllInput, actor?: HistoryActor) {
    if (input.fromClassId === input.toClassId) throw new ServiceError("VALIDATION", "Choose a different target class", 400);
    await dbConnect();
    const [fromClass, toClass] = await Promise.all([
      ClassModel.findById(input.fromClassId).lean(),
      ClassModel.findById(input.toClassId).lean(),
    ]);
    if (!fromClass) throw new ServiceError("NOT_FOUND", "Source class not found", 404);
    if (!toClass) throw new ServiceError("NOT_FOUND", "Target class not found", 404);

    const selected = input.studentIds ? [...new Set(input.studentIds.map(id => id.toLowerCase()))] : undefined;
    const students = await Student.find({ classId: input.fromClassId, ...(selected ? { _id: { $in: selected } } : {}) })
      .select("_id admissionNo firstName lastName rollNumber branchCode status")
      .lean();
    if (selected && students.length !== selected.length) {
      throw new ServiceError("CONFLICT", "Some selected students are no longer in this class. Refresh the list and select again.", 409);
    }
    if (!students.length) throw new ServiceError("VALIDATION", "No students to promote", 400);
    const result = await Student.bulkWrite(
      students.map((student) => ({
        updateOne: {
          filter: { _id: student._id, classId: input.fromClassId },
          update: {
            $set: { classId: input.toClassId },
            $push: {
              setupHistory: setupRevision(
                `Moved from ${fromClass.name}-${fromClass.section} to ${toClass.name}-${toClass.section}`,
                {
                  admissionNo: student.admissionNo,
                  studentName: `${student.firstName} ${student.lastName || ""}`.trim(),
                  fromClass: `${fromClass.name}-${fromClass.section}`,
                  toClass: `${toClass.name}-${toClass.section}`,
                  rollNumber: student.rollNumber || "",
                  branchCode: student.branchCode || "",
                },
                actor?.name
              ),
            },
          },
        },
      })) as never,
      { ordered: true }
    );

    return {
      from: `${fromClass.name}-${fromClass.section} (${fromClass.academicYear})`,
      to: `${toClass.name}-${toClass.section} (${toClass.academicYear})`,
      promoted: result.modifiedCount,
    };
  },

  /** Issue a Transfer / Leaving Certificate for one student. */
  async issueTc(id: string, input: IssueTcInput) {
    await dbConnect();
    const student = await Student.findById(id).lean();
    if (!student) throw new ServiceError("NOT_FOUND", "Student not found", 404);
    if (student.tcNo) throw new ServiceError("VALIDATION", "TC already issued for this student", 400);

    const year = new Date().getFullYear();
    const count = await Student.countDocuments({ tcNo: { $exists: true, $ne: null } });
    const tcNo = `TC-${year}-${String(count + 1).padStart(4, "0")}`;

    const placement = await placementSnapshot(student);
    const updated = await Student.findByIdAndUpdate(
      id,
      {
        $set: {
          tcNo,
          tcIssuedDate: new Date(),
          leavingDate: new Date(input.leavingDate),
          leavingReason: input.leavingReason || "",
          conductRemark: input.conductRemark || "Good",
          status: "inactive",
        },
        $push: {
          setupHistory: setupRevision(
            `Transfer certificate issued; enrollment ended in ${placement.classLabel}`,
            { ...placement, status: "inactive", leavingDate: input.leavingDate, leavingReason: input.leavingReason || "" }
          ),
        },
      },
      { new: true }
    )
      .populate("classId", "name section academicYear")
      .lean();

    return updated;
  },
};
