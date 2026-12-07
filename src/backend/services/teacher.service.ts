/**
 * Teacher CRUD with related subjects + classes.
 */
import { dbConnect } from "@/backend/config/database";
import { Teacher } from "@/backend/models/Teacher";
import { cascadeService } from "@/backend/services/cascade.service";
import { parseOptionalDate } from "@/backend/lib/http";
import { ServiceError } from "@/backend/types";
import type { TeacherInput, TeacherUpdateInput } from "@/backend/validators/teacher.validator";
import { numberingService } from "@/backend/services/numbering.service";

function toPayload(data: TeacherInput) {
  // With a salary structure, the allowance total is the sum of its earning heads.
  const earnings = data.salaryHeads?.filter((h) => h.kind === "earning");
  return {
    ...data,
    ...(earnings ? { allowances: Math.round(earnings.reduce((t, h) => t + h.amount, 0) * 100) / 100 } : {}),
    employeeId: data.employeeId || undefined,
    branchCode: data.branchCode ? data.branchCode.toUpperCase() : undefined,
    dateOfBirth: parseOptionalDate(data.dateOfBirth),
    joinDate: parseOptionalDate(data.joinDate),
  };
}

async function populated(id: string) {
  return Teacher.findById(id)
    .populate("subjects", "name code")
    .populate("classes", "name section")
    .lean();
}

export const teacherService = {
  async list(branchCode?: string | null) {
    await dbConnect();
    const filter = branchCode ? { branchCode: branchCode.toUpperCase() } : {};
    return Teacher.find(filter)
      .populate("subjects", "name code")
      .populate("classes", "name section")
      .sort({ firstName: 1 })
      .lean();
  },

  async getById(id: string) {
    await dbConnect();
    const item = await populated(id);
    if (!item) throw new ServiceError("NOT_FOUND", "Teacher not found", 404);
    return item;
  },

  async create(data: TeacherInput) {
    await dbConnect();
    const modes = await numberingService.idModes();
    const employeeId = await numberingService.resolveCode({
      kind: "teacher",
      provided: data.employeeId,
      mode: modes.employeeIdMode,
      branch: data.branchCode,
      label: "Employee ID",
    });
    const exists = await Teacher.findOne({ employeeId }).lean();
    if (exists) {
      throw new ServiceError("VALIDATION", `Employee ID ${employeeId} already exists`, 409);
    }
    const item = await Teacher.create({ ...toPayload(data), employeeId });
    return populated(String(item._id));
  },

  async update(id: string, data: TeacherUpdateInput) {
    await dbConnect();
    const { clearFields = [], ...details } = data;
    const payload = toPayload(details);
    const clear = Object.fromEntries(clearFields.map((key) => [key, 1]));
    for (const key of clearFields) delete payload[key];
    const item = await Teacher.findByIdAndUpdate(id, { $set: payload, $unset: clear }, { returnDocument: "after", runValidators: true })
      .populate("subjects", "name code")
      .populate("classes", "name section");
    if (!item) throw new ServiceError("NOT_FOUND", "Teacher not found", 404);
    return item;
  },

  /** Removes the teacher and everything linked to them (see cascadeService). */
  async remove(id: string) {
    return cascadeService.removeTeacher(id);
  },
};
