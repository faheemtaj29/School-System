import { z } from "zod";

export const settingsSchema = z.object({
  schoolName: z.string().min(2),
  registrationNo: z.string().optional(),
  academicYear: z.string().min(4),
  feeDueDay: z.coerce.number().min(1).max(28).default(25),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  currency: z.string().default("PKR"),
  smsFeeReminders: z.boolean().default(true),
  whatsappAttendance: z.boolean().default(true),
  emailResults: z.boolean().default(false),
  primaryColor: z.string().optional(),
  taxEnabled: z.boolean().default(false),
  taxName: z.string().default("GST"),
  taxRate: z.coerce.number().min(0).max(100).default(0),
  taxInclusive: z.boolean().default(true),
  defaultBranchCode: z.string().default("MAIN"),
  branches: z
    .array(
      z.object({
        code: z.string().min(1),
        name: z.string().min(1),
        address: z.string().optional(),
        phone: z.string().optional(),
        email: z.string().optional(),
      })
    )
    .default([{ code: "MAIN", name: "Main Campus" }]),
  theme: z
    .object({
      preset: z.string().default("jade"),
      primary: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #157A5C"),
      accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #E8992E"),
      sidebar: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #0E211A"),
      surface: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #F4F6F2"),
      radius: z.coerce.number().min(0).max(28).default(14),
      solid: z.boolean().default(true),
      layout: z.enum(["comfortable", "compact", "wide"]).default("comfortable"),
    })
    .optional(),
  institutionCode: z.string().optional(),
  institutionType: z.enum(["school", "college", "university", "academy"]).optional(),
  passPercent: z.coerce.number().min(1).max(100).optional(),
  supplyMaxSubjects: z.coerce.number().min(0).max(10).optional(),
  attendanceAlertPercent: z.coerce.number().min(1).max(100).optional(),
  holdSlipsAttendance: z.boolean().optional(),
  holdSlipsDues: z.boolean().optional(),
  studentIdMode: z.enum(["auto", "manual"]).optional(),
  employeeIdMode: z.enum(["auto", "manual"]).optional(),
  lateFeePercent: z.coerce.number().min(0).max(100).optional(),
  lateFeeGraceDays: z.coerce.number().min(0).max(90).optional(),
  maxCreditsPerSemester: z.coerce.number().min(1).max(60).optional(),
  creditHourFee: z.coerce.number().min(0).optional(),
  autoLateFees: z.boolean().optional(),
  lateFeeRepeat: z.enum(["once", "monthly"]).optional(),
  lateFeeMaxPercent: z.coerce.number().min(0).max(500).optional(),
  challanValidityDays: z.coerce.number().min(0).max(90).optional(),
  challanBanks: z.string().max(2000).optional(),
  challanNotes: z.string().max(4000).optional(),
  whtRate: z.coerce.number().min(0).max(100).optional(),
  logoUrl: z.string().optional(),
  motto: z.string().optional(),
  website: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  country: z.string().optional(),
  principalName: z.string().optional(),
  boardName: z.string().optional(),
  fax: z.string().optional(),
  optionLists: z
    .object({
      ledgerCategories: z.array(z.string()).default([]),
      inventoryCategories: z.array(z.string()).default([]),
      inventoryUnits: z.array(z.string()).default([]),
      inventoryLocations: z.array(z.string()).default([]),
      suppliers: z.array(z.string()).default([]),
      feeHeads: z.array(z.string()).default([]),
    })
    .default({
      ledgerCategories: [],
      inventoryCategories: [],
      inventoryUnits: [],
      inventoryLocations: [],
      suppliers: [],
      feeHeads: [],
    }),
  admissionPrefix: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{1,8}$/, "Admission prefix: 1–8 letters or digits")
    .optional(),
  receiptPrefix: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{1,8}$/, "Receipt prefix: 1–8 letters or digits")
    .optional(),
  udiseCode: z
    .string()
    .trim()
    .regex(/^(\d{11})?$/, "UDISE code must be 11 digits")
    .optional(),
});

export const optionListSchema = z.object({
  key: z.enum([
    "ledgerCategories",
    "inventoryCategories",
    "inventoryUnits",
    "inventoryLocations",
    "suppliers",
    "feeHeads",
  ]),
  value: z.string().trim().min(1).max(80),
});

/** Create a new academic year / session. */
export const academicSessionSchema = z.object({
  name: z.string().min(4).max(40),
  code: z.string().min(2).max(20).optional(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  notes: z.string().optional(),
  /** Make this session active immediately after create. */
  activate: z.boolean().default(false),
  /** Copy class structure from the named prior session (or the current active one). */
  copyClassesFrom: z.string().optional().nullable(),
});

export const sessionActionSchema = z.object({
  action: z.enum(["activate", "close", "reopen"]),
  /** When activating: copy class rows from this session name/id (optional). */
  copyClassesFrom: z.string().optional().nullable(),
});

export const ledgerSchema = z.object({
  type: z.enum(["income", "expense"]),
  category: z.string().min(1),
  title: z.string().min(1),
  amount: z.coerce.number().min(0),
  date: z.string().min(1),
  method: z.enum(["cash", "bank", "online", "cheque"]).optional(),
  reference: z.string().optional(),
  notes: z.string().optional(),
  branchCode: z.string().optional(),
  taxAmount: z.coerce.number().min(0).optional(),
});

export const accountSchema = z.object({
  /** Leave empty to get the next free code under the parent automatically. */
  code: z.union([z.literal(""), z.string().regex(/^\d+$/, "Account code must contain digits only")]).optional(),
  name: z.string().trim().min(2),
  bankName: z.string().trim().optional(),
  accountNumber: z.string().trim().optional(),
  details: z
    .object({
      provider: z.string().trim().optional(),
      consumerNumber: z.string().trim().optional(),
      meterNumber: z.string().trim().optional(),
      iban: z.string().trim().optional(),
      bankBranch: z.string().trim().optional(),
      contactPerson: z.string().trim().optional(),
      phone: z.string().trim().optional(),
      email: z.string().trim().optional(),
      address: z.string().trim().optional(),
      taxNumber: z.string().trim().optional(),
      notes: z.string().trim().optional(),
      sharePercent: z.coerce.number().min(0).max(100).optional(),
      cnic: z.string().trim().optional(),
    })
    .optional(),
  type: z.enum(["asset", "liability", "equity", "income", "expense"]),
  level: z.coerce.number().int().min(1).max(5),
  parentCode: z.string().optional().nullable(),
  isControl: z.boolean().default(false),
  isPosting: z.boolean().default(true),
  isCashBank: z.boolean().default(false),
  isActive: z.boolean().default(true),
  openingBalance: z.coerce.number().min(0).default(0),
  /** Omitted = the account's normal side (from its type). */
  openingBalanceSide: z.enum(["debit", "credit"]).optional(),
});

const voucherLineSchema = z
  .object({
    accountCode: z.string().min(1),
    debit: z.coerce.number().min(0).default(0),
    credit: z.coerce.number().min(0).default(0),
    narration: z.string().optional(),
  })
  .refine((line) => (line.debit > 0) !== (line.credit > 0), {
    message: "Each line must have either debit or credit",
  });

const invoiceItemSchema = z.object({
  description: z.string().min(1),
  quantity: z.coerce.number().positive(),
  rate: z.coerce.number().min(0),
  accountCode: z.string().optional(),
});

export const voucherSchema = z.object({
  voucherType: z.enum([
    "journal",
    "receipt",
    "payment",
    "contra",
    "sales_invoice",
    "purchase_invoice",
  ]),
  date: z.string().min(1),
  dueDate: z.string().optional().nullable(),
  branchCode: z.string().min(1),
  partyType: z.enum(["student", "teacher", "supplier", "other"]).optional().nullable(),
  partyId: z.string().optional().nullable(),
  partyName: z.string().optional(),
  narration: z.string().min(2),
  reference: z.string().optional(),
  isAdjusting: z.boolean().optional(),
  /** Own numbering for cash/bank payments & receipts and expense vouchers. */
  series: z.enum(["CPV", "BPV", "CRV", "BRV", "EXP"]).optional(),
  /** Leave empty (or as suggested) for the next auto number; a typed number must be unused. */
  number: z.string().trim().max(40).optional(),
  discountAmount: z.coerce.number().min(0).default(0),
  taxAmount: z.coerce.number().min(0).default(0),
  /** Which tax the tax amount is (e.g. "Withholding Tax @ 10%"). */
  taxName: z.string().trim().max(80).optional(),
  items: z.array(invoiceItemSchema).default([]),
  lines: z.array(voucherLineSchema).default([]),
  postNow: z.boolean().default(false),
});

export const voucherActionSchema = z.object({
  action: z.enum(["post", "void", "approve", "reject", "cancel", "reverse"]),
  reason: z.string().optional(),
});

export const inventorySchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  unit: z.string().default("pcs"),
  quantity: z.coerce.number().min(0).default(0),
  reorderLevel: z.coerce.number().min(0).default(5),
  unitCost: z.coerce.number().min(0).default(0),
  salePrice: z.coerce.number().min(0).default(0),
  location: z.string().optional(),
  supplier: z.string().optional(),
  notes: z.string().optional(),
  branchCode: z.string().optional(),
});

const stockVoucherItemSchema = z.object({
  itemId: z.string().min(1),
  quantity: z.coerce.number(),
  rate: z.coerce.number().min(0).default(0),
  description: z.string().max(200).optional(),
});

export const stockVoucherSchema = z.object({
  voucherType: z.enum([
    "purchase",
    "sales",
    "purchase_return",
    "sales_return",
    "transfer",
    "adjustment",
  ]),
  date: z.string().min(1),
  branchCode: z.string().min(1),
  toBranchCode: z.string().optional().nullable(),
  partyName: z.string().optional(),
  partyType: z.enum(["supplier", "customer"]).optional().nullable(),
  partyId: z.string().regex(/^[a-f0-9]{24}$/i).optional().nullable(),
  paymentMode: z.enum(["cash", "bank", "credit"]).optional().nullable(),
  settlementAccount: z.string().optional().nullable(),
  reference: z.string().optional(),
  narration: z.string().min(2),
  discountAmount: z.coerce.number().min(0).default(0),
  taxAmount: z.coerce.number().min(0).default(0),
  items: z.array(stockVoucherItemSchema).min(1),
  postNow: z.boolean().default(false),
});

export const leaveSchema = z.object({
  teacherId: z.string().min(1),
  employeeModel: z.enum(["Teacher", "Staff"]).default("Teacher"),
  leaveType: z.enum(["casual", "sick", "annual", "unpaid", "other"]),
  fromDate: z.string().min(1),
  toDate: z.string().min(1),
  days: z.coerce.number().min(1),
  reason: z.string().optional(),
  status: z.enum(["pending", "approved", "rejected"]).default("pending"),
});

export const studentLeaveSchema = z.object({
  studentId: z.string().min(1),
  leaveType: z.enum(["casual", "sick", "annual", "unpaid", "other"]),
  fromDate: z.string().min(1),
  toDate: z.string().min(1),
  reason: z.string().max(1000).optional(),
});

/** Name of the automatic deduction line for days without pay. */
export const ABSENT_HEAD = "Absent / unpaid leave";

const payLine = z.object({
  head: z.string().trim().min(1, "Each line needs a name").max(60),
  amount: z.coerce.number().finite().min(0),
});

const round2 = (n: number) => Math.round(n * 100) / 100;

export const payslipSchema = z
  .object({
    /** The employee's id; employeeModel says whether it is a teacher or a campus staff member. */
    teacherId: z.string().min(1),
    employeeModel: z.enum(["Teacher", "Staff"]).default("Teacher"),
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must use YYYY-MM format."),
    basic: z.coerce.number().finite().min(0),
    allowances: z.coerce.number().finite().min(0).default(0),
    deductions: z.coerce.number().finite().min(0).default(0),
    /** Itemised lines; when sent, their totals replace allowances / deductions. */
    earnings: z.array(payLine).max(30).optional(),
    deductionItems: z.array(payLine).max(30).optional(),
    workingDays: z.coerce.number().int().min(0).max(31).optional().nullable(),
    unpaidDays: z.coerce.number().min(0).max(31).optional().nullable(),
    paymentMethod: z.enum(["bank", "cash"]).optional(),
    /** Leave empty to use the default tax-free part (e.g. medical allowance). */
    exemptAllowance: z.coerce.number().finite().min(0).optional().nullable(),
    /** Leave empty to work out this month's salary tax from the tax slabs. */
    incomeTax: z.coerce.number().finite().min(0).optional().nullable(),
    status: z.enum(["draft", "paid", "pending"]).default("pending"),
    paidOn: z.string().optional().nullable(),
    notes: z.string().optional(),
    branchCode: z.string().optional(),
  })
  .transform((data) => {
    const earnings = data.earnings?.filter((l) => l.amount > 0);
    let deductionItems = data.deductionItems?.filter((l) => l.amount > 0 && !l.head.startsWith(ABSENT_HEAD));
    // Days without pay come off the basic salary, pro rata.
    const unpaid = data.unpaidDays || 0;
    const days = data.workingDays || 0;
    if (unpaid > 0 && days > 0) {
      const cut = round2((data.basic / days) * Math.min(unpaid, days));
      deductionItems = [...(deductionItems ?? []), { head: `${ABSENT_HEAD} (${unpaid} day${unpaid === 1 ? "" : "s"})`, amount: cut }];
    }
    return {
      ...data,
      earnings,
      deductionItems,
      allowances: earnings ? round2(earnings.reduce((t, l) => t + l.amount, 0)) : data.allowances,
      deductions: deductionItems ? round2(deductionItems.reduce((t, l) => t + l.amount, 0)) : data.deductions,
    };
  })
  .refine((data) => data.deductions <= data.basic + data.allowances, {
    message: "Total deductions cannot exceed basic salary plus allowances.",
    path: ["deductions"],
  });

export const noticeSchema = z.object({
  title: z.string().min(1),
  body: z.string().min(1),
  audience: z.enum(["all", "staff", "students", "parents", "class"]).default("all"),
  classId: z.string().optional().nullable(),
  priority: z.enum(["normal", "high", "urgent"]).default("normal"),
  publishDate: z.string().optional(),
  expiryDate: z.string().optional().nullable(),
});

/** Distance learning */
const courseItemSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/).optional(),
  type: z.enum(["video", "pdf", "note", "quiz", "assignment", "project"]),
  title: z.string().trim().min(1).max(200),
  required: z.boolean().default(true),
  url: z.string().max(2000).optional(),
  content: z.string().max(12000).optional(),
  lectureId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  materialId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  quizId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  homeworkId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  videoRequiredPercent: z.coerce.number().min(1).max(100).default(90),
  videoDurationSeconds: z.coerce.number().int().min(1).optional(),
});

export const courseSchema = z.object({
  code: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  mode: z.enum(["online", "hybrid", "distance"]).default("online"),
  level: z.enum(["certificate", "diploma", "short", "degree"]).default("certificate"),
  teacherId: z.string().optional().nullable(),
  durationWeeks: z.coerce.number().min(1).default(8),
  fee: z.coerce.number().min(0).default(0),
  maxSeats: z.coerce.number().min(1).default(40),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  status: z.enum(["draft", "open", "ongoing", "closed"]).default("open"),
  liveLink: z.string().optional(),
  thumbnail: z.string().max(2000).optional(),
  branchCode: z.string().optional(),
  audience: z.enum(["school", "external", "both"]).default("school"),
  credentialType: z.enum(["none", "certificate", "diploma"]).default("none"),
  minimumProgressPercent: z.coerce.number().min(0).max(100).default(100),
  assignmentRule: z.enum(["submission", "grading"]).default("grading"),
  issuerRoles: z.array(z.enum(["admin", "teacher"])).default(["admin"]),
  outline: z
    .array(
      z.object({
        id: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/).optional(),
        week: z.coerce.number().min(1),
        title: z.string().min(1),
        type: z.enum(["lecture", "lab", "project", "assessment"]).default("lecture"),
        description: z.string().optional(),
        deliverable: z.string().optional(),
        topics: z.array(z.object({
          id: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/).optional(),
          title: z.string().trim().min(1).max(200),
          items: z.array(courseItemSchema).max(100).optional().default([]),
        })).max(100).optional().default([]),
      })
    )
    .optional()
    .default([]),
});

export const externalLearnerSchema = z.object({
firstName: z.string().trim().min(1).max(100),
lastName: z.string().trim().max(100).default(""),
email: z.string().email(),
phone: z.string().trim().max(40).optional(),
branchCode: z.string().trim().max(20).optional(),
});

export const courseProgressActionSchema = z.discriminatedUnion("action", [
z.object({
  action: z.literal("open"),
  enrollmentId: z.string().regex(/^[a-f\d]{24}$/i),
  topicId: z.string().max(80).optional(),
  itemId: z.string().max(80).optional(),
}),
z.object({
  action: z.literal("complete-reading"),
  enrollmentId: z.string().regex(/^[a-f\d]{24}$/i),
  itemId: z.string().min(1).max(80),
}),
z.object({
  action: z.literal("video-progress"),
  enrollmentId: z.string().regex(/^[a-f\d]{24}$/i),
  topicId: z.string().max(80).optional(),
  itemId: z.string().min(1).max(80),
  positionSeconds: z.coerce.number().min(0).max(86400),
  durationSeconds: z.coerce.number().min(1).max(86400),
}),
]);

export const lectureSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().min(1),
  type: z.enum(["live", "recorded"]),
  teacherId: z.string().optional().nullable(),
  scheduledAt: z.string().optional().nullable(),
  durationMin: z.coerce.number().min(5).default(45),
  meetingUrl: z.string().optional(),
  recordingUrl: z.string().optional(),
  notes: z.string().optional(),
  status: z.enum(["scheduled", "live", "completed", "cancelled"]).default("scheduled"),
  order: z.coerce.number().min(1).default(1),
});

/** A course material: a private uploaded file or an http(s) link. */
export const materialSchema = z.object({
  courseId: z.string().min(1, "Choose a course"),
  lectureId: z.string().optional().nullable(),
  title: z.string().trim().min(1, "Give the material a title").max(200),
  description: z.string().trim().max(1000).optional(),
  source: z.enum(["file", "link"]),
  url: z
    .string()
    .trim()
    .refine((u) => /^https?:\/\/[^\s]+$/i.test(u) || /^\/api\/uploads\/files\/materials\/[\w-][\w.-]*$/.test(u) || /^\/uploads\/materials\/[\w-][\w.-]*$/.test(u), "Enter a web link starting with https://"),
  fileName: z.string().max(260).optional(),
  fileType: z.string().max(30).default("other"),
  size: z.coerce.number().min(0).optional(),
});

export const enrollmentSchema = z.object({
  courseId: z.string().min(1),
  studentId: z.string().min(1),
  status: z.enum(["pending", "active", "completed", "dropped"]).default("active"),
  progress: z.coerce.number().min(0).max(100).default(0),
  feePaid: z.coerce.number().min(0).default(0),
  notes: z.string().optional(),
});

export const diplomaSchema = z.object({
  studentId: z.string().min(1),
  courseId: z.string().min(1),
  credentialType: z.enum(["certificate", "diploma"]).optional(),
  title: z.string().min(1),
  diplomaNo: z.string().min(1),
  issueDate: z.string().optional(),
  grade: z.string().optional(),
  status: z.enum(["issued", "revoked"]).default("issued"),
  notes: z.string().optional(),
});

/** Certificate programs: a named set of courses with one program-level award. */
export const programSchema = z.object({
  code: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  courseIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(12).refine((ids) => new Set(ids).size === ids.length, "A course can appear only once in a program"),
  level: z.enum(["certificate", "diploma", "short", "degree"]).default("certificate"),
  audience: z.enum(["school", "external", "both"]).default("both"),
  credentialType: z.enum(["certificate", "diploma"]).default("certificate"),
  issuerRoles: z.array(z.enum(["admin", "teacher"])).min(1).default(["admin"]),
  status: z.enum(["draft", "open", "closed"]).default("open"),
  thumbnail: z.string().max(2000).optional(),
  branchCode: z.string().trim().max(20).optional(),
  stage: z.enum(["play", "primary", "middle", "short", "certificate", "diploma", "degree", "custom"]).optional(),
  academicSession: z.string().trim().max(20).optional(),
  intake: z.string().trim().max(60).optional(),
  language: z.string().trim().max(40).optional(),
});

export const programAwardSchema = z.object({
  studentId: z.string().min(1),
  programId: z.string().min(1),
  credentialType: z.enum(["certificate", "diploma"]).optional(),
  title: z.string().trim().min(1).max(200),
  awardNo: z.string().trim().min(1).max(80),
  issueDate: z.string().optional(),
  status: z.enum(["issued", "revoked"]).default("issued"),
  notes: z.string().optional(),
});

export const quizSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().min(1),
  passPercent: z.coerce.number().min(1).max(100).default(50),
  attemptLimit: z.coerce.number().int().min(0).max(100).default(0),
  durationMin: z.coerce.number().int().min(0).max(600).default(0),
  questions: z
    .array(
      z.object({
        prompt: z.string().trim().min(1),
        options: z.array(z.string().trim().min(1)).min(2),
        correctIndex: z.coerce.number().int().min(0),
      })
    )
    .min(1)
    .superRefine((questions, ctx) => {
      questions.forEach((question, index) => {
        if (question.correctIndex >= question.options.length) {
          ctx.addIssue({ code: "custom", path: [index, "correctIndex"], message: "Correct option must point to an available choice" });
        }
      });
    }),
  active: z.boolean().default(true),
});

export const quizAttemptSchema = z.object({
  action: z.enum(["start", "save", "submit"]),
  quizId: z.string().optional(),
  attemptId: z.string().optional(),
  answers: z.array(z.coerce.number().int().min(-1)).optional(),
}).superRefine((value, ctx) => {
  if (value.action === "start" && !value.quizId) ctx.addIssue({ code: "custom", path: ["quizId"], message: "Choose a quiz" });
  if (value.action !== "start" && (!value.attemptId || !value.answers?.length)) ctx.addIssue({ code: "custom", path: ["answers"], message: "Quiz attempt and answers are required" });
});

/** Public website (CMS) */
const blockSchema = z.object({
  title: z.string().min(1),
  text: z.string().optional(),
  icon: z.string().optional(),
});

const publicLinkSchema = z.string().trim().refine((url) => !url || /^https:\/\/[^\s]+$/i.test(url), "Use an HTTPS URL").optional();

export const siteContentSchema = z.object({
  brandName: z.string().min(1),
  tagline: z.string().min(1),
  heroTitle: z.string().min(1),
  heroSubtitle: z.string().min(1),
  heroCtaLabel: z.string().default("Apply Now"),
  aboutTitle: z.string().min(1),
  aboutBody: z.string().min(1),
  features: z.array(blockSchema).default([]),
  stats: z.array(blockSchema).default([]),
  admissionsTitle: z.string().min(1),
  admissionsBody: z.string().min(1),
  contactTitle: z.string().min(1),
  contactBody: z.string().min(1),
  facebook: publicLinkSchema,
  instagram: publicLinkSchema,
  youtube: publicLinkSchema,
  linkedin: publicLinkSchema,
  whatsapp: publicLinkSchema,
  layout: z.enum(["classic", "editorial"]).default("classic"),
  slides: z.array(z.object({
    imageUrl: z.string().refine((url) => url.startsWith("/") || /^https:\/\//i.test(url), "Use an HTTPS or local image URL"),
    title: z.string().min(1),
    subtitle: z.string().optional(),
    credit: z.string().optional(),
  })).max(8).default([]),
  showCourses: z.boolean().default(true),
  published: z.boolean().default(true),
});

/** Pakistani CNIC / Form-B: 12345-1234567-1 (hyphens optional). */
const cnicRegex = /^(\d{5}-?\d{7}-?\d{1}|\d{13})$/;

export const admissionSchema = z.object({
  applicantName: z.string().min(2, "Student name is required"),
  gender: z.enum(["male", "female", "other"]).optional(),
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  placeOfBirth: z.string().optional(),
  nationality: z.string().optional(),
  religion: z.string().optional(),
  bloodGroup: z.string().optional(),
  studentCnic: z
    .string()
    .default("")
    .refine((v) => !v || cnicRegex.test(v.replace(/\s/g, "")), {
      message: "Student CNIC / Form-B must be like 12345-1234567-1",
    }),
  previousSchool: z.string().optional(),
  previousClass: z.string().optional(),
  lastResult: z.string().optional(),
  hasPreviousEducation: z.boolean().default(false),
  photoData: z.string().regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Upload a JPG, PNG or WebP photo").max(700000, "Photo is too large"),
  guardianName: z.string().min(2, "Father / guardian name is required"),
  guardianRelation: z.enum(["father", "mother", "guardian", "other"]).default("father"),
  guardianCnic: z
    .string()
    .min(5, "Guardian CNIC is required")
    .refine((v) => cnicRegex.test(v.replace(/\s/g, "")), {
      message: "Guardian CNIC must be like 12345-1234567-1",
    }),
  guardianPhone: z.string().optional(),
  guardianEmail: z.string().email().optional().or(z.literal("")),
  guardianOccupation: z.string().optional(),
  motherName: z.string().optional(),
  motherCnic: z
    .string()
    .default("")
    .refine((v) => !v || cnicRegex.test(v.replace(/\s/g, "")), {
      message: "Mother CNIC must be like 12345-1234567-1",
    }),
  motherPhone: z.string().optional(),
  motherOccupation: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().min(10, "Valid mobile number is required"),
  whatsapp: z.string().optional(),
  address: z.string().min(5, "Home address is required"),
  city: z.string().min(2, "City is required"),
  province: z.string().optional(),
  postalCode: z.string().optional(),
  emergencyName: z.string().optional(),
  emergencyPhone: z.string().optional(),
  emergencyRelation: z.string().optional(),
  branchCode: z.string().min(1, "Select a campus"),
  academicYear: z.string().optional(),
  interest: z.enum(["school", "course"]).default("school"),
  classApplied: z.string().optional(),
  courseId: z.string().optional().nullable(),
  transportRequired: z.boolean().default(false),
  medicalNotes: z.string().optional(),
  howHeard: z.string().optional(),
  message: z.string().optional(),
  declaration: z
    .boolean()
    .refine((v) => v === true, { message: "You must accept the declaration to apply" }),
}).superRefine((value, ctx) => {
  if (value.hasPreviousEducation && !value.previousSchool?.trim()) ctx.addIssue({ code: "custom", path: ["previousSchool"], message: "Enter the previous school or college" });
  if (value.hasPreviousEducation && !value.previousClass?.trim()) ctx.addIssue({ code: "custom", path: ["previousClass"], message: "Enter the last class attended" });
});

export const admissionStatusSchema = z.object({
  status: z.enum([
    "new",
    "contacted",
    "test",
    "merit",
    "waiting",
    "offered",
    "enrolled",
    "rejected",
  ]),
});
