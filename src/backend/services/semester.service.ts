/**
 * Semester registration (college / university): a student picks courses for a semester,
 * the total credit hours are checked against the limit, and the tuition voucher is raised
 * from those credit hours (and kept in step if the registration changes before payment).
 */
import { dbConnect } from "@/backend/config/database";
import { Fee } from "@/backend/models/Fee";
import { Settings } from "@/backend/models/Settings";
import { SemesterRegistration } from "@/backend/models/SemesterRegistration";
import { Student } from "@/backend/models/Student";
import { Subject } from "@/backend/models/Subject";
import { ServiceError } from "@/backend/types";

const money = (n: number) => Math.round(n * 100) / 100;

export const semesterService = {
  async list(studentId: string) {
    await dbConnect();
    const [rows, settings] = await Promise.all([
      SemesterRegistration.find({ studentId })
        .populate("subjectIds", "name code credits")
        .populate("feeId", "amount paidAmount status dueDate")
        .sort({ academicYear: -1, semester: -1 })
        .lean(),
      Settings.findOne().select("maxCreditsPerSemester creditHourFee academicYear currency").lean(),
    ]);
    return {
      registrations: rows,
      limits: {
        maxCredits: settings?.maxCreditsPerSemester ?? 21,
        creditHourFee: settings?.creditHourFee ?? 0,
        academicYear: settings?.academicYear || "",
        currency: settings?.currency || "PKR",
      },
    };
  },

  async register(
    studentId: string,
    input: { academicYear: string; semester: number; subjectIds: string[] },
    actor?: { name?: string }
  ) {
    await dbConnect();
    const student = await Student.findById(studentId).lean();
    if (!student) throw new ServiceError("NOT_FOUND", "Student not found", 404);
    if (student.status !== "active") throw new ServiceError("CONFLICT", "Only active students can register for a semester", 409);

    const ids = [...new Set(input.subjectIds)];
    if (!ids.length) throw new ServiceError("VALIDATION", "Choose at least one course", 400);
    const subjects = await Subject.find({ _id: { $in: ids } }).select("name code credits").lean();
    if (subjects.length !== ids.length) throw new ServiceError("VALIDATION", "One of the chosen courses no longer exists", 400);

    const settings = await Settings.findOne().select("maxCreditsPerSemester creditHourFee").lean();
    const maxCredits = settings?.maxCreditsPerSemester ?? 21;
    const creditFee = settings?.creditHourFee ?? 0;
    const credits = subjects.reduce((sum, s) => sum + (s.credits || 0), 0);
    if (credits > maxCredits) {
      throw new ServiceError("VALIDATION", `${credits} credit hours is over the limit of ${maxCredits} per semester`, 409);
    }

    const key = { studentId, academicYear: input.academicYear, semester: input.semester };
    const existing = await SemesterRegistration.findOne(key);
    let fee = existing?.feeId ? await Fee.findById(existing.feeId) : null;
    if (fee && (fee.paidAmount || 0) > 0) {
      throw new ServiceError(
        "CONFLICT",
        "Tuition for this semester already has a payment. Courses cannot be changed; use an approved adjustment instead.",
        409
      );
    }

    // Tuition from credit hours, with the student's concession, kept in step with the courses.
    if (creditFee > 0) {
      const gross = money(credits * creditFee);
      const percent = student.discountPercent || 0;
      const discount = money((gross * percent) / 100);
      const patch = {
        title: `Semester ${input.semester} tuition · ${input.academicYear}`,
        lines: [{ head: `Tuition (${credits} credit hours × ${creditFee})`, amount: gross }],
        originalAmount: gross,
        discountPercent: percent,
        discountAmount: discount,
        discountType: student.discountType,
        amount: money(gross - discount),
      };
      if (fee) {
        fee.set(patch);
        await fee.save();
      } else {
        fee = await Fee.create({
          ...patch,
          studentId,
          dueDate: new Date(Date.now() + 14 * 86_400_000),
          status: "pending",
          branchCode: student.branchCode,
          notes: "Raised from semester registration",
        });
      }
    }

    const doc = await SemesterRegistration.findOneAndUpdate(
      key,
      { $set: { subjectIds: ids, totalCredits: credits, feeId: fee?._id ?? existing?.feeId, registeredBy: actor?.name } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return { registration: doc, credits, maxCredits, feeRaised: Boolean(fee) };
  },

  async drop(studentId: string, academicYear: string, semester: number) {
    await dbConnect();
    const reg = await SemesterRegistration.findOne({ studentId, academicYear, semester });
    if (!reg) throw new ServiceError("NOT_FOUND", "No registration for this semester", 404);
    if (reg.feeId) {
      const fee = await Fee.findById(reg.feeId);
      if (fee && (fee.paidAmount || 0) > 0) {
        throw new ServiceError("CONFLICT", "Tuition for this semester has a payment; it cannot be dropped here.", 409);
      }
      if (fee) await Fee.deleteOne({ _id: fee._id });
    }
    await SemesterRegistration.deleteOne({ _id: reg._id });
    return { ok: true };
  },
};
