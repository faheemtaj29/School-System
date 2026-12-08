import { z } from "zod";
import { dbConnect } from "@/backend/config/database";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { ClassModel } from "@/backend/models/Class";
import { ContentPackRelease, VisualLesson } from "@/backend/models/ELearning";
import { getVisualLessonPack, VISUAL_LESSON_PACK_KEYS } from "@/backend/data/visualLessonPacks";

const input = z.object({
  classId: z.string().regex(/^[a-f\d]{24}$/i),
  subjectId: z.string().regex(/^[a-f\d]{24}$/i),
  pack: z.enum(VISUAL_LESSON_PACK_KEYS).default("alphabet-a-e"),
  publish: z.boolean().default(false),
});

export async function POST(req: Request) {
  const { session, error } = await requireAuth(["admin"]);
  if (error) return error;
  const parsed = input.safeParse(await req.json());
  if (!parsed.success) return jsonError("Choose a valid class, assigned subject and starter pack");
  try {
    await dbConnect();
    if (!await ClassModel.exists({ _id: parsed.data.classId, subjects: parsed.data.subjectId })) {
      return jsonError("Subject is not assigned to this class");
    }
    const pack = getVisualLessonPack(parsed.data.pack);
    if (!pack) return jsonError("This starter pack is no longer available", 404);
    const requestedStatus = parsed.data.publish ? "published" : "draft";
    const priorInstall = await ContentPackRelease.exists({
      packKey: pack.key,
      classId: parsed.data.classId,
      subjectId: parsed.data.subjectId,
    });
    let created = 0;
    let updated = 0;
    let skipped = 0;
    let preserved = 0;

    for (const lesson of pack.lessons) {
      const existing = await VisualLesson.findOne({
        classId: parsed.data.classId,
        subjectId: parsed.data.subjectId,
        $or: [
          { unit: pack.unit, topic: lesson.topic },
          { "revisions.snapshot.unit": pack.unit, "revisions.snapshot.topic": lesson.topic },
        ],
      });
      const content = {
        ageBand: pack.level,
        language: pack.language,
        summary: lesson.summary,
        transcript: `${lesson.symbol} means ${lesson.word}. ${lesson.sentence}`,
        practice: [{ prompt: lesson.prompt, answer: lesson.correctChoice }],
        interactive: {
          symbol: lesson.symbol,
          word: lesson.word,
          sentence: lesson.sentence,
          spelling: lesson.spelling,
          prompt: lesson.prompt,
          choices: lesson.choices,
          correctChoice: lesson.correctChoice,
        },
      };

      if (!existing) {
        await VisualLesson.create({
          classId: parsed.data.classId,
          subjectId: parsed.data.subjectId,
          unit: pack.unit,
          topic: lesson.topic,
          ...content,
          status: requestedStatus,
          createdBy: session!.id,
        });
        created++;
        continue;
      }

      if (!priorInstall || existing.revisions?.length) {
        skipped++;
        preserved++;
        continue;
      }

      Object.assign(existing, content, {
        status: parsed.data.publish ? "published" : existing.status,
      });
      await existing.save();
      updated++;
    }

    skipped += pack.lessons.length - created - updated - skipped;
    await ContentPackRelease.create({
      packKey: pack.key,
      version: "2.0.0",
      classId: parsed.data.classId,
      subjectId: parsed.data.subjectId,
      status: requestedStatus,
      createdLessons: created,
      skippedLessons: skipped,
      installedBy: session!.id,
    });
    return jsonOk({ created, updated, skipped, preserved, status: requestedStatus, version: "2.0.0" });
  } catch (cause) {
    return fromServiceError(cause);
  }
}
