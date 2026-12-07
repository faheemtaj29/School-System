/**
 * Printable / exportable reports from live data.
 */
import { dbConnect } from "@/backend/config/database";
import { Student } from "@/backend/models/Student";
import { Teacher } from "@/backend/models/Teacher";
import { Fee } from "@/backend/models/Fee";
import { Attendance } from "@/backend/models/Attendance";
import { Exam } from "@/backend/models/Exam";
import { ClassModel } from "@/backend/models/Class";
import { LedgerEntry } from "@/backend/models/Ledger";
import { InventoryItem } from "@/backend/models/Inventory";
import { Payslip } from "@/backend/models/HR";
import { ServiceError } from "@/backend/types";
import { Settings } from "@/backend/models/Settings";
import { letterhead } from "@/backend/lib/letterhead";
import { photoUrl } from "@/backend/lib/images";
import { isBoardClass, gpaPoints, gradeOf, supplyEligible } from "@/backend/lib/grading";

async function classCampusFilter(branch: string) {
  if (!branch) return {};
  const { campusCode } = await letterhead();
  return branch === (campusCode || "MAIN") ? { branchCode: { $in: [branch, null, ""] } } : { branchCode: branch };
}

export const reportsService = {
  async studentsByClass(branch = "") {
    await dbConnect();
    const campus = await classCampusFilter(branch);
    const classIds = branch ? await ClassModel.find(campus).distinct("_id") : [];
    return Student.aggregate([
      ...(branch ? [{ $match: { classId: { $in: classIds } } }] : []),
      {
        $lookup: {
          from: "classes",
          localField: "classId",
          foreignField: "_id",
          as: "class",
        },
      },
      { $unwind: { path: "$class", preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: "$classId",
          className: { $first: { $concat: ["$class.name", "-", "$class.section"] } },
          count: { $sum: 1 },
          active: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } },
        },
      },
      { $sort: { className: 1 } },
    ]);
  },

  /** One row per student with unpaid fee (shared with the Fees page's Defaulters list). */
  async feeDefaulters() {
    const { feeBillingService } = await import("@/backend/services/feeBilling.service");
    return feeBillingService.defaulters();
  },

  async attendanceSummary() {
    await dbConnect();
    const sheets = await Attendance.find()
      .sort({ date: -1 })
      .limit(30)
      .populate("classId", "name section")
      .lean();

    return sheets.map((s) => {
      const total = s.records?.length ?? 0;
      const present = s.records?.filter((r: { status: string }) => r.status === "present").length ?? 0;
      return {
        _id: s._id,
        date: s.date,
        classId: s.classId,
        total,
        present,
        rate: total ? Math.round((present / total) * 100) : 0,
      };
    });
  },

  async examOverview() {
    await dbConnect();
    return Exam.find()
      .populate("classId", "name section")
      .populate("subjectId", "name code")
      .sort({ date: -1 })
      .limit(20)
      .lean();
  },

  async staffDirectory() {
    await dbConnect();
    // Directory data only; never expose salary, bank, CNIC, tax or emergency-contact fields.
    return Teacher.find().sort({ firstName: 1 })
      .select("employeeId firstName lastName email phone photoUpdatedAt branchCode subjects classes status")
      .lean();
  },

  async classStrength(branch = "") {
    await dbConnect();
    const classes = await ClassModel.find(await classCampusFilter(branch)).sort({ name: 1, section: 1 }).lean();
    const counts = await Student.aggregate([
      ...(branch ? [{ $match: { classId: { $in: classes.map(cls => cls._id) } } }] : []),
      { $group: { _id: "$classId", count: { $sum: 1 } } },
    ]);
    const map = new Map(counts.map((c) => [String(c._id), c.count]));
    return classes.map((c) => ({
      ...c,
      enrolled: map.get(String(c._id)) ?? 0,
    }));
  },

  async financeSnapshot() {
    await dbConnect();
    const [fees, ledger, payroll, stock, bySource] = await Promise.all([
      Fee.aggregate([
        {
          $group: {
            _id: null,
            billed: { $sum: "$amount" },
            collected: { $sum: "$paidAmount" },
          },
        },
      ]),
      LedgerEntry.aggregate([
        {
          $group: {
            _id: "$type",
            total: { $sum: "$amount" },
            tax: { $sum: "$taxAmount" },
          },
        },
      ]),
      Payslip.aggregate([
        { $group: { _id: "$status", total: { $sum: "$net" } } },
      ]),
      InventoryItem.aggregate([
        { $group: { _id: null, v: { $sum: { $multiply: ["$quantity", "$unitCost"] } } } },
      ]),
      LedgerEntry.aggregate([
        {
          $group: {
            _id: "$sourceType",
            income: { $sum: { $cond: [{ $eq: ["$type", "income"] }, "$amount", 0] } },
            expense: { $sum: { $cond: [{ $eq: ["$type", "expense"] }, "$amount", 0] } },
          },
        },
      ]),
    ]);
    const income = ledger.find((r) => r._id === "income")?.total ?? 0;
    const expense = ledger.find((r) => r._id === "expense")?.total ?? 0;
    const taxCollected = ledger.reduce((s, r) => s + (r.tax || 0), 0);
    const sources: Record<string, { income: number; expense: number }> = {};
    for (const s of bySource) {
      sources[s._id || "manual"] = { income: s.income, expense: s.expense };
    }
    return {
      fees: fees[0] ?? { billed: 0, collected: 0 },
      ledger: { income, expense, balance: income - expense, taxCollected },
      payroll: {
        paid: payroll.find((r) => r._id === "paid")?.total ?? 0,
        pending: payroll.find((r) => r._id === "pending")?.total ?? 0,
      },
      inventoryValue: stock[0]?.v ?? 0,
      bySource: sources,
      integrated: true,
    };
  },

  async inventoryReport() {
    await dbConnect();
    return InventoryItem.find().sort({ category: 1, name: 1 }).lean();
  },

  /**
   * Result cards for a whole class: subject marks are consolidated across every
   * exam of the selected type, then graded and ranked.
   */
  async resultCards(classId: string, examType?: string | null) {
    await dbConnect();
    const cls = await ClassModel.findById(classId).lean();
    if (!cls) throw new ServiceError("NOT_FOUND", "Class not found", 404);

    const examQuery: Record<string, unknown> = { classId };
    if (examType) examQuery.examType = examType;
    const exams = await Exam.find(examQuery).populate("subjectId", "name code credits").sort({ date: 1 }).lean();
    const historicalIds = exams.flatMap((exam) => (exam.results || []).map((result: { studentId: unknown }) => result.studentId));
    const students = await Student.find({ $or: [{ classId, status: "active" }, { _id: { $in: historicalIds } }] })
      .sort({ rollNumber: 1, firstName: 1 }).lean();

    const cards = buildResultCards(students, exams, await passPercent(), isBoardClass(cls), await supplyMaxSubjects());

    return {
      class: {
        _id: String(cls._id),
        name: cls.name,
        section: cls.section,
        academicYear: cls.academicYear,
      },
      examType: examType || "all",
      examCount: exams.length,
      cards,
      batch: false,
    };
  },

  /**
   * One-shot campus/class batch — pulls every active student + graded exams,
   * no manual marks entry. Use classId "all" for the whole institution.
   */
  async resultCardsBatch(opts: {
    classId?: string | null;
    examType?: string | null;
    branchCode?: string | null;
    /** When set (parent/student portals), only these students may appear in the report. */
    studentIds?: string[];
  }) {
    await dbConnect();
    const classFilter: Record<string, unknown> = {};
    if (opts.classId && opts.classId !== "all") classFilter._id = opts.classId;
    if (opts.branchCode) classFilter.branchCode = opts.branchCode.toUpperCase();

    const classes = await ClassModel.find(classFilter).sort({ level: 1, name: 1, section: 1 }).lean();
    if (!classes.length) {
      throw new ServiceError("NOT_FOUND", "No classes found for this selection", 404);
    }

    const classIds = classes.map((c) => c._id);
    const examQuery: Record<string, unknown> = { classId: { $in: classIds } };
    if (opts.examType) examQuery.examType = opts.examType;

    const exams = await Exam.find(examQuery).populate("subjectId", "name code credits").sort({ date: 1 }).lean();
    const historicalIds = exams.flatMap((exam) => (exam.results || []).map((result: { studentId: unknown }) => result.studentId));
    const studentFilter: Record<string, unknown> = {
      $or: [{ classId: { $in: classIds }, status: "active" }, { _id: { $in: historicalIds } }],
    };
    if (opts.studentIds) {
      studentFilter._id = { $in: opts.studentIds };
    }
    const students = await Student.find(studentFilter)
      .sort({ rollNumber: 1, firstName: 1 }).lean();

    const examsByClass = new Map<string, typeof exams>();
    for (const exam of exams) {
      const key = String(exam.classId);
      const list = examsByClass.get(key) || [];
      list.push(exam);
      examsByClass.set(key, list);
    }

    const classMap = new Map(classes.map((c) => [String(c._id), c]));
    const batches = [];
    let totalCards = 0;

    const passMark = await passPercent();
    for (const cls of classes) {
      const classExams = examsByClass.get(String(cls._id)) || [];
      const classHistory = new Set(classExams.flatMap((exam) => (exam.results || []).map((result: { studentId: unknown }) => String(result.studentId))));
      const classStudents = students.filter((s) => (String(s.classId) === String(cls._id) && s.status === "active") || classHistory.has(String(s._id)));
      if (!classStudents.length) continue;
      const cards = buildResultCards(classStudents, classExams, passMark, isBoardClass(cls), await supplyMaxSubjects());
      totalCards += cards.length;
      batches.push({
        class: {
          _id: String(cls._id),
          name: cls.name,
          section: cls.section,
          academicYear: cls.academicYear,
        },
        examCount: classExams.length,
        cards,
      });
    }

    return {
      examType: opts.examType || "all",
      batch: true,
      classCount: batches.length,
      examCount: exams.length,
      cardCount: totalCards,
      batches,
      /** Flat list for simple UIs / single print pass. */
      cards: batches.flatMap((b) =>
        b.cards.map((card) => ({
          ...card,
          classLabel: `${b.class.name}-${b.class.section}`,
          academicYear: b.class.academicYear,
        }))
      ),
      class: {
        _id: "all",
        name: opts.classId && opts.classId !== "all" ? classMap.get(opts.classId)?.name || "Class" : "All Classes",
        section: opts.classId && opts.classId !== "all" ? classMap.get(opts.classId)?.section || "" : "Campus",
        academicYear: classes[0]?.academicYear || "",
      },
    };
  },

  /** Official transcript with GPA / CGPA for one student. */
  async transcript(studentId: string) {
    await dbConnect();
    const student = await Student.findById(studentId)
      .populate("classId", "name section academicYear")
      .lean();
    if (!student) throw new ServiceError("NOT_FOUND", "Student not found", 404);
    const passMark = await passPercent();

    const exams = await Exam.find({ "results.studentId": student._id })
      .populate("subjectId", "name code credits")
      .populate("classId", "name section academicYear")
      .sort({ date: 1 })
      .lean();

    const terms = new Map<
      string,
      {
        label: string;
        rows: {
          subject: string;
          code: string;
          credits: number;
          maxMarks: number;
          obtained: number;
          percent: number;
          grade: string;
          points: number;
        }[];
      }
    >();

    for (const exam of exams) {
      const result = exam.results?.find((r: { studentId: unknown; marks?: number | null }) => String(r.studentId) === String(student._id));
      if (!result || result.marks == null) continue;
      const subject = exam.subjectId as unknown as {
        name?: string;
        code?: string;
        credits?: number;
      } | null;
      const cls = exam.classId as unknown as { academicYear?: string; name?: string } | null;
      const termKey = cls?.academicYear || "Session";
      const term =
        terms.get(termKey) ||
        {
          label: termKey,
          rows: [],
        };
      const max = exam.maxMarks || 100;
      const obtained = result.marks || 0;
      const percent = max ? (obtained / max) * 100 : 0;
      const credits = subject?.credits && subject.credits > 0 ? subject.credits : 1;
      term.rows.push({
        subject: subject?.name || exam.title,
        code: subject?.code || "—",
        credits,
        maxMarks: max,
        obtained,
        percent: Math.round(percent),
        grade: gradeOf(percent, passMark),
        points: gpaPoints(percent, passMark),
      });
      terms.set(termKey, term);
    }

    const termSheets = [...terms.values()].map((term) => {
      const creditSum = term.rows.reduce((s, r) => s + r.credits, 0);
      const pointSum = term.rows.reduce((s, r) => s + r.points * r.credits, 0);
      const gpa = creditSum ? Math.round((pointSum / creditSum) * 100) / 100 : 0;
      return { ...term, credits: creditSum, gpa };
    });

    const allCredits = termSheets.reduce((s, t) => s + t.credits, 0);
    const allPoints = termSheets.reduce(
      (s, t) => s + t.rows.reduce((ps, r) => ps + r.points * r.credits, 0),
      0
    );
    const cgpa = allCredits ? Math.round((allPoints / allCredits) * 100) / 100 : 0;

    return {
      student: {
        _id: String(student._id),
        name: `${student.firstName} ${student.lastName}`,
        admissionNo: student.admissionNo,
        rollNumber: student.rollNumber || "",
        parentName: student.parentName || "",
        dateOfBirth: student.dateOfBirth ? new Date(student.dateOfBirth).toISOString().slice(0, 10) : "",
        photoUrl: photoUrl("student", student._id, student.photoUpdatedAt),
        class: student.classId,
      },
      terms: termSheets,
      passMark,
      cgpa,
      totalCredits: allCredits,
    };
  },
};

type StudentDoc = {
  _id: unknown;
  firstName: string;
  lastName: string;
  admissionNo: string;
  rollNumber?: string;
  parentName?: string;
  dateOfBirth?: Date;
  photoUpdatedAt?: Date;
};

type ExamDoc = {
  _id: unknown;
  title: string;
  maxMarks: number;
  subjectId?: unknown;
  results?: { studentId: unknown; marks?: number }[];
};

/** The school pass mark (% of a subject) from Settings; 40 when not set. */
async function supplyMaxSubjects() {
  const settings = await Settings.findOne().select("supplyMaxSubjects").lean<{ supplyMaxSubjects?: number }>();
  return settings?.supplyMaxSubjects ?? 2;
}

async function passPercent() {
  const settings = await Settings.findOne().select("passPercent").lean<{ passPercent?: number }>();
  return settings?.passPercent ?? 40;
}

/**
 * One card per student. A student passes only when every subject is graded and passed:
 * failing (or missing) a single subject is never hidden by a good overall percentage.
 */
function buildResultCards(students: StudentDoc[], exams: ExamDoc[], passMark = 40, boardClass = false, supplyMax = 2) {
  const cards = students.map((student) => {
    const subjects = new Map<
      string,
      {
        name: string;
        code: string;
        credits: number;
        maxMarks: number;
        obtained: number;
        graded: boolean;
      }
    >();

    for (const exam of exams) {
      const subject = exam.subjectId as unknown as
        | { _id: unknown; name: string; code: string; credits?: number }
        | null;
      const key = subject ? String(subject._id) : String(exam._id);
      const entry =
        subjects.get(key) ||
        {
          name: subject?.name || exam.title,
          code: subject?.code || "—",
          credits: subject?.credits && subject.credits > 0 ? subject.credits : 1,
          maxMarks: 0,
          obtained: 0,
          graded: false,
        };
      const result = exam.results?.find(
        (r) => String(r.studentId) === String(student._id)
      );
      entry.maxMarks += exam.maxMarks || 0;
      if (result) {
        entry.obtained += result.marks || 0;
        entry.graded = true;
      }
      subjects.set(key, entry);
    }

    const rows = [...subjects.values()]
      .filter((row) => row.maxMarks > 0)
      .map((row) => {
        const exact = row.graded && row.maxMarks ? (row.obtained / row.maxMarks) * 100 : 0;
        // One decimal everywhere: what is printed is what was judged (39.6% is never shown as 40%).
        const percent = Math.round(exact * 10) / 10;
        const status: "pass" | "fail" | "pending" = !row.graded ? "pending" : percent >= passMark ? "pass" : "fail";
        return {
          status,
          name: row.name,
          code: row.code,
          credits: row.credits,
          maxMarks: row.maxMarks,
          obtained: row.graded ? row.obtained : null,
          percent,
          grade: row.graded ? gradeOf(exact, passMark) : "—",
          points: row.graded ? gpaPoints(exact, passMark) : 0,
        };
      });

    const totalMax = rows.reduce((sum, row) => sum + row.maxMarks, 0);
    const totalObtained = rows.reduce((sum, row) => sum + (row.obtained ?? 0), 0);
    const percentage = totalMax ? Math.round((totalObtained / totalMax) * 100) : 0;
    const creditSum = rows.reduce((sum, row) => sum + (row.obtained != null ? row.credits : 0), 0);
    const pointSum = rows.reduce(
      (sum, row) => sum + (row.obtained != null ? row.points * row.credits : 0),
      0
    );
    const gpa = creditSum ? Math.round((pointSum / creditSum) * 100) / 100 : 0;
    const failedSubjects = rows.filter((row) => row.status === "fail").length;
    const pendingSubjects = rows.filter((row) => row.status === "pending").length;
    const result =
      pendingSubjects === rows.length ? "PENDING" : failedSubjects ? "FAIL" : pendingSubjects ? "INCOMPLETE" : "PASS";

    return {
      student: {
        _id: String(student._id),
        name: `${student.firstName} ${student.lastName}`,
        admissionNo: student.admissionNo,
        rollNumber: student.rollNumber || "",
        parentName: student.parentName || "",
        dateOfBirth: student.dateOfBirth?.toISOString() || "",
        photoUpdatedAt: student.photoUpdatedAt?.toISOString() || "",
      },
      subjects: rows,
      totalMax,
      totalObtained,
      percentage,
      gpa,
      grade: failedSubjects ? "F" : gradeOf(percentage, passMark),
      failedSubjects,
      pendingSubjects,
      supply: supplyEligible(failedSubjects, supplyMax),
      passMark,
      /** Internal assessment only: the final result of this class comes from the Board. */
      boardClass,
      result,
      position: 0,
    };
  });

  // Merit positions go to students who passed; a failed or incomplete result has none.
  const ranked = cards.filter((c) => c.result === "PASS").sort((a, b) => b.percentage - a.percentage);
  ranked.forEach((card, index) => {
    card.position = index + 1;
  });
  /** Keep roll order in output, but with class positions applied. */
  const positionById = new Map(ranked.map((c) => [c.student._id, c.position]));
  return cards.map((card) => ({
    ...card,
    position: positionById.get(card.student._id) || 0,
  }));
}
