import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { z } from "zod";
import { dbConnect } from "@/backend/config/database";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { resolveTeacher } from "@/backend/lib/portal";
import { ClassModel } from "@/backend/models/Class";
import { Question, Syllabus, VisualLesson, type IQuestion, type ISyllabus } from "@/backend/models/ELearning";
import type { SessionUser } from "@/backend/types";

const id = z.string().regex(/^[a-f\d]{24}$/i).transform(value => value.toLowerCase());
const context = z.object({ classId: id, subjectId: id });
const draftInput = context.extend({
  unitNo: z.number().int().positive(),
  draftId: id,
  language: z.enum(["english", "urdu", "bilingual"]),
});

function chapterId(syllabusId: unknown, title: string) {
  const chapter = title.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
  return createHash("sha256").update("syllabus-chapter:" + String(syllabusId) + ":" + chapter).digest("hex").slice(0, 24);
}

async function loadContext(session: SessionUser, classId: string, subjectId: string, allowPreviousYear: boolean) {
  await dbConnect();
  if (session.role === "teacher") {
    const teacher = await resolveTeacher(session);
    if (!teacher?.classes?.some((item: unknown) => String(item) === classId) ||
        !teacher.subjects?.some((item: unknown) => String(item) === subjectId)) {
      return { error: jsonError("Class and subject are not assigned to you", 403) };
    }
  }
  const schoolClass = await ClassModel.findOne({ _id: classId, subjects: subjectId }).select("stage academicYear").lean();
  if (!schoolClass) return { error: jsonError("Subject is not assigned to this class", 404) };
  type SyllabusRecord = Pick<ISyllabus, "title" | "units" | "published" | "updatedAt" | "academicYear"> & { _id: Types.ObjectId };
  const fields = "title units published updatedAt academicYear";
  const currentSyllabus = await Syllabus.findOne({ classId, subjectId, academicYear: schoolClass.academicYear })
    .select(fields).lean<SyllabusRecord | null>();
  const syllabus = currentSyllabus ?? (allowPreviousYear
    ? await Syllabus.findOne({ classId, subjectId }).sort({ updatedAt: -1 }).select(fields).lean<SyllabusRecord | null>()
    : null);
  return { schoolClass, syllabus };
}

/** Topics for the selected class, subject and academic year. */
export async function GET(req: Request) {
  const { session, error } = await requireAuth(["admin", "teacher"]);
  if (error) return error;
  const query = new URL(req.url).searchParams;
  const selection = context.safeParse({ classId: query.get("classId"), subjectId: query.get("subjectId") });
  if (!selection.success) return jsonError("Choose class and subject");
  try {
    const result = await loadContext(session!, selection.data.classId, selection.data.subjectId, true);
    if (result.error) return result.error;
    const { syllabus } = result;
    return jsonOk({
      syllabus: syllabus ? {
        title: syllabus.title,
        published: Boolean(syllabus.published),
        updatedAt: syllabus.updatedAt,
        units: syllabus.units.map(unit => ({
          no: unit.no,
          title: unit.title,
          idea: unit.idea || "",
          draftId: syllabus.academicYear === result.schoolClass.academicYear ? chapterId(syllabus._id, unit.title) : null,
          topics: unit.topics || [],
        })),
      } : null,
    });
  } catch (cause) {
    return fromServiceError(cause);
  }
}

export async function POST(req: Request) {
  const { session, error } = await requireAuth(["admin", "teacher"]);
  if (error) return error;
  try {
    const input = draftInput.safeParse(await req.json().catch(() => null));
    if (!input.success) return jsonError("Choose a class, subject, syllabus chapter and language.");
    const { classId, subjectId, unitNo, draftId, language } = input.data;
    const result = await loadContext(session!, classId, subjectId, false);
    if (result.error) return result.error;
    const { schoolClass, syllabus } = result;
    const unit = syllabus?.units.find(item => item.no === unitNo);
    if (!unit || !syllabus) return jsonError("This chapter is missing from the current school year's syllabus.", 404);

    const currentDraftId = chapterId(syllabus._id, unit.title);
    if (draftId !== currentDraftId) {
      return jsonError("The syllabus changed. Reopen the class and subject before creating this draft.", 409);
    }

    // The same syllabus chapter is written once under concurrent or repeated requests.
    const lessonId = new Types.ObjectId(currentDraftId);
    const chapter = unit.title.trim();
    const existing = await VisualLesson.findOne({
      classId, subjectId, $or: [
        { _id: lessonId },
        { unit: chapter, topic: chapter },
        { revisions: { $elemMatch: { "snapshot.unit": chapter, "snapshot.topic": chapter } } },
      ],
    }).lean();
    if (existing) return jsonOk({ lesson: existing, created: false });

    const questionBank = await Question.find({ classId, subjectId, unit: chapter, type: "mcq" })
      .sort({ createdAt: 1, _id: 1 }).select("text options answer").limit(30).lean<Pick<IQuestion, "text" | "options" | "answer">[]>();
    const used = new Set<string>();
    const questions = questionBank.flatMap(item => {
      const prompt = item.text.trim();
      const choices = [...new Set((item.options || []).map(choice => choice.trim()).filter(Boolean))];
      const correctChoice = item.answer?.trim() || "";
      if (!prompt || prompt.length > 500 || used.has(prompt.toLowerCase()) || choices.length < 2 || choices.length > 6 ||
          choices.some(choice => choice.length > 120) || !choices.includes(correctChoice)) return [];
      used.add(prompt.toLowerCase());
      return [{ prompt, choices, correctChoice }];
    }).slice(0, 5);

    const topics = [...new Set((unit.topics || []).map(topic => topic.trim()).filter(Boolean))];
    const summary = [unit.idea?.trim(), topics.length ? "Topics: " + topics.join(", ") : ""].filter(Boolean).join("\n\n");
    if (!summary) return jsonError("Add an explanation or topics to the syllabus chapter before creating a draft.");
    const ageBand = schoolClass.stage === "pre-primary" ? "early" : schoolClass.stage === "middle" ? "middle"
      : schoolClass.stage && schoolClass.stage !== "primary" ? "senior" : "primary";
    const now = new Date();
    const saved = await VisualLesson.updateOne({ _id: lessonId }, {
      $setOnInsert: {
        classId, subjectId, unit: chapter, topic: chapter, ageBand, language,
        summary: summary.slice(0, 4000),
        practice: [],
        ...(questions.length ? { interactive: { symbol: "", word: "", ...questions[0], additionalQuestions: questions.slice(1) } } : {}),
        status: "draft", createdBy: session!.id, createdAt: now, updatedAt: now,
      },
    }, { upsert: true, runValidators: true, timestamps: false });
    const lesson = await VisualLesson.findOne({ _id: lessonId, classId, subjectId }).lean();
    if (!lesson) return jsonError("Could not load the chapter draft.", 409);
    return jsonOk({ lesson, created: saved.upsertedCount === 1 });
  } catch (cause) {
    return fromServiceError(cause);
  }
}
