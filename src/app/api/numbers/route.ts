import {
  fromServiceError,
  jsonOk,
  requireAuth,
} from "@/backend/lib/http";
import { numberingService, type NumberKind } from "@/backend/services/numbering.service";
import { studentService } from "@/backend/services/student.service";

const KINDS: NumberKind[] = [
  "student",
  "teacher",
  "staff",
  "vehicle",
  "asset",
  "book",
  "document",
];

export async function GET(req: Request) {
  const { error } = await requireAuth(["admin", "staff", "teacher"]);
  if (error) return error;
  try {
    const params = new URL(req.url).searchParams;
    const kindValue = params.get("kind");
    if (kindValue === "roll") {
      const classId = params.get("classId") || "";
      return jsonOk({ kind: "roll", next: classId ? await studentService.peekNextRollNumber(classId) : "" });
    }
    const kind = kindValue as NumberKind | null;
    const branch = params.get("branch");
    if (kind && KINDS.includes(kind)) {
      return jsonOk({
        kind,
        next: await numberingService.peekCode(kind, branch),
        modes: await numberingService.idModes(),
      });
    }
    return jsonOk({
      modes: await numberingService.idModes(),
      previews: Object.fromEntries(
        await Promise.all(
          KINDS.map(async (k) => [k, await numberingService.peekCode(k, branch)])
        )
      ),
    });
  } catch (e) {
    return fromServiceError(e);
  }
}
