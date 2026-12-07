/**
 * Public website content + admission applications.
 */
import { dbConnect } from "@/backend/config/database";
import { SiteContent, Admission } from "@/backend/models/Site";
import { Course } from "@/backend/models/ELearning";
import { Student } from "@/backend/models/Student";
import { Teacher } from "@/backend/models/Teacher";
import { ClassModel } from "@/backend/models/Class";
import { Settings } from "@/backend/models/Settings";
import { AcademicSession } from "@/backend/models/AcademicSession";
import { ServiceError } from "@/backend/types";
import { parseOptionalDate } from "@/backend/lib/http";
import type { z } from "zod";
import type {
  siteContentSchema,
  admissionSchema,
} from "@/backend/validators/modules.validator";
import { platformService } from "@/backend/services/platform.service";
import { Types } from "mongoose";
import { Fee } from "@/backend/models/Fee";
import { feeService } from "@/backend/services/fee.service";
import { studentService } from "@/backend/services/student.service";
import { studentSchema } from "@/backend/validators/student.validator";
import { taxService } from "@/backend/services/tax.service";
import { WorkflowInstance } from "@/backend/models/Platform";

type SiteInput = z.infer<typeof siteContentSchema>;
type AdmissionInput = z.infer<typeof admissionSchema>;

function normalizeCnic(value?: string) {
  if (!value) return undefined;
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 13) return value.trim();
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

export const siteService = {
  async content() {
    await dbConnect();
    const settings = await Settings.findOne().select("schoolName").lean();
    let doc = await SiteContent.findOne().lean();
    if (!doc) {
      const created = await SiteContent.create(settings?.schoolName ? { brandName: settings.schoolName } : {});
      doc = created.toObject();
    }
    // Factory/demo names must never leak into a school's public site. The school's
    // own Settings name is authoritative until an administrator saves a custom brand.
    const factory = SiteContent.schema.path("brandName").options.default;
    const storedBrand = doc.brandName?.trim();
    const placeholders = new Set([
      String(factory),
      "Seek School & Academy",
      "Seek School",
      "Sabaq Model School",
      "Sabaq School",
      "My School",
    ]);
    if (settings?.schoolName && (!storedBrand || placeholders.has(storedBrand))) {
      doc = { ...doc, brandName: settings.schoolName };
    }
    return doc;
  },

  /** Everything the public website renders: content, branches, open courses. */
  async publicData() {
    await dbConnect();
    const [content, settings, courses, activeSession, studentCount, teacherCount, courseCount] = await Promise.all([
      this.content(),
      Settings.findOne().lean(),
      Course.find({ status: { $in: ["open", "ongoing"] } })
        .select("code title description mode level fee durationWeeks branchCode startDate")
        .sort({ createdAt: -1 })
        .limit(24)
        .lean(),
      AcademicSession.findOne({ status: "active" }).lean(),
      Student.countDocuments({ status: "active" }),
      Teacher.countDocuments({ status: "active" }),
      Course.countDocuments({ status: { $in: ["open", "ongoing"] } }),
    ]);
    const academicYear = activeSession?.name || settings?.academicYear || "";
    const classes = academicYear
      ? await ClassModel.find({ academicYear })
          .select("name section stage stream level branchCode")
          .sort({ level: 1, name: 1, section: 1 })
          .lean()
      : await ClassModel.find()
          .select("name section stage stream level academicYear branchCode")
          .sort({ level: 1, name: 1 })
          .limit(80)
          .lean();

    /** Unique class labels for the admission dropdown (one per grade/programme). */
    const classOptions = [
      ...new Map(
        classes.map((c) => {
          const label = c.stream ? `${c.name} (${c.stream})` : c.name;
          return [`${c.branchCode || "MAIN"}:${label}`, { name: c.name, label, stage: c.stage, stream: c.stream, branchCode: c.branchCode || "MAIN" }];
        })
      ).values(),
    ];

    return {
      content,
      contact: {
        address: settings?.address?.trim() || "",
        phone: settings?.phone?.trim() || "",
        email: settings?.email?.trim() || "",
      },
      publicStats: content.stats?.length === 3 && content.stats[0]?.title === "1200+" && content.stats[1]?.title === "80+" && content.stats[2]?.title === "40+"
        ? [
            { title: String(studentCount), text: "Students" },
            { title: String(teacherCount), text: "Teachers" },
            { title: String(courseCount), text: "Courses" },
          ]
        : content.stats,
      branches: settings?.branches?.length
        ? settings.branches
        : [{ code: "MAIN", name: "Main Campus" }],
      currency: settings?.currency || "PKR",
      logoUrl: settings?.logoUpdatedAt
        ? `/api/settings/logo?v=${new Date(settings.logoUpdatedAt).getTime()}`
        : null,
      academicYear,
      classOptions,
      courses: content.showCourses ? courses : [],
    };
  },

  async updateContent(data: SiteInput) {
    await dbConnect();
    return SiteContent.findOneAndUpdate({}, data, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    });
  },

  async listAdmissions(status?: string | null, branchCode?: string | null) {
    await dbConnect();
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (branchCode) filter.branchCode = branchCode.toUpperCase();
    const [applications, counts] = await Promise.all([
      Admission.find(filter).populate("courseId", "code title").sort({ createdAt: -1 }).lean(),
      Admission.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    ]);
    const stats = {
      new: 0,
      contacted: 0,
      test: 0,
      merit: 0,
      waiting: 0,
      offered: 0,
      enrolled: 0,
      rejected: 0,
    };
    for (const c of counts) {
      if (c._id in stats) stats[c._id as keyof typeof stats] = c.count;
    }
    return { applications, stats };
  },

  async apply(data: AdmissionInput, applicantId: string) {
    await dbConnect();
    const existing = await Admission.findOne({ applicantId });
    if (existing) throw new ServiceError("CONFLICT", "This account already has an admission application.", 409);
    const quote = await this.feeQuote(data.classApplied || "", data.branchCode, data.interest, data.courseId || "");
    const id = new Types.ObjectId();
    const item = await Admission.create({
      _id: id,
      ...data,
      applicantId,
      photoUpdatedAt: data.photoData ? new Date() : undefined,
      challan: {
        number: `APP-${String(id).slice(-8).toUpperCase()}`,
        lines: quote.lines,
        amount: quote.amount,
        dueDate: new Date(Date.now() + quote.dueDays * 86400_000),
        status: quote.amount > 0 ? "pending" : "awaiting-fee-setup",
      },
      previousSchool: data.hasPreviousEducation ? data.previousSchool : undefined,
      previousClass: data.hasPreviousEducation ? data.previousClass : undefined,
      lastResult: data.hasPreviousEducation ? data.lastResult : undefined,
      dateOfBirth: parseOptionalDate(data.dateOfBirth),
      studentCnic: normalizeCnic(data.studentCnic),
      guardianCnic: normalizeCnic(data.guardianCnic),
      motherCnic: normalizeCnic(data.motherCnic),
      email: data.email || undefined,
      guardianEmail: data.guardianEmail || undefined,
      courseId: data.courseId || undefined,
      branchCode: data.branchCode.toUpperCase(),
      academicYear: quote.academicYear || undefined,
    });
    try {
      await platformService.seedDefaults();
      await platformService.startWorkflow(
        {
          workflowCode: "ADMISSION",
          subjectType: "admission",
          subjectId: String(item._id),
          title: `Admission · ${item.applicantName}`,
          payload: {
            classApplied: item.classApplied,
            phone: item.phone,
            branchCode: item.branchCode,
          },
        },
        { id: "public", name: "Public admissions", email: "", role: "admin" }
      );
    } catch {
      /* application saved even if workflow not seeded */
    }
    return item;
  },

  async feeQuote(classApplied: string, branchCode: string, interest: "school" | "course", courseId: string) {
    await dbConnect();
    const activeSession = await AcademicSession.findOne({ status: "active" }).select("name").lean();
    const settings = await Settings.findOne().select("academicYear admissionDueDays admissionFeeStructure").lean();
    const academicYear = activeSession?.name || settings?.academicYear || "";
    const baseQuote = await this.admissionQuote(classApplied, branchCode, academicYear, interest, courseId);
    const admissionLines = ((settings?.admissionFeeStructure || []) as { head: string; amount: number }[]).filter((line) => line.amount > 0);
    const combined = [...admissionLines, ...baseQuote.lines];
    const byHead = new Map<string, number>();
    for (const line of combined) byHead.set(line.head, (byHead.get(line.head) || 0) + line.amount);
    const pricedLines = await taxService.withFeeTaxes([...byHead].map(([head, amount]) => ({ head, amount })));
    return { academicYear, lines: pricedLines.map((line) => ({ head: line.head, amount: line.amount, taxCode: line.taxCode, taxAccount: line.taxAccount })), amount: pricedLines.reduce((sum, line) => sum + line.amount, 0), dueDays: settings?.admissionDueDays ?? 7 };
  },

  async admissionQuote(classApplied: string, branchCode: string, academicYear: string, interest: "school" | "course", courseId: string) {
    await dbConnect();
    if (interest === "course") {
      const course = await Course.findById(courseId).select("title fee status").lean();
      if (!course || !["open", "ongoing"].includes(course.status)) throw new ServiceError("VALIDATION", "Select an available course.", 400);
      const lines = course.fee > 0 ? [{ head: "Course Fee", amount: course.fee }] : [];
      return { lines, amount: course.fee || 0 };
    }
    const branch = branchCode.toUpperCase();
    const classes = await ClassModel.find({ ...(academicYear ? { academicYear } : {}), ...(branch === "MAIN" ? { $or: [{ branchCode: "MAIN" }, { branchCode: { $exists: false } }] } : { branchCode: branch }) }).select("name stream feeStructure").lean();
    const cls = classes.find((entry) => (entry.stream ? `${entry.name} (${entry.stream})` : entry.name) === classApplied);
    if (!cls) throw new ServiceError("VALIDATION", "Select an available class for this campus and session.", 400);
    const lines: { head: string; amount: number }[] = ((cls?.feeStructure || []) as { head: string; amount: number }[]).filter((line) => line.amount > 0).map((line) => ({ head: line.head, amount: line.amount }));
    return { lines, amount: lines.reduce((sum, line) => sum + line.amount, 0) };
  },

  async ownApplication(applicantId: string) {
    await dbConnect();
    return Admission.findOne({ applicantId }).select("+photoData").lean();
  },

  async completeEnrollment(id: string, classId: string, existingAdmissionNo?: string) {
    await dbConnect();
    const application = await Admission.findById(id).select("+photoData");
    if (!application) throw new ServiceError("NOT_FOUND", "Application not found", 404);
    if (application.status === "rejected") throw new ServiceError("VALIDATION", "Rejected application cannot be enrolled", 400);
    if (!application.studentId && !["offered", "enrolled"].includes(application.status)) throw new ServiceError("VALIDATION", "Offer admission before creating the student record", 400);
    const targetClass = await ClassModel.findById(classId).select("_id").lean();
    if (!targetClass) throw new ServiceError("VALIDATION", "Select a valid class", 400);
    const identity = (application.studentCnic ?? "").replace(/\D/g, "");
    let existingStudentId: string | undefined;
    if (!application.studentId && identity.length === 13) {
      const separator = "[\\s-]*";
      const identityPattern = new RegExp(`^\\s*${identity.split("").join(separator)}\\s*$`);
      const matches = await Student.find({
        cnic: identityPattern,
      }).select("admissionNo classId sourceAdmissionId status").limit(2).lean();
      const match = matches[0];
      if (matches.length > 1) {
        throw new ServiceError("CONFLICT", "Multiple student records match this identity. Review them before enrollment.", 409);
      }
      if (match && !existingAdmissionNo && String(match.sourceAdmissionId) !== id) {
        throw new ServiceError("CONFLICT", `A student with this identity already exists (admission ${match.admissionNo}). Review that record and enter its admission number to link it.`, 409);
      }
      if (existingAdmissionNo && (!match || match.admissionNo !== existingAdmissionNo || String(match.classId) !== classId || (match.sourceAdmissionId && String(match.sourceAdmissionId) !== id) || match.status !== "active")) {
        throw new ServiceError("CONFLICT", "The existing student must match this identity, be active in the selected class, and have no linked application.", 409);
      }
      if (match) existingStudentId = String(match._id);
    } else if (!application.studentId && existingAdmissionNo) {
      throw new ServiceError("VALIDATION", "A valid student identity number is required to link an existing admission.", 400);
    }
    if (!application.studentId && !application.enrollmentStartedAt) {
      const claimed = await Admission.updateOne({ _id: id, status: { $in: ["offered", "enrolled"] }, enrollmentStartedAt: { $exists: false } }, { $set: { enrollmentStartedAt: new Date() } });
      if (!claimed.modifiedCount) throw new ServiceError("CONFLICT", "Application changed during enrollment. Refresh and retry.", 409);
    }
    if (existingStudentId) {
      const linked = await Student.updateOne(
        { _id: existingStudentId, classId, status: "active", $or: [{ sourceAdmissionId: { $exists: false } }, { sourceAdmissionId: id }] },
        { $set: { sourceAdmissionId: id } },
      );
      if (!linked.matchedCount) throw new ServiceError("CONFLICT", "The existing student changed during enrollment. Refresh and retry.", 409);
    }
    let student = await Student.findOne(application.studentId ? { _id: application.studentId } : { sourceAdmissionId: id }).select("_id admissionNo photoUpdatedAt").lean();
    if (!student && (application.studentId || existingStudentId)) throw new ServiceError("CONFLICT", "Could not find the linked student record.", 409);
    if (!student) {
      const names = application.applicantName.trim().split(/\s+/);
      const input = studentSchema.parse({
        sourceAdmissionId: id, firstName: names[0], lastName: names.slice(1).join(" "), classId,
        email: application.email || "", gender: application.gender, dateOfBirth: application.dateOfBirth?.toISOString().slice(0, 10),
        phone: application.phone || application.guardianPhone || "", address: [application.address, application.city, application.province].filter(Boolean).join(", "),
        cnic: application.studentCnic || "", nationality: application.nationality || "", religion: application.religion || "",
        previousSchool: application.previousSchool || "", parentName: application.guardianName || "", parentPhone: application.guardianPhone || "",
        parentEmail: application.guardianEmail || "", branchCode: application.branchCode, status: "active",
      });
      try { await studentService.create(input); }
      catch (error) { if (!await Student.exists({ sourceAdmissionId: id })) throw error; }
      student = await Student.findOne({ sourceAdmissionId: id }).select("_id admissionNo photoUpdatedAt").lean();
    }
    if (!student) throw new ServiceError("CONFLICT", "Could not link student record", 409);
    const studentId = String(student._id);
    if (!application.studentId) {
      await Admission.updateOne({ _id: id, studentId: { $exists: false } }, { $set: { studentId, status: "enrolled" } });
    }
    if (application.photoData && !student.photoUpdatedAt) await Student.updateOne({ _id: studentId }, { $set: { photoData: application.photoData, photoUpdatedAt: new Date() } });
    if (application.challan?.amount && !application.challan.feeId) {
      let fee = await Fee.findOne({ sourceAdmissionId: id }).select("_id").lean();
      if (!fee) {
        try {
          fee = await feeService.create({
            sourceAdmissionId: id, studentId, title: "Admission Fees", lines: application.challan.lines,
            dueDate: application.challan.dueDate.toISOString(), status: "pending", paidAmount: 0,
            notes: `Application ${application.challan.number}`, branchCode: application.branchCode,
          }, { preserveTaxSnapshot: true });
        } catch (error) {
          fee = await Fee.findOne({ sourceAdmissionId: id }).select("_id").lean();
          if (!fee) throw error;
        }
      }
      await Admission.updateOne({ _id: id }, { $set: { "challan.feeId": fee!._id } });
    }
    return { studentId, admissionNo: student.admissionNo, feeId: application.challan?.feeId || (await Admission.findById(id).select("challan.feeId").lean())?.challan?.feeId || null };
  },

  async setAdmissionStatus(id: string, status: string) {
    await dbConnect();
    const existing = await Admission.findById(id).select("studentId status enrollmentStartedAt").lean();
    if (!existing) throw new ServiceError("NOT_FOUND", "Application not found", 404);
    if (status === "enrolled" && !existing.studentId) throw new ServiceError("VALIDATION", "Use Enroll as Student to create the student record first", 400);
    if ((existing.studentId || existing.enrollmentStartedAt) && status !== "enrolled") throw new ServiceError("CONFLICT", "Enrollment has started. Keep this application's enrolled status.", 409);
    const item = await Admission.findOneAndUpdate({ _id: id, ...(status === "enrolled" ? { studentId: { $exists: true } } : { studentId: { $exists: false }, enrollmentStartedAt: { $exists: false } }) }, { status }, { new: true });
    if (!item) throw new ServiceError("CONFLICT", "Application changed during update. Refresh and retry.", 409);
    return item;
  },

  async removeAdmission(id: string) {
    await dbConnect();
    const item = await Admission.findById(id).select("studentId challan status enrollmentStartedAt").lean();
    if (!item) throw new ServiceError("NOT_FOUND", "Application not found", 404);
    if (item.studentId || item.enrollmentStartedAt || item.challan?.feeId || await Fee.exists({ sourceAdmissionId: id })) throw new ServiceError("CONFLICT", "Enrolled applications and linked fee vouchers cannot be deleted here.", 409);
    if (!["new", "rejected"].includes(item.status)) throw new ServiceError("CONFLICT", "Only new or rejected applications can be deleted.", 409);
    const deleted = await Admission.deleteOne({ _id: id, studentId: { $exists: false }, enrollmentStartedAt: { $exists: false }, "challan.feeId": { $exists: false }, status: { $in: ["new", "rejected"] } });
    if (!deleted.deletedCount) throw new ServiceError("CONFLICT", "Application changed during deletion. Refresh and retry.", 409);
    await WorkflowInstance.deleteMany({ subjectType: "admission", subjectId: id });
    return { ok: true };
  },
};
