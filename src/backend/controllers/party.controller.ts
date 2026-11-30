/**
 * Party (Customer/Supplier) HTTP handlers.
 */
import { z } from "zod";
import {
  firstZodError,
  fromServiceError,
  jsonError,
  jsonOk,
  requireAuth,
} from "@/backend/lib/http";
import { partyService } from "@/backend/services/party.service";
import { duplicateService } from "@/backend/services/duplicate.service";

const partySchema = z.object({
  code: z.string().trim().max(40).optional(),
  name: z.string().trim().min(1, "Name is required").max(120),
  contactPerson: z.string().trim().max(120).optional(),
  cnic: z.string().trim().max(30).optional(),
  notes: z.string().max(1000).optional(),
  groupCode: z.string().trim().max(40).optional(),
  email: z.union([z.email(), z.literal("")]).optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().max(300).optional(),
  city: z.string().max(100).optional(),
  taxNumber: z.string().max(50).optional(),
  branchCode: z.string().trim().max(20).optional(),
  openingBalance: z.number().optional(),
  openingBalanceSide: z.enum(["debit", "credit"]).optional(),
});

const matchSchema = z.object({
  name: z.string().trim().min(1, "name and type are required"),
  type: z.enum(["supplier", "customer"]),
  branchCode: z.string().trim().optional(),
});

const duplicateSchema = z.object({
  partyName: z.string().optional(),
  invoiceNumber: z.string().optional(),
  invoiceDate: z.string().optional(),
  amount: z.number().optional(),
  taxAmount: z.number().optional(),
  voucherType: z.string().trim().min(1),
  branchCode: z.string().trim().min(1),
});

export const partyController = {
  async list(req: Request) {
    const { error } = await requireAuth(["admin", "staff"], "accounting.read");
    if (error) return error;
    try {
      const url = new URL(req.url);
      const type = url.searchParams.get("type");
      const branchCode = url.searchParams.get("branch") || undefined;
      const search = url.searchParams.get("search") || undefined;

      if (type === "supplier") {
        return jsonOk(await partyService.suppliers({ branchCode, search }));
      }
      return jsonOk(await partyService.customers({ branchCode, search }));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async create(req: Request) {
    const { error } = await requireAuth(["admin"], "accounting.write");
    if (error) return error;
    try {
      const url = new URL(req.url);
      const type = url.searchParams.get("type");
      const parsed = partySchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const data = {
        ...parsed.data,
        branchCode: parsed.data.branchCode || "MAIN",
        openingBalance: parsed.data.openingBalance ?? 0,
      };

      if (type === "supplier") {
        return jsonOk({ party: await partyService.createSupplier({ ...data, openingBalanceSide: data.openingBalanceSide || "credit" }) }, 201);
      }
      return jsonOk({ party: await partyService.createCustomer({ ...data, openingBalanceSide: data.openingBalanceSide || "debit" }) }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async match(req: Request) {
    const { error } = await requireAuth(["admin", "staff"], "accounting.read");
    if (error) return error;
    try {
      const parsed = matchSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const { name, type, branchCode } = parsed.data;
      const result = await partyService.matchParty(name, type, branchCode);
      return jsonOk(result);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async checkDuplicate(req: Request) {
    const { error } = await requireAuth(["admin", "staff"], "accounting.read");
    if (error) return error;
    try {
      const parsed = duplicateSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      const result = await duplicateService.checkInvoice(parsed.data);
      return jsonOk(result);
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
