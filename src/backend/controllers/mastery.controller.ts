/**
 * Mastery, class heat map and weekly summary endpoints. Access is checked here:
 * students and parents only see their own children, teachers only their own courses.
 */
import { dbConnect } from "@/backend/config/database";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { canSeeStudent, resolveChildren } from "@/backend/lib/portal";
import { Course } from "@/backend/models/ELearning";
import { elearningService } from "@/backend/services/elearning.service";
import { masteryService } from "@/backend/services/mastery.service";

const objectId = /^[a-f0-9]{24}$/i;

export const masteryController = {
  /** GET /api/elearning/mastery?studentId=… or ?courseId=… */
  async get(req: Request) {
    const { session, error } = await requireAuth();
    if (error) return error;
    try {
      await dbConnect();
      const url = new URL(req.url);
      const studentId = url.searchParams.get("studentId");
      const courseId = url.searchParams.get("courseId");
      if (studentId && courseId) return jsonError("Ask for a student or a course, not both.");

      if (courseId) {
        if (!objectId.test(courseId)) return jsonError("Invalid course.");
        if (!["admin", "staff", "teacher"].includes(session!.role)) return jsonError("Forbidden", 403);
        if (session!.role === "teacher") {
          const scope = await elearningService.scopeFor(session!);
          const own = scope.role === "teacher" && scope.teacherId
            ? await Course.exists({ _id: courseId, teacherId: scope.teacherId })
            : null;
          if (!own) return jsonError("Forbidden", 403);
        }
        const result = await masteryService.forCourse(courseId);
        return result ? jsonOk(result) : jsonError("Course not found.", 404);
      }

      let target = studentId;
      if (session!.role === "student" || session!.role === "parent") {
        const kids = await resolveChildren(session!);
        target = target || (kids[0] ? String(kids[0]._id) : null);
      }
      if (!target || !objectId.test(target)) return jsonError("Choose a student.");
      if (!(await canSeeStudent(session!, target))) return jsonError("Forbidden", 403);
      return jsonOk(await masteryService.forStudent(target));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** GET /api/portal/weekly-summary?studentId=… — a child's last seven days. */
  async weekly(req: Request) {
    const { session, error } = await requireAuth();
    if (error) return error;
    try {
      await dbConnect();
      let target = new URL(req.url).searchParams.get("studentId");
      if (!target && (session!.role === "student" || session!.role === "parent")) {
        const kids = await resolveChildren(session!);
        target = kids[0] ? String(kids[0]._id) : null;
      }
      if (!target || !objectId.test(target)) return jsonError("Choose a student.");
      if (!(await canSeeStudent(session!, target))) return jsonError("Forbidden", 403);
      const result = await masteryService.weekly(target);
      return result ? jsonOk(result) : jsonError("Student not found.", 404);
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
