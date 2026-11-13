import { firstZodError, fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { programService } from "@/backend/services/program.service";
import { programSchema } from "@/backend/validators/program.validator";

export const programController = {
  async list() {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try { return jsonOk({ programs: await programService.list() }); }
    catch (error) { return fromServiceError(error); }
  },
  async save(request: Request) {
    const { error, session } = await requireAuth(["admin"]);
    if (error) return error;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return jsonError("Invalid program data");
    const id = body.id;
    if (id !== undefined && (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id))) return jsonError("Invalid program ID");
    const parsed = programSchema.safeParse(body);
    if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
    try { return jsonOk({ program: await programService.save(parsed.data, id, session) }, id ? 200 : 201); }
    catch (error) { return fromServiceError(error); }
  },
};
