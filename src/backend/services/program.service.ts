import { dbConnect } from "@/backend/config/database";
import { AcademicProgram } from "@/backend/models/AcademicProgram";
import { programSchema } from "@/backend/validators/program.validator";
import { ServiceError } from "@/backend/types";
import type { z } from "zod";
import type { SessionUser } from "@/backend/types";
import { recordAudit } from "@/backend/lib/audit";

export const programService = {
  async list() {
    await dbConnect();
    return AcademicProgram.find().sort({ name: 1 }).lean();
  },
  async save(data: z.infer<typeof programSchema>, id?: string, actor?: SessionUser | null) {
    await dbConnect();
    await AcademicProgram.collection.createIndex({ code: 1 }, { unique: true });
    if (!id) {
      const created = await AcademicProgram.create(data);
      await recordAudit({ module: "programs", action: "created", entity: "program", entityId: String(created._id), summary: `Created program ${created.code}`, after: data, actor });
      return created;
    }
    const before = await AcademicProgram.findById(id).lean();
    const result = await AcademicProgram.findByIdAndUpdate(id, data, { new: true, runValidators: true });
    if (!result) throw new ServiceError("NOT_FOUND", "Program not found", 404);
    await recordAudit({ module: "programs", action: data.status === "archived" ? "archived" : "updated", entity: "program", entityId: id, summary: `Saved program ${result.code}`, before: before as Record<string, unknown>, after: data, actor });
    return result;
  },
};
