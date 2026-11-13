/**
 * Front desk HTTP — visitor / gate pass register and admission inquiries (admin + office staff).
 */
import { firstZodError, fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { frontDeskService } from "@/backend/services/frontdesk.service";
import { INQUIRY_STATUSES } from "@/backend/models/FrontDesk";
import { z } from "zod";

type Ctx = { params: Promise<{ id: string }> };

const visitorSchema = z.object({
  name: z.string().trim().min(1, "Enter the visitor's name").max(120),
  phone: z.string().trim().max(30).optional(),
  cnic: z.string().trim().max(30).optional(),
  purpose: z.string().trim().min(1, "Enter the purpose of the visit").max(200),
  whomToMeet: z.string().trim().max(120).optional(),
  vehicleNo: z.string().trim().max(30).optional(),
  studentName: z.string().trim().max(120).optional(),
  note: z.string().trim().max(500).optional(),
});

const inquirySchema = z.object({
  childName: z.string().trim().min(1, "Enter the child's name").max(120),
  parentName: z.string().trim().min(1, "Enter the parent's name").max(120),
  phone: z.string().trim().min(5, "Enter a phone number").max(30),
  email: z.string().trim().max(120).optional(),
  classApplying: z.string().trim().max(60).optional(),
  source: z.string().trim().max(60).optional(),
  status: z.enum(INQUIRY_STATUSES).optional(),
  followUpDate: z.string().nullish(),
  notes: z.string().trim().max(2000).optional(),
});

export const frontDeskController = {
  async list(req: Request) {
    const { error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const p = new URL(req.url).searchParams;
      if (p.get("view") === "inquiries") return jsonOk({ inquiries: await frontDeskService.listInquiries(p.get("status")) });
      return jsonOk({ visitors: await frontDeskService.listVisitors(p.get("day")) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async create(req: Request) {
    const { session, error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const body = await req.json();
      if (body.kind === "inquiry") {
        const parsed = inquirySchema.safeParse(body);
        if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
        return jsonOk({ inquiry: await frontDeskService.createInquiry(parsed.data, session!) }, 201);
      }
      const parsed = visitorSchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ visitor: await frontDeskService.checkIn(parsed.data, session!) }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async update(req: Request, ctx: Ctx) {
    const { error } = await requireAuth(["admin", "staff"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const body = await req.json();
      if (body.kind === "checkout") return jsonOk({ visitor: await frontDeskService.checkOut(id) });
      const parsed = inquirySchema.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ inquiry: await frontDeskService.updateInquiry(id, parsed.data) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async remove(req: Request, ctx: Ctx) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const kind = new URL(req.url).searchParams.get("kind");
      return jsonOk(kind === "inquiry" ? await frontDeskService.removeInquiry(id) : await frontDeskService.removeVisitor(id));
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
