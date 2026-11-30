/**
 * Normalized fee module. Additive only; legacy Fee documents remain live until
 * an audited migration and API cutover are approved.
 */
import { Schema, model, models, Types } from "mongoose";

export interface IFeeHead {
  institutionCode: string;
  code: string;
  name: string;
  incomeAccountCode?: string;
  isTaxable: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const FeeHeadSchema = new Schema<IFeeHead>({
  institutionCode: { type: String, required: true, uppercase: true, trim: true, default: "MAIN" },
  code: { type: String, required: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  incomeAccountCode: { type: String, trim: true },
  isTaxable: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });
FeeHeadSchema.index({ institutionCode: 1, code: 1 }, { unique: true });

export const FeeHead = models.FeeHead || model<IFeeHead>("FeeHead", FeeHeadSchema);

export type FeeInvoiceStatus = "draft" | "issued" | "partial" | "paid" | "overdue" | "cancelled" | "written_off";

export interface IFeeInvoice {
  legacyFeeId?: Types.ObjectId;
  studentId: Types.ObjectId;
  institutionCode: string;
  campusId?: Types.ObjectId;
  academicSessionId?: Types.ObjectId;
  number: string;
  title: string;
  issueDate: Date;
  dueDate: Date;
  billingMonth?: string;
  status: FeeInvoiceStatus;
  grossAmount: number;
  discountAmount: number;
  lateFeeAmount: number;
  paidAmount: number;
  balanceAmount: number;
  issueBatch?: string;
  sourceType?: string;
  sourceId?: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const FeeInvoiceSchema = new Schema<IFeeInvoice>({
  legacyFeeId: { type: Schema.Types.ObjectId, ref: "Fee", unique: true, sparse: true },
  studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
  institutionCode: { type: String, required: true, uppercase: true, trim: true, default: "MAIN" },
  campusId: { type: Schema.Types.ObjectId, ref: "Campus", index: true },
  academicSessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", index: true },
  number: { type: String, required: true, trim: true },
  title: { type: String, required: true, trim: true },
  issueDate: { type: Date, required: true },
  dueDate: { type: Date, required: true },
  billingMonth: { type: String, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
  status: { type: String, enum: ["draft", "issued", "partial", "paid", "overdue", "cancelled", "written_off"], default: "draft" },
  grossAmount: { type: Number, required: true, min: 0 },
  discountAmount: { type: Number, default: 0, min: 0 },
  lateFeeAmount: { type: Number, default: 0, min: 0 },
  paidAmount: { type: Number, default: 0, min: 0 },
  balanceAmount: { type: Number, required: true, min: 0 },
  issueBatch: { type: String, trim: true, index: true },
  sourceType: { type: String, trim: true },
  sourceId: { type: String, trim: true },
  createdBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
FeeInvoiceSchema.index({ institutionCode: 1, number: 1 }, { unique: true });
FeeInvoiceSchema.index({ institutionCode: 1, campusId: 1, billingMonth: 1, status: 1 });

export const FeeInvoice = models.FeeInvoice || model<IFeeInvoice>("FeeInvoice", FeeInvoiceSchema);

export interface IFeeInvoiceLine {
  invoiceId: Types.ObjectId;
  feeHeadId?: Types.ObjectId;
  description: string;
  quantity: number;
  unitAmount: number;
  amount: number;
  taxCode?: string;
  taxAccountCode?: string;
  createdAt: Date;
  updatedAt: Date;
}

const FeeInvoiceLineSchema = new Schema<IFeeInvoiceLine>({
  invoiceId: { type: Schema.Types.ObjectId, ref: "FeeInvoice", required: true, index: true },
  feeHeadId: { type: Schema.Types.ObjectId, ref: "FeeHead" },
  description: { type: String, required: true, trim: true },
  quantity: { type: Number, default: 1, min: 0.0001 },
  unitAmount: { type: Number, required: true, min: 0 },
  amount: { type: Number, required: true, min: 0 },
  taxCode: { type: String, trim: true },
  taxAccountCode: { type: String, trim: true },
}, { timestamps: true });
FeeInvoiceLineSchema.index({ invoiceId: 1, feeHeadId: 1 });

export const FeeInvoiceLine = models.FeeInvoiceLine || model<IFeeInvoiceLine>("FeeInvoiceLine", FeeInvoiceLineSchema);

export type FeePaymentMethod = "cash" | "card" | "bank" | "online";

export interface IFeeReceipt {
  studentId: Types.ObjectId;
  institutionCode: string;
  receiptNo: string;
  amount: number;
  receivedAt: Date;
  method: FeePaymentMethod;
  receivedBy?: Types.ObjectId;
  note?: string;
  legacyFeeId?: Types.ObjectId;
  legacyPaymentIndex?: number;
  accountingVoucherId?: Types.ObjectId;
  status: "posted" | "reversed" | "void";
  createdAt: Date;
  updatedAt: Date;
}

const FeeReceiptSchema = new Schema<IFeeReceipt>({
  studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
  institutionCode: { type: String, required: true, uppercase: true, trim: true, default: "MAIN" },
  receiptNo: { type: String, required: true, trim: true },
  amount: { type: Number, required: true, min: 0.01 },
  receivedAt: { type: Date, required: true },
  method: { type: String, enum: ["cash", "card", "bank", "online"], required: true },
  receivedBy: { type: Schema.Types.ObjectId, ref: "User" },
  note: { type: String, trim: true },
  legacyFeeId: { type: Schema.Types.ObjectId, ref: "Fee", index: true },
  legacyPaymentIndex: { type: Number, min: 0 },
  accountingVoucherId: { type: Schema.Types.ObjectId, ref: "Voucher" },
  status: { type: String, enum: ["posted", "reversed", "void"], default: "posted" },
}, { timestamps: true });
FeeReceiptSchema.index({ institutionCode: 1, receiptNo: 1 }, { unique: true });
FeeReceiptSchema.index({ legacyFeeId: 1, legacyPaymentIndex: 1 }, {
  unique: true,
  partialFilterExpression: { legacyFeeId: { $type: "objectId" }, legacyPaymentIndex: { $type: "number" } },
});

export const FeeReceipt = models.FeeReceipt || model<IFeeReceipt>("FeeReceipt", FeeReceiptSchema);

export interface IFeePaymentAllocation {
  receiptId: Types.ObjectId;
  invoiceId: Types.ObjectId;
  amount: number;
  createdAt: Date;
  updatedAt: Date;
}

const FeePaymentAllocationSchema = new Schema<IFeePaymentAllocation>({
  receiptId: { type: Schema.Types.ObjectId, ref: "FeeReceipt", required: true, index: true },
  invoiceId: { type: Schema.Types.ObjectId, ref: "FeeInvoice", required: true, index: true },
  amount: { type: Number, required: true, min: 0.01 },
}, { timestamps: true });
FeePaymentAllocationSchema.index({ receiptId: 1, invoiceId: 1 }, { unique: true });

export const FeePaymentAllocation = models.FeePaymentAllocation || model<IFeePaymentAllocation>("FeePaymentAllocation", FeePaymentAllocationSchema);

export interface IStudentConcession {
  studentId: Types.ObjectId;
  feeHeadId?: Types.ObjectId;
  institutionCode: string;
  campusId?: Types.ObjectId;
  type: "percentage" | "fixed";
  value: number;
  reason: string;
  effectiveFrom: Date;
  effectiveTo?: Date;
  status: "active" | "expired" | "cancelled";
  approvedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StudentConcessionSchema = new Schema<IStudentConcession>({
  studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
  feeHeadId: { type: Schema.Types.ObjectId, ref: "FeeHead" },
  institutionCode: { type: String, required: true, uppercase: true, trim: true, default: "MAIN" },
  campusId: { type: Schema.Types.ObjectId, ref: "Campus" },
  type: { type: String, enum: ["percentage", "fixed"], required: true },
  value: { type: Number, required: true, min: 0 },
  reason: { type: String, required: true, trim: true },
  effectiveFrom: { type: Date, required: true },
  effectiveTo: Date,
  status: { type: String, enum: ["active", "expired", "cancelled"], default: "active" },
  approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
StudentConcessionSchema.index({ studentId: 1, feeHeadId: 1, status: 1, effectiveFrom: 1 });

export const StudentConcession = models.StudentConcession || model<IStudentConcession>("StudentConcession", StudentConcessionSchema);
