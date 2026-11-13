import { Schema, models, model } from "mongoose";

/** A visitor at the gate: signed in with a numbered pass, signed out when they leave. */
export interface IVisitor {
  passNo: string;
  name: string;
  phone?: string;
  cnic?: string;
  purpose: string;
  whomToMeet?: string;
  vehicleNo?: string;
  /** Pick-up of a student: the student being taken out. */
  studentName?: string;
  timeIn: Date;
  timeOut?: Date;
  status: "in" | "out";
  note?: string;
  createdByName?: string;
  createdAt: Date;
  updatedAt: Date;
}

const VisitorSchema = new Schema<IVisitor>(
  {
    passNo: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, trim: true, maxlength: 30 },
    cnic: { type: String, trim: true, maxlength: 30 },
    purpose: { type: String, required: true, trim: true, maxlength: 200 },
    whomToMeet: { type: String, trim: true, maxlength: 120 },
    vehicleNo: { type: String, trim: true, maxlength: 30 },
    studentName: { type: String, trim: true, maxlength: 120 },
    timeIn: { type: Date, default: Date.now },
    timeOut: Date,
    status: { type: String, enum: ["in", "out"], default: "in" },
    note: { type: String, trim: true, maxlength: 500 },
    createdByName: String,
  },
  { timestamps: true }
);
VisitorSchema.index({ timeIn: -1 });

export const Visitor = models.Visitor || model<IVisitor>("Visitor", VisitorSchema);

export const INQUIRY_STATUSES = ["new", "contacted", "visited", "applied", "admitted", "lost"] as const;

/** A parent asking about admission, followed up until the child joins or the lead is lost. */
export interface IInquiry {
  childName: string;
  parentName: string;
  phone: string;
  email?: string;
  classApplying?: string;
  source?: string;
  status: (typeof INQUIRY_STATUSES)[number];
  followUpDate?: Date;
  notes?: string;
  createdByName?: string;
  createdAt: Date;
  updatedAt: Date;
}

const InquirySchema = new Schema<IInquiry>(
  {
    childName: { type: String, required: true, trim: true, maxlength: 120 },
    parentName: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    email: { type: String, trim: true, lowercase: true, maxlength: 120 },
    classApplying: { type: String, trim: true, maxlength: 60 },
    source: { type: String, trim: true, maxlength: 60 },
    status: { type: String, enum: INQUIRY_STATUSES, default: "new" },
    followUpDate: Date,
    notes: { type: String, trim: true, maxlength: 2000 },
    createdByName: String,
  },
  { timestamps: true }
);
InquirySchema.index({ status: 1, createdAt: -1 });

export const Inquiry = models.Inquiry || model<IInquiry>("Inquiry", InquirySchema);
