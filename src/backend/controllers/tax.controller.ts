/**
 * Tax HTTP handlers.
 */
import { z } from "zod";
import { firstZodError, fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { taxService } from "@/backend/services/tax.service";

const taxSchema = z.object({
  name: z.string().trim().max(120).optional(),
  code: z.string().trim().max(20).optional(),
  type: z.enum(["vat", "gst", "sales_tax", "withholding", "other"]).optional(),
  rate: z.number().min(0).max(100).optional(),
  appliesTo: z.array(z.enum(["fees", "payments", "receipts", "sales"])).optional(),
  autoApply: z.boolean().optional(),
  inclusive: z.boolean().optional(),
  isActive: z.boolean().optional(),
  threshold: z.number().min(0).optional(),
  effectiveFrom: z.string().optional(),
  effectiveTo: z.string().nullable().optional(),
  description: z.string().max(500).optional(),
});

export const taxController = {
  /** All taxes with the presets (admin), or ?for=payments|receipts: the taxes a voucher screen offers. */
  async list(req: Request) {
    const forVoucher = new URL(req.url).searchParams.get("for");
    const { error } = await requireAuth(forVoucher ? ["admin", "staff"] : ["admin"], "accounting.read");
    if (error) return error;
    try {
      if (forVoucher === "payments" || forVoucher === "receipts") {
        return jsonOk({ taxes: await taxService.forVoucher(forVoucher) });
      }
      return jsonOk({ taxes: await taxService.list(), presets: taxService.presets() });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async create(req: Request) {
    const { error } = await requireAuth(["admin"], "accounting.write");
    if (error) return error;
    try {
      const parsed = taxSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ tax: await taxService.create(parsed.data) }, 201);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async update(req: Request, ctx: { params: Promise<{ id: string }> }) {
    const { error } = await requireAuth(["admin"], "accounting.write");
    if (error) return error;
    try {
      const { id } = await ctx.params;
      const parsed = taxSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk({ tax: await taxService.update(id, parsed.data) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async remove(_req: Request, ctx: { params: Promise<{ id: string }> }) {
    const { error } = await requireAuth(["admin"], "accounting.write");
    if (error) return error;
    try {
      const { id } = await ctx.params;
      return jsonOk(await taxService.remove(id));
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
