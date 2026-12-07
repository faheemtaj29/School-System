import { verifyShareToken } from "@/backend/lib/challanLink";
import { dbConnect } from "@/backend/config/database";
import { imageResponse } from "@/backend/lib/images";
import { Student } from "@/backend/models/Student";
import {
  firstZodError,
  fromServiceError,
  jsonError,
  jsonOk,
  requireAuth,
} from "@/backend/lib/http";
import { canSeeStudent } from "@/backend/lib/portal";
import { canMark, examCenterService, markScopeFor } from "@/backend/services/examCenter.service";
import {
  dateSheetPlanSchema,
  dateSheetSaveSchema,
  marksSaveSchema,
  paperHeadsSchema,
  rollNumberSchema,
  studentMarksSaveSchema,
} from "@/backend/validators/examWorkflow.validator";

const ID = /^[a-f0-9]{24}$/i;

function query(req: Request) {
  const params = new URL(req.url).searchParams;
  const ids = (params.get("classIds") || "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => ID.test(s));
  return {
    termId: params.get("termId") || "",
    classId: params.get("classId") || "",
    subjectId: params.get("subjectId") || "",
    classIds: ids,
  };
}

function needIds(...values: string[]) {
  return values.every((v) => ID.test(v));
}

export const examCenterController = {
  async classes() {
    const { error } = await requireAuth(["admin", "teacher", "staff"]);
    if (error) return error;
    try {
      return jsonOk({ classes: await examCenterService.classesWithSubjects() });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async overview(req: Request) {
    const { error, session } = await requireAuth(["admin", "teacher", "staff"]);
    if (error) return error;
    const { termId } = query(req);
    if (!needIds(termId)) return jsonError("Select an exam term");
    try {
      // Teachers see the papers they may mark; ?all=1 (date sheets, slips, results) shows every paper.
      const all = new URL(req.url).searchParams.get("all") === "1";
      return jsonOk(await examCenterService.termOverview(termId, all ? null : await markScopeFor(session!)));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async plan(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const parsed = dateSheetPlanSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(await examCenterService.planDateSheet(parsed.data));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async saveDateSheets(req: Request) {
    const { error, session } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const parsed = dateSheetSaveSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(await examCenterService.saveDateSheets(parsed.data, { id: session?.id, name: session?.name }));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async dateSheetHistory(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    const { termId, classId } = query(req);
    if (!needIds(termId, classId)) return jsonError("Select an exam term and class");
    try {
      return jsonOk({ history: await examCenterService.dateSheetHistory(termId, classId) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async rollNumbers(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const parsed = rollNumberSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(await examCenterService.assignRollNumbers(parsed.data));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async slips(req: Request) {
    const { error, session } = await requireAuth(["admin", "teacher", "staff"]);
    if (error) return error;
    const { termId, classIds } = query(req);
    if (!needIds(termId) || !classIds.length) return jsonError("Select a term and classes");
    try {
      // Only an administrator can print slips that the attendance / dues rules are holding.
      const ignoreHolds = session!.role === "admin" && new URL(req.url).searchParams.get("ignoreHolds") === "1";
      return jsonOk(await examCenterService.rollSlips(termId, classIds, { ignoreHolds }));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async savePaperHeads(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const parsed = paperHeadsSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(await examCenterService.savePaperHeads(parsed.data));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async marksSheet(req: Request) {
    const { error, session } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    const { termId, classId, subjectId } = query(req);
    if (!needIds(termId, classId, subjectId)) return jsonError("Select term, class and subject");
    try {
      if (!canMark(await markScopeFor(session!), classId, subjectId)) {
        return jsonError("This paper belongs to another teacher", 403);
      }
      const params = new URL(req.url).searchParams;
      if (params.has("assignmentId")) {
        const assignmentId = params.get("assignmentId") || "";
        const component = params.get("component") || "";
        const sourceMax = Number(params.get("sourceMax"));
        if (params.has("quizId") || !needIds(assignmentId) || !component || component.length > 40 ||
          !Number.isFinite(sourceMax) || sourceMax <= 0 || sourceMax > 10000) {
          return jsonError("Choose an assignment, marks component and valid maximum");
        }
        return jsonOk(await examCenterService.previewAssignmentMarks({ termId, classId, subjectId, assignmentId, component, sourceMax }, session!));
      }
      if (params.has("quizId") || params.has("component")) {
        const quizId = params.get("quizId") || "";
        const component = params.get("component") || "";
        if (!needIds(quizId) || !component || component.length > 40) return jsonError("Choose a quiz and marks component");
        return jsonOk(await examCenterService.previewQuizMarks({ termId, classId, subjectId, quizId, component }, session!));
      }
      return jsonOk(await examCenterService.marksSheet(termId, classId, subjectId));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async resultRegister(req: Request) {
    const { error, session } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    const { termId, classId } = query(req);
    if (!needIds(termId, classId)) return jsonError("Select an exam term and class");
    try {
      return jsonOk(await examCenterService.resultRegister(termId, classId, await markScopeFor(session!)));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async saveMarks(req: Request) {
    const { error, session } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    try {
      const parsed = marksSaveSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      if (!canMark(await markScopeFor(session!), parsed.data.classId, parsed.data.subjectId)) {
        return jsonError("This paper belongs to another teacher", 403);
      }
      return jsonOk(await examCenterService.saveMarks(parsed.data, { id: session?.id, name: session?.name }));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** One student's papers in the term, for entering their marks subject by subject. */
  async studentSheet(req: Request) {
    const { error, session } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    const { termId, classId } = query(req);
    const studentId = new URL(req.url).searchParams.get("studentId") || undefined;
    if (!needIds(termId, classId)) return jsonError("Select term and class");
    try {
      return jsonOk(
        await examCenterService.studentSheet(termId, classId, studentId && ID.test(studentId) ? studentId : undefined, await markScopeFor(session!))
      );
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async saveStudentMarks(req: Request) {
    const { error, session } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    try {
      const parsed = studentMarksSaveSchema.safeParse(await req.json());
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(
        await examCenterService.saveStudentMarks(parsed.data, { id: session?.id, name: session?.name }, await markScopeFor(session!))
      );
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** PUT { termId, final } — finalise the term's results (admin) or reopen them for corrections. */
  async finalise(req: Request) {
    const { error } = await requireAuth(["admin"]);
    if (error) return error;
    try {
      const body = await req.json();
      if (!needIds(String(body.termId || ""))) return jsonError("Select an exam term");
      return jsonOk(await examCenterService.finalise(body.termId, Boolean(body.final)));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** GET ?termId — every correction of marks in the term. */
  async corrections(req: Request) {
    const { error, session } = await requireAuth(["admin", "teacher"]);
    if (error) return error;
    const { termId } = query(req);
    if (!needIds(termId)) return jsonError("Select an exam term");
    try {
      return jsonOk({ corrections: await examCenterService.corrections(termId, await markScopeFor(session!)) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  async results(req: Request) {
    const { session, error } = await requireAuth(["admin", "teacher", "staff", "student", "parent"]);
    if (error) return error;
    const { termId, classIds } = query(req);
    if (!needIds(termId) || !classIds.length) return jsonError("Select a term and classes");
    try {
      // Students/parents get only their own child's card — never classmates'.
      if (session!.role === "student" || session!.role === "parent") {
        const student = new URL(req.url).searchParams.get("student") || "";
        if (!(await canSeeStudent(session!, student))) return jsonError("Forbidden", 403);
        const data = await examCenterService.resultCards(termId, classIds);
        return jsonOk({ ...data, batches: data.batches.map((b) => ({ ...b, cards: b.cards.filter((c) => c.student._id === student) })) });
      }
      return jsonOk(await examCenterService.resultCards(termId, classIds));
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** GET ?year&classId[&student] — final result of the academic year, terms combined by weight. */
  async finalResult(req: Request) {
    const { session, error } = await requireAuth(["admin", "teacher", "staff", "student", "parent"]);
    if (error) return error;
    const params = new URL(req.url).searchParams;
    const year = params.get("year") || "";
    const classId = params.get("classId") || "";
    if (!year || !needIds(classId)) return jsonError("Select an academic year and a class");
    try {
      const data = await examCenterService.finalResult(year, classId);
      if (session!.role === "student" || session!.role === "parent") {
        const student = params.get("student") || "";
        if (!(await canSeeStudent(session!, student))) return jsonError("Forbidden", 403);
        return jsonOk({ ...data, cards: data.cards.filter((c) => c.student._id === student) });
      }
      return jsonOk(data);
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** GET /api/public/doc?t=<share token> — a result card or date sheet from a WhatsApp/SMS link, no login. */
  async publicDoc(req: Request) {
    try {
      const share = verifyShareToken(new URL(req.url).searchParams.get("t") || "");
      if (!share) return jsonError("This link is not valid", 404);
      if (share.kind === "r") {
        const [termId, classId, studentId] = share.ids;
        const data = await examCenterService.resultCards(termId, [classId]);
        const t = encodeURIComponent(new URL(req.url).searchParams.get("t") || "");
        return jsonOk({
          ...data,
          batches: data.batches.map((b) => ({
            ...b,
            cards: b.cards
              .filter((c) => c.student._id === studentId)
              // The photo route needs a login; on a shared link it comes through the same token.
              .map((c) => ({ ...c, student: { ...c.student, photoUrl: c.student.photoUrl ? `/api/public/photo?t=${t}` : null } })),
          })),
        });
      }
      const [termId, classId] = share.ids;
      const data = await examCenterService.rollSlips(termId, [classId]);
      // The date sheet only: no class list or roll numbers on a public link.
      return jsonOk({ ...data, batches: data.batches.map((b) => ({ ...b, students: [] })) });
    } catch (e) {
      return fromServiceError(e);
    }
  },

  /** GET /api/public/photo?t=<result-card share token> — that student's photo, no login. */
  async publicPhoto(req: Request) {
    try {
      const share = verifyShareToken(new URL(req.url).searchParams.get("t") || "");
      if (!share || share.kind !== "r") return jsonError("Not found", 404);
      await dbConnect();
      const doc = await Student.findById(share.ids[2]).select("+photoData").lean();
      return imageResponse(doc?.photoData, "private, max-age=86400");
    } catch (e) {
      return fromServiceError(e);
    }
  },
};
