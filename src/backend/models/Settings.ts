import { Schema, models, model } from "mongoose";

export interface IBranch {
  code: string;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  /** Set when the campus has its own logo (stored in Settings.branchLogos). */
  logoUpdatedAt?: Date;
}

export interface IOptionLists {
  ledgerCategories: string[];
  inventoryCategories: string[];
  inventoryUnits: string[];
  inventoryLocations: string[];
  suppliers: string[];
  feeHeads: string[];
}

export interface ITheme {
  preset: string;
  primary: string;
  accent: string;
  sidebar: string;
  surface: string;
  radius: number;
  solid: boolean;
  layout?: "comfortable" | "compact" | "wide";
}

/** Singleton-style school settings — profile, tax, branches, theme (lean hub). */
export type SalaryTaxConfig = {
  preset: string;
  /** Month the tax year starts (7 = July for Pakistan, 4 = April for India). */
  yearStartMonth: number;
  /** Progressive brackets on yearly taxable salary: rate % applies to the part above `from`. */
  slabs: { from: number; rate: number }[];
  /** Taken off yearly salary before tax (e.g. India standard deduction). */
  standardDeduction: number;
  /** No tax when yearly taxable salary is at or below this (e.g. India rebate u/s 87A). */
  rebateUpTo: number;
  /** Added on top of the tax (e.g. India 4% health & education cess). */
  cessPercent: number;
  /** Medical allowance up to this % of basic is exempt (Pakistan: 10%). */
  medicalExemptPercent: number;
  certificateTitle: string;
};

export type MessagingConfig = {
  /** none = WhatsApp click-to-send by staff; twilio / http = sent automatically by a gateway. */
  provider: "none" | "twilio" | "http";
  channel: "sms" | "whatsapp";
  /** Country calling code added to local numbers (92 Pakistan, 91 India). */
  countryCode: string;
  twilioSid?: string;
  twilioToken?: string;
  twilioFrom?: string;
  /** Gateway link with {to} and {message}, e.g. https://sms.example.com/send?to={to}&text={message}&key=… */
  httpUrl?: string;
  httpMethod?: "GET" | "POST";
  templates: { absence: string; fee: string; result: string; datesheet: string };
};

export interface ISettings {
  schoolName: string;
  registrationNo?: string;
  /** Employer tax number printed on salary tax certificates (NTN / TAN). */
  employerTaxNumber?: string;
  /** Salary income-tax rules used for payslips and the yearly certificate. */
  salaryTax?: SalaryTaxConfig;
  academicYear: string;
  feeDueDay: number;
  autoMonthlyFees?: boolean;
  feeGenerateDay?: number;
  lastAutoFeeMonth?: string;
  autoMonthlyPayroll?: boolean;
  payrollGenerateDay?: number;
  lastAutoPayrollMonth?: string;
  payrollClaimAt?: Date;
  address?: string;
  phone?: string;
  email?: string;
  currency: string;
  smsFeeReminders: boolean;
  whatsappAttendance: boolean;
  messaging?: MessagingConfig;
  emailResults: boolean;
  primaryColor?: string;
  /** Tax / GST */
  taxEnabled: boolean;
  taxName: string;
  taxRate: number;
  taxInclusive: boolean;
  /** Multi-campus */
  defaultBranchCode: string;
  branches: IBranch[];
  /** Campus logos (data URLs) keyed by branch code. */
  branchLogos?: Record<string, string>;
  /** Admin-managed reusable dropdown values. */
  optionLists: IOptionLists;
  /** Look & feel applied across the dashboard, login and public site. */
  theme: ITheme;
  /** Multi-tenant prep — maps this deployment to an Institution code. */
  institutionCode?: string;
  institutionType?: "school" | "college" | "university" | "academy";
  /** Automation thresholds used across promotion & attendance alerts. */
  passPercent?: number;
  /** Failed in up to this many subjects = eligible for a supplementary exam (0 = no supply). */
  supplyMaxSubjects?: number;
  attendanceAlertPercent?: number;
  /** Do not print exam roll slips for students below the attendance % above. */
  holdSlipsAttendance?: boolean;
  /** Do not print exam roll slips for students with fee dues from before the exam term. */
  holdSlipsDues?: boolean;
  /** Business ID generation — auto suggests/allocates; manual requires typed code. */
  studentIdMode?: "auto" | "manual";
  employeeIdMode?: "auto" | "manual";
  /** Late fee engine — percent of unpaid balance after grace days. */
  lateFeePercent?: number;
  lateFeeGraceDays?: number;
  /** College / university: most credit hours a student may register for in one semester. */
  maxCreditsPerSemester?: number;
  /** Tuition per credit hour; when set, semester registration raises the tuition voucher. */
  creditHourFee?: number;
  /** Charge late fees automatically every day without anyone pressing a button. */
  autoLateFees?: boolean;
  /** once = a single charge; monthly = charge again for every further 30 days overdue. */
  lateFeeRepeat?: "once" | "monthly";
  /** Upper limit on total late fees, as % of the voucher amount (0 = no limit). */
  lateFeeMaxPercent?: number;
  /** Fee challan: days after the due date the challan stays valid (its expiry date). */
  challanValidityDays?: number;
  /** One-time fee heads charged when an applicant submits an admission form. */
  admissionFeeStructure?: { head: string; amount: number }[];
  admissionDueDays?: number;
  /** Fee challan: banks / accounts where fee can be deposited, one per line. */
  challanBanks?: string;
  /** Fee challan: "Important notes" printed on every copy, one per line. */
  challanNotes?: string;
  /** Withholding tax % for vendor payments (FBR-style). */
  whtRate?: number;
  /** Prefix for auto-generated admission numbers, e.g. ADM → ADM-MAIN-2026-00001. */
  admissionPrefix?: string;
  /** Prefix for fee receipt numbers, e.g. RCP → RCP-MAIN-2026-00001. */
  receiptPrefix?: string;
  /** UDISE+ school code (India) — printed on transfer certificates. */
  udiseCode?: string;
  /** School logo as a data URL; excluded from normal reads, served by /api/settings/logo. */
  logoData?: string;
  logoUpdatedAt?: Date;
  /** Older versions kept the logo here as a data URL; moved to logoData on first read. */
  logoUrl?: string;
  motto?: string;
  website?: string;
  documentSignatures?: Record<string, { dataUrl: string; updatedAt: Date }>;
  city?: string;
  province?: string;
  country?: string;
  principalName?: string;
  boardName?: string;
  fax?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BranchSchema = new Schema<IBranch>(
  {
    code: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    address: String,
    phone: String,
    email: String,
    logoUpdatedAt: Date,
  },
  { _id: false }
);

const SettingsSchema = new Schema<ISettings>(
  {
    schoolName: { type: String, required: true, default: "My School" },
    registrationNo: String,
    employerTaxNumber: String,
    salaryTax: { type: Schema.Types.Mixed },
    academicYear: { type: String, default: "2026–27" },
    feeDueDay: { type: Number, default: 25, min: 1, max: 28 },
    autoMonthlyFees: { type: Boolean, default: false },
    feeGenerateDay: { type: Number, default: 1, min: 1, max: 28 },
    lastAutoFeeMonth: { type: String, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    autoMonthlyPayroll: { type: Boolean, default: false },
    payrollGenerateDay: { type: Number, default: 28, min: 1, max: 28 },
    lastAutoPayrollMonth: { type: String },
    payrollClaimAt: Date,
    address: String,
    phone: String,
    email: String,
    currency: { type: String, default: "PKR" },
    smsFeeReminders: { type: Boolean, default: true },
    whatsappAttendance: { type: Boolean, default: true },
    messaging: { type: Schema.Types.Mixed, select: false },
    /** Campus logos as data URLs, keyed by branch code (served by /api/settings/logo?branch=). */
    branchLogos: { type: Schema.Types.Mixed, select: false },
    emailResults: { type: Boolean, default: false },
    primaryColor: { type: String, default: "#157A5C" },
    taxEnabled: { type: Boolean, default: false },
    taxName: { type: String, default: "GST" },
    taxRate: { type: Number, default: 0, min: 0, max: 100 },
    taxInclusive: { type: Boolean, default: true },
    defaultBranchCode: { type: String, default: "MAIN", uppercase: true },
    branches: {
      type: [BranchSchema],
      default: [{ code: "MAIN", name: "Main Campus" }],
    },
    optionLists: {
      ledgerCategories: {
        type: [String],
        default: ["Student Fees", "Distance Learning", "Donations", "Payroll", "Inventory / Store", "Utilities", "Maintenance"],
      },
      inventoryCategories: {
        type: [String],
        default: ["Stationery", "Uniforms", "Books", "IT Equipment", "Lab Supplies", "Furniture", "Sports"],
      },
      inventoryUnits: {
        type: [String],
        default: ["pcs", "box", "pack", "set", "kg", "litre", "ream"],
      },
      inventoryLocations: {
        type: [String],
        default: ["Main Store", "Office", "Library", "Computer Lab", "Science Lab"],
      },
      suppliers: { type: [String], default: [] },
      feeHeads: {
        type: [String],
        default: ["Tuition Fee", "Admission Fee", "Exam Fee", "Transport Fee", "Library Fee", "Course Fee"],
      },
    },
    theme: {
      preset: { type: String, default: "jade" },
      primary: { type: String, default: "#157A5C" },
      accent: { type: String, default: "#E8992E" },
      sidebar: { type: String, default: "#0E211A" },
      surface: { type: String, default: "#F4F6F2" },
      radius: { type: Number, default: 14, min: 0, max: 28 },
      solid: { type: Boolean, default: true },
      layout: { type: String, enum: ["comfortable", "compact", "wide"], default: "comfortable" },
    },
    institutionCode: { type: String, uppercase: true, trim: true, default: "MAIN" },
    institutionType: {
      type: String,
      enum: ["school", "college", "university", "academy"],
      default: "school",
    },
    passPercent: { type: Number, default: 40, min: 1, max: 100 },
    supplyMaxSubjects: { type: Number, default: 2, min: 0, max: 10 },
    attendanceAlertPercent: { type: Number, default: 75, min: 1, max: 100 },
    holdSlipsAttendance: { type: Boolean, default: false },
    holdSlipsDues: { type: Boolean, default: false },
    studentIdMode: { type: String, enum: ["auto", "manual"], default: "auto" },
    employeeIdMode: { type: String, enum: ["auto", "manual"], default: "auto" },
    lateFeePercent: { type: Number, default: 5, min: 0, max: 100 },
    lateFeeGraceDays: { type: Number, default: 7, min: 0, max: 90 },
    maxCreditsPerSemester: { type: Number, default: 21, min: 1, max: 60 },
    creditHourFee: { type: Number, default: 0, min: 0 },
    autoLateFees: { type: Boolean, default: false },
    lateFeeRepeat: { type: String, enum: ["once", "monthly"], default: "once" },
    lateFeeMaxPercent: { type: Number, default: 0, min: 0, max: 500 },
    challanValidityDays: { type: Number, default: 5, min: 0, max: 90 },
    admissionFeeStructure: { type: [{ head: { type: String, required: true }, amount: { type: Number, required: true, min: 0 } }], default: [] },
    admissionDueDays: { type: Number, default: 7, min: 1, max: 90 },
    challanBanks: { type: String, trim: true, default: "" },
    challanNotes: { type: String, trim: true, default: "" },
    whtRate: { type: Number, default: 0, min: 0, max: 100 },
    admissionPrefix: { type: String, uppercase: true, trim: true, default: "STD" },
    receiptPrefix: { type: String, uppercase: true, trim: true, default: "RCP" },
    udiseCode: { type: String, trim: true },
    logoData: { type: String, select: false },
    logoUpdatedAt: Date,
    logoUrl: String,
    motto: String,
    website: String,
    documentSignatures: { type: Schema.Types.Mixed, select: false },
    city: String,
    province: String,
    country: { type: String, default: "Pakistan" },
    principalName: String,
    boardName: String,
    fax: String,
  },
  { timestamps: true }
);

export const Settings = models.Settings || model<ISettings>("Settings", SettingsSchema);
