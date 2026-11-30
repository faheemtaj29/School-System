import { z } from "zod";
import { dbConnect } from "@/backend/config/database";
import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { ClassModel } from "@/backend/models/Class";
import { ContentPackRelease, VisualLesson } from "@/backend/models/ELearning";

const input = z.object({ classId: z.string().regex(/^[a-f\d]{24}$/i), subjectId: z.string().regex(/^[a-f\d]{24}$/i), pack: z.enum(["alphabet-a-e", "counting-1-5", "colours-shapes"]).default("alphabet-a-e"), publish: z.boolean().default(false) });
const letters = [
  ["A a", "Apple", "This is an apple.", "A P P L E"],
  ["B b", "Ball", "This is a ball.", "B A L L"],
  ["C c", "Cat", "This is a cat.", "C A T"],
  ["D d", "Dog", "This is a dog.", "D O G"],
  ["E e", "Egg", "This is an egg.", "E G G"],
] as const;
const counting = [["1", "One apple", "This is one apple.", "O N E"], ["2", "Two balls", "These are two balls.", "T W O"], ["3", "Three stars", "These are three stars.", "T H R E E"], ["4", "Four cats", "These are four cats.", "F O U R"], ["5", "Five ducks", "These are five ducks.", "F I V E"]] as const;
const colours = [["🔴", "Red circle", "This is a red circle.", "R E D"], ["🔵", "Blue circle", "This is a blue circle.", "B L U E"], ["🟨", "Yellow square", "This is a yellow square.", "Y E L L O W"], ["🔺", "Triangle", "This is a triangle.", "T R I A N G L E"], ["⬛", "Square", "This is a square.", "S Q U A R E"]] as const;

export async function POST(req: Request) {
  const { session, error } = await requireAuth(["admin"]);
  if (error) return error;
  const parsed = input.safeParse(await req.json());
  if (!parsed.success) return jsonError("Choose class, subject and starter pack");
  try {
    await dbConnect();
    if (!await ClassModel.exists({ _id: parsed.data.classId, subjects: parsed.data.subjectId })) return jsonError("Subject is not assigned to this class");
    const status = parsed.data.publish ? "published" : "draft";
    let created = 0;
    const items = parsed.data.pack === "counting-1-5" ? counting : parsed.data.pack === "colours-shapes" ? colours : letters;
    const unit = parsed.data.pack === "counting-1-5" ? "Counting 1 to 5" : parsed.data.pack === "colours-shapes" ? "Colours and Shapes" : "Alphabet";
    for (const [symbol, word, sentence, spelling] of items) {
      const topic = parsed.data.pack === "counting-1-5" ? `Number ${symbol}` : parsed.data.pack === "colours-shapes" ? word : `${symbol[0]} for ${word}`;
      const exists = await VisualLesson.exists({ classId: parsed.data.classId, subjectId: parsed.data.subjectId, topic });
      if (exists) continue;
      const choices = parsed.data.pack === "counting-1-5" ? items.map((entry) => entry[0]) : parsed.data.pack === "colours-shapes" ? items.map((entry) => entry[1]) : [word, "Ball", "Cat"];
      await VisualLesson.create({ classId: parsed.data.classId, subjectId: parsed.data.subjectId, unit, topic, ageBand: "early", language: "bilingual", summary: parsed.data.pack === "counting-1-5" ? `Recognise number ${symbol}, count objects, and say ${word}.` : `Recognise ${symbol}, hear the word ${word}, and repeat it with confidence.`, transcript: `${symbol} means ${word}. ${sentence}`, practice: [{ prompt: `Choose ${parsed.data.pack === "counting-1-5" ? `number ${symbol}` : word}`, answer: parsed.data.pack === "counting-1-5" ? symbol : word }], interactive: { symbol, word, sentence, spelling, prompt: parsed.data.pack === "counting-1-5" ? `Which is number ${symbol}?` : `Which word starts with ${symbol[0]}?`, choices, correctChoice: parsed.data.pack === "counting-1-5" ? symbol : word }, status, createdBy: session!.id });
      created++;
    }
    const skipped = items.length - created;
    await ContentPackRelease.create({ packKey: parsed.data.pack, version: "1.0.0", classId: parsed.data.classId, subjectId: parsed.data.subjectId, status, createdLessons: created, skippedLessons: skipped, installedBy: session!.id });
    return jsonOk({ created, skipped, status, version: "1.0.0" });
  } catch (cause) { return fromServiceError(cause); }
}
