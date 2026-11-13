import { isValidObjectId } from "mongoose";
import { dbConnect } from "@/backend/config/database";
import { jsonError, requireAuth } from "@/backend/lib/http";
import { imageResponse } from "@/backend/lib/images";
import { Admission } from "@/backend/models/Site";

type Ctx = { params: Promise<{ id: string }> };
export async function GET(_: Request, ctx: Ctx) {
  const { error } = await requireAuth(["admin"], "admissions.read");
  if (error) return error;
  const { id } = await ctx.params;
  if (!isValidObjectId(id)) return jsonError("Invalid application ID");
  await dbConnect();
  const application = await Admission.findById(id).select("+photoData").lean();
  return imageResponse(application?.photoData, "private, no-store");
}
