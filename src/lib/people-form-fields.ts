export const STAFF_CLEARABLE_FIELDS = [
  "phone", "cnic", "address", "branchCode", "basicSalary", "employmentType",
  "paymentMethod", "bankName", "bankAccount", "taxNumber",
] as const;

export const TEACHER_CLEARABLE_FIELDS = [
  ...STAFF_CLEARABLE_FIELDS, "gender", "dateOfBirth", "joinDate", "qualification",
  "fatherName", "designation", "department", "experienceYears", "maritalStatus",
  "bloodGroup", "city", "emergencyName", "emergencyPhone",
] as const;

export function blankOptionalFields<Field extends string>(fields: readonly Field[], form: Record<string, unknown>) {
  return fields.filter((field) => {
    const value = form[field];
    return typeof value === "string" && value.trim() === "";
  });
}
