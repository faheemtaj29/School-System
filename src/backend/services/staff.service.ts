/**
 * Non-teaching staff CRUD.
 */
import { dbConnect } from "@/backend/config/database";
import { Staff } from "@/backend/models/Staff";
import { ServiceError } from "@/backend/types";
import { parseOptionalDate } from "@/backend/lib/http";
import type { StaffInput, StaffUpdateInput } from "@/backend/validators/auth.validator";
import { numberingService } from "@/backend/services/numbering.service";
import { accountingService } from "@/backend/services/accounting.service";
import { LeaveRequest, Payslip } from "@/backend/models/HR";

export const staffService = {
  async list(branchCode?: string | null) {
    await dbConnect();
    const filter: Record<string, unknown> = {};
    if (branchCode) filter.branchCode = branchCode.toUpperCase();
    return Staff.find(filter).sort({ firstName: 1, lastName: 1 }).lean();
  },

  async create(data: StaffInput) {
    await dbConnect();
    const modes = await numberingService.idModes();
    const employeeId = await numberingService.resolveCode({
      kind: "staff",
      provided: data.employeeId,
      mode: modes.employeeIdMode,
      branch: data.branchCode,
      label: "Employee ID",
    });
    const exists = await Staff.findOne({ employeeId }).lean();
    if (exists) {
      throw new ServiceError("VALIDATION", `Employee ID ${employeeId} already exists`, 409);
    }
    return Staff.create({
      ...data,
      employeeId,
      email: data.email.toLowerCase(),
      joinDate: parseOptionalDate(data.joinDate),
      branchCode: data.branchCode ? data.branchCode.toUpperCase() : undefined,
    });
  },

  async update(id: string, data: StaffUpdateInput) {
    await dbConnect();
    const { clearFields = [], ...details } = data;
    const payload = {
      ...details,
      email: details.email.toLowerCase(),
      joinDate: parseOptionalDate(details.joinDate),
      branchCode: details.branchCode ? details.branchCode.toUpperCase() : undefined,
    };
    const clear = Object.fromEntries(clearFields.map((key) => [key, 1]));
    for (const key of clearFields) delete payload[key];
    const item = await Staff.findByIdAndUpdate(
      id,
      { $set: payload, $unset: clear },
      { returnDocument: "after", runValidators: true }
    );
    if (!item) throw new ServiceError("NOT_FOUND", "Staff member not found", 404);
    return item;
  },

  async remove(id: string) {
    await dbConnect();
    const item = await Staff.findByIdAndDelete(id);
    if (!item) throw new ServiceError("NOT_FOUND", "Staff member not found", 404);
    const slips = await Payslip.find({ teacherId: id, employeeModel: "Staff" }).select("_id").lean();
    for (const s of slips) await accountingService.removeBySource("payslip", String(s._id));
    await Payslip.deleteMany({ teacherId: id, employeeModel: "Staff" });
    await LeaveRequest.deleteMany({ teacherId: id, employeeModel: "Staff" });
    return { ok: true };
  },
};
