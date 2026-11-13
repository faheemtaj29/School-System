import { dbConnect } from "@/backend/config/database";
import { Inquiry, Visitor } from "@/backend/models/FrontDesk";
import { parseOptionalDate } from "@/backend/lib/http";
import { ServiceError, type SessionUser } from "@/backend/types";

export type VisitorInput = {
  name: string;
  phone?: string;
  cnic?: string;
  purpose: string;
  whomToMeet?: string;
  vehicleNo?: string;
  studentName?: string;
  note?: string;
};

export type InquiryInput = {
  childName: string;
  parentName: string;
  phone: string;
  email?: string;
  classApplying?: string;
  source?: string;
  status?: "new" | "contacted" | "visited" | "applied" | "admitted" | "lost";
  followUpDate?: string | null;
  notes?: string;
};

function dayRange(day?: string | null) {
  const base = day ? new Date(`${day}T00:00:00`) : new Date();
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  return { start, end: new Date(start.getTime() + 864e5) };
}

export const frontDeskService = {
  async listVisitors(day?: string | null) {
    await dbConnect();
    const { start, end } = dayRange(day);
    // Anyone still inside is always shown, even if they arrived on an earlier day.
    return Visitor.find({ $or: [{ timeIn: { $gte: start, $lt: end } }, { status: "in" }] })
      .sort({ timeIn: -1 })
      .limit(500)
      .lean();
  },

  /** Passes are numbered per day: GP-20260513-004. */
  async checkIn(data: VisitorInput, session: SessionUser) {
    await dbConnect();
    const { start, end } = dayRange();
    const count = await Visitor.countDocuments({ timeIn: { $gte: start, $lt: end } });
    const stamp = `${start.getFullYear()}${String(start.getMonth() + 1).padStart(2, "0")}${String(start.getDate()).padStart(2, "0")}`;
    return Visitor.create({
      ...data,
      passNo: `GP-${stamp}-${String(count + 1).padStart(3, "0")}`,
      createdByName: session.name,
    });
  },

  async checkOut(id: string) {
    await dbConnect();
    const visitor = await Visitor.findById(id);
    if (!visitor) throw new ServiceError("NOT_FOUND", "Visitor not found", 404);
    if (visitor.status === "out") throw new ServiceError("VALIDATION", "Already signed out", 400);
    visitor.status = "out";
    visitor.timeOut = new Date();
    await visitor.save();
    return visitor;
  },

  async removeVisitor(id: string) {
    await dbConnect();
    const item = await Visitor.findByIdAndDelete(id);
    if (!item) throw new ServiceError("NOT_FOUND", "Visitor not found", 404);
    return { ok: true };
  },

  async listInquiries(status?: string | null) {
    await dbConnect();
    return Inquiry.find(status ? { status } : {}).sort({ createdAt: -1 }).limit(500).lean();
  },

  async createInquiry(data: InquiryInput, session: SessionUser) {
    await dbConnect();
    const followUp = parseOptionalDate(data.followUpDate ?? undefined);
    if (data.followUpDate && !followUp) throw new ServiceError("VALIDATION", "Follow-up date is invalid", 400);
    return Inquiry.create({ ...data, followUpDate: followUp || undefined, createdByName: session.name });
  },

  async updateInquiry(id: string, data: InquiryInput) {
    await dbConnect();
    const followUp = parseOptionalDate(data.followUpDate ?? undefined);
    if (data.followUpDate && !followUp) throw new ServiceError("VALIDATION", "Follow-up date is invalid", 400);
    const item = await Inquiry.findByIdAndUpdate(id, { ...data, followUpDate: followUp || undefined }, { new: true });
    if (!item) throw new ServiceError("NOT_FOUND", "Inquiry not found", 404);
    return item;
  },

  async removeInquiry(id: string) {
    await dbConnect();
    const item = await Inquiry.findByIdAndDelete(id);
    if (!item) throw new ServiceError("NOT_FOUND", "Inquiry not found", 404);
    return { ok: true };
  },
};
