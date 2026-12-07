/**
 * Professional accounting core: 5-level COA + double-entry vouchers.
 * Voucher lines and invoice items are embedded for atomic posting.
 */
import { Schema, models, model, Types } from "mongoose";
import type { LedgerSource } from "./Ledger";

export type AccountType = "asset" | "liability" | "equity" | "income" | "expense";
export type AccountNature = "debit" | "credit";

export type AccountDetails = {
  provider?: string;
  consumerNumber?: string;
  meterNumber?: string;
  iban?: string;
  bankBranch?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  taxNumber?: string;
  notes?: string;
  /** Partners / owners: profit-sharing percentage and identity. */
  sharePercent?: number;
  cnic?: string;
  /** A partner's drawings account points back to their capital account code. */
  partnerOf?: string;
};

export interface IAccount {
  code: string;
  name: string;
  type: AccountType;
  nature: AccountNature;
  level: 1 | 2 | 3 | 4 | 5;
  parentCode?: string;
  isControl: boolean;
  isPosting: boolean;
  isCashBank: boolean;
  /** Bank accounts: which bank and which account number money moves through. */
  bankName?: string;
  accountNumber?: string;
  /** Set when this account is a supplier's or customer's own ledger. */
  partyType?: "supplier" | "customer";
  partyId?: string;
  /** Extra details asked for by the kind of account, e.g. a utility's consumer number or a bank's IBAN. */
  details?: AccountDetails;
  isActive: boolean;
  systemKey?: string;
  openingBalance: number;
  openingBalanceSide: AccountNature;
  branchOpenings?: { branchCode: string; amount: number; side: AccountNature }[];
  createdAt: Date;
  updatedAt: Date;
}

const AccountSchema = new Schema<IAccount>(
  {
    code: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["asset", "liability", "equity", "income", "expense"],
      required: true,
    },
    nature: { type: String, enum: ["debit", "credit"], required: true },
    level: { type: Number, min: 1, max: 5, required: true },
    parentCode: { type: String, trim: true },
    isControl: { type: Boolean, default: true },
    isPosting: { type: Boolean, default: false },
    isCashBank: { type: Boolean, default: false },
    bankName: { type: String, trim: true },
    accountNumber: { type: String, trim: true },
    partyType: { type: String, enum: ["supplier", "customer"] },
    partyId: { type: String, index: true, sparse: true },
    details: {
      provider: String,
      consumerNumber: String,
      meterNumber: String,
      iban: String,
      bankBranch: String,
      contactPerson: String,
      phone: String,
      email: String,
      address: String,
      taxNumber: String,
      notes: String,
      sharePercent: Number,
      cnic: String,
      partnerOf: String,
    },
    isActive: { type: Boolean, default: true },
    systemKey: { type: String, sparse: true, unique: true },
    openingBalance: { type: Number, default: 0, min: 0 },
    openingBalanceSide: { type: String, enum: ["debit", "credit"], default: "debit" },
    branchOpenings: {
      type: [{ _id: false, branchCode: { type: String, required: true, uppercase: true }, amount: { type: Number, required: true, min: 0 },
        side: { type: String, enum: ["debit", "credit"], required: true } }],
      default: undefined,
    },
  },
  { timestamps: true }
);

AccountSchema.index({ parentCode: 1, code: 1 });
AccountSchema.index({ type: 1, isPosting: 1, isActive: 1 });

export const Account = models.Account || model<IAccount>("Account", AccountSchema);

export type VoucherStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "posted"
  | "rejected"
  | "cancelled"
  | "reversed"
  | "void";

export type VoucherType =
  | "journal"
  | "receipt"
  | "payment"
  | "contra"
  | "sales_invoice"
  | "purchase_invoice";

export interface IVoucherLine {
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  narration?: string;
}

export interface IInvoiceItem {
  description: string;
  quantity: number;
  rate: number;
  amount: number;
  accountCode?: string;
}

export interface IVoucher {
  number: string;
  voucherType: VoucherType;
  status: VoucherStatus;
  date: Date;
  dueDate?: Date;
  branchCode: string;
  companyId?: string;
  financialYear?: string;
  partyType?: "student" | "teacher" | "supplier" | "customer" | "other";
  partyId?: Types.ObjectId | string;
  partyName?: string;
  narration: string;
  reference?: string;
  /** Period-end adjusting entry (accruals, depreciation…) — shown separately in the adjusted trial balance. */
  isAdjusting?: boolean;
  /** Numbering series: CPV, BPV, CRV, BRV, EXP, PAY (each has its own running number). */
  series?: string;
  currency: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  taxName?: string;
  grandTotal: number;
  items: IInvoiceItem[];
  lines: IVoucherLine[];
  sourceType: LedgerSource;
  sourceId?: string;
  createdBy?: Types.ObjectId;
  postedBy?: Types.ObjectId;
  postedAt?: Date;
  voidedBy?: Types.ObjectId;
  voidedAt?: Date;
  voidReason?: string;
  approvalStatus?: "pending" | "approved" | "rejected";
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;
  rejectedBy?: Types.ObjectId;
  rejectedAt?: Date;
  rejectionReason?: string;
  aiConfidence?: number;
  aiExtractedData?: Record<string, unknown>;
  aiModelResponse?: string;
  originalMessage?: string;
  originalImageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const VoucherLineSchema = new Schema<IVoucherLine>(
  {
    accountCode: { type: String, required: true, trim: true },
    accountName: { type: String, required: true, trim: true },
    debit: { type: Number, min: 0, default: 0 },
    credit: { type: Number, min: 0, default: 0 },
    narration: String,
  },
  { _id: false }
);

const InvoiceItemSchema = new Schema<IInvoiceItem>(
  {
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0.01 },
    rate: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 },
    accountCode: String,
  },
  { _id: false }
);

const VoucherSchema = new Schema<IVoucher>(
  {
    number: { type: String, required: true, unique: true, trim: true },
    voucherType: {
      type: String,
      enum: ["journal", "receipt", "payment", "contra", "sales_invoice", "purchase_invoice"],
      required: true,
    },
    status: {
      type: String,
      enum: ["draft", "pending_approval", "approved", "posted", "rejected", "cancelled", "reversed", "void"],
      default: "draft",
    },
    date: { type: Date, required: true },
    dueDate: Date,
    branchCode: { type: String, required: true, uppercase: true, trim: true },
    companyId: { type: String, trim: true },
    financialYear: { type: String, trim: true },
    partyType: { type: String, enum: ["student", "teacher", "supplier", "customer", "other"] },
    partyId: Schema.Types.Mixed,
    partyName: String,
    narration: { type: String, required: true, trim: true },
    reference: String,
    isAdjusting: { type: Boolean, default: false },
    series: { type: String, enum: ["CPV", "BPV", "CRV", "BRV", "EXP", "PAY"] },
    currency: { type: String, default: "PKR" },
    subtotal: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    taxName: String,
    grandTotal: { type: Number, default: 0, min: 0 },
    items: { type: [InvoiceItemSchema], default: [] },
    lines: { type: [VoucherLineSchema], required: true },
    sourceType: {
      type: String,
      enum: ["manual", "fee", "payslip", "inventory", "elearning", "ai", "whatsapp", "other"],
      default: "manual",
    },
    sourceId: String,
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    postedBy: { type: Schema.Types.ObjectId, ref: "User" },
    postedAt: Date,
    voidedBy: { type: Schema.Types.ObjectId, ref: "User" },
    voidedAt: Date,
    voidReason: String,
    approvalStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: Date,
    rejectedBy: { type: Schema.Types.ObjectId, ref: "User" },
    rejectedAt: Date,
    rejectionReason: String,
    aiConfidence: { type: Number, min: 0, max: 100 },
    aiExtractedData: { type: Schema.Types.Mixed },
    aiModelResponse: String,
    originalMessage: String,
    originalImageUrl: String,
  },
  { timestamps: true }
);

VoucherSchema.index(
  { sourceType: 1, sourceId: 1 },
  { unique: true, partialFilterExpression: { sourceId: { $type: "string" } } }
);
VoucherSchema.index({ date: -1, branchCode: 1, status: 1 });
VoucherSchema.index({ voucherType: 1, status: 1 });

export const Voucher = models.Voucher || model<IVoucher>("Voucher", VoucherSchema);

interface IAccountingCounter {
  _id: string;
  seq: number;
}

const AccountingCounterSchema = new Schema<IAccountingCounter>({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

export const AccountingCounter =
  models.AccountingCounter ||
  model<IAccountingCounter>("AccountingCounter", AccountingCounterSchema);

/**
 * Monthly budget per income / expense account, for one campus or (branchCode "") the
 * whole school. Budget vs Actual multiplies it by the months in the chosen period.
 */
export interface IBudget {
  branchCode: string;
  lines: { accountCode: string; monthly: number }[];
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const BudgetSchema = new Schema<IBudget>(
  {
    branchCode: { type: String, default: "", uppercase: true, trim: true, unique: true },
    lines: {
      type: [
        new Schema(
          {
            accountCode: { type: String, required: true, trim: true },
            monthly: { type: Number, required: true, min: 0 },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const Budget = models.Budget || model<IBudget>("Budget", BudgetSchema);

export type FixedBillStatus = "draft" | "approved" | "paused";

export interface IFixedBillDraft {
  name: string;
  billKind: "fixed" | "variable";
  branchCode: string;
  dueDay: number;
  amount: number;
  expenseAccountCode: string;
  payableAccountCode?: string;
  status: FixedBillStatus;
  lastGeneratedMonth?: string;
  history: {
    month: string;
    amount: number;
    voucherId?: Types.ObjectId;
    status: "draft-created" | "failed";
    message?: string;
    at: Date;
  }[];
  createdBy?: Types.ObjectId;
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FixedBillDraftSchema = new Schema<IFixedBillDraft>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    billKind: { type: String, enum: ["fixed", "variable"], required: true },
    branchCode: { type: String, required: true, uppercase: true, trim: true },
    dueDay: { type: Number, required: true, min: 1, max: 28 },
    amount: { type: Number, default: 0, min: 0 },
    expenseAccountCode: { type: String, required: true, trim: true },
    payableAccountCode: { type: String, trim: true },
    status: { type: String, enum: ["draft", "approved", "paused"], default: "draft" },
    lastGeneratedMonth: { type: String, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    history: {
      type: [{
        _id: false,
        month: { type: String, required: true },
        amount: { type: Number, required: true, min: 0 },
        voucherId: { type: Schema.Types.ObjectId, ref: "Voucher" },
        status: { type: String, enum: ["draft-created", "failed"], required: true },
        message: String,
        at: { type: Date, required: true, default: Date.now },
      }],
      default: [],
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: Date,
  },
  { timestamps: true }
);

FixedBillDraftSchema.index({ branchCode: 1, status: 1, name: 1 });
FixedBillDraftSchema.index({ branchCode: 1, name: 1 }, { unique: true });

export const FixedBillDraft =
  models.FixedBillDraft || model<IFixedBillDraft>("FixedBillDraft", FixedBillDraftSchema);
