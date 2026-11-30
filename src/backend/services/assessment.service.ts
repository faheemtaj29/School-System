import { dbConnect } from "@/backend/config/database";
import type { SessionUser } from "@/backend/types";
import { resolveStudent } from "@/backend/lib/portal";
import { AcademicArtifact } from "@/backend/models/AcademicArtifact";

/** Server-side assessment lock. UI hiding alone is not a security control. */
export async function activeAssessmentFor(session: SessionUser) {
  if (session.role !== "student") return null;
  await dbConnect();
  const student = await resolveStudent(session);
  if (!student) return null;
  return AcademicArtifact.db.collection("academicPaperAttempts").findOne(
    { studentId: String(student._id), status: "in_progress" },
    { projection: { paperId: 1, startedAt: 1 } },
  );
}
