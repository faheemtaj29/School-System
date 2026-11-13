import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { semesterService } from "@/backend/services/semester.service";

type Ctx = { params: Promise<{ id: string }> };

/** GET → this student's semester registrations and the credit / fee limits. */
export async function GET(_: Request, ctx: Ctx) {
  const { error } = await requireAuth(["admin", "staff", "teacher"]);
  if (error) return error;
  try {
    const { id } = await ctx.params;
    return jsonOk(await semesterService.list(id));
  } catch (e) {
    return fromServiceError(e);
  }
}

/** POST { academicYear, semester, subjectIds[] } → register (or change) a semester. */
export async function POST(req: Request, ctx: Ctx) {
  const { session, error } = await requireAuth(["admin", "staff"]);
  if (error) return error;
  try {
    const { id } = await ctx.params;
    const body = await req.json();
    const semester = Number(body.semester);
    const year = String(body.academicYear || "").trim();
    const subjectIds = Array.isArray(body.subjectIds) ? body.subjectIds.map(String) : [];
    if (!year || !Number.isInteger(semester) || semester < 1 || semester > 24) {
      return jsonError("Academic year and semester number are required");
    }
    return jsonOk(await semesterService.register(id, { academicYear: year, semester, subjectIds }, session!), 201);
  } catch (e) {
    return fromServiceError(e);
  }
}

/** DELETE ?year=&semester= → drop a semester registration (only before any payment). */
export async function DELETE(req: Request, ctx: Ctx) {
  const { error } = await requireAuth(["admin", "staff"]);
  if (error) return error;
  try {
    const { id } = await ctx.params;
    const params = new URL(req.url).searchParams;
    return jsonOk(await semesterService.drop(id, params.get("year") || "", Number(params.get("semester"))));
  } catch (e) {
    return fromServiceError(e);
  }
}
