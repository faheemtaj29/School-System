export type LessonQuestion = { prompt: string; choices: string[]; correctChoice?: string };
export type Flashcard = { front: string; back: string };
export type MatchPair = { left: string; right: string };

/** A visual lesson's interactive block. New activities are additive so older lessons keep working. */
export type InteractiveContent = {
  symbol?: string;
  word?: string;
  sentence?: string;
  spelling?: string;
  prompt?: string;
  choices?: string[];
  correctChoice?: string;
  videoUrl?: string;
  visualUrl?: string;
  audioUrl?: string;
  additionalQuestions?: LessonQuestion[];
  flashcards?: Flashcard[];
  matching?: MatchPair[];
};

export function lessonQuestions(content?: (Partial<LessonQuestion> & { additionalQuestions?: LessonQuestion[] }) | null) {
  const additional = (content?.additionalQuestions ?? []).filter((question) => question.prompt && question.choices?.length);
  if (!content?.prompt || !content.choices?.length) return additional;
  const { prompt, choices, correctChoice } = content;
  return [{ prompt, choices, ...(correctChoice ? { correctChoice } : {}) }, ...additional];
}

/** Trim flashcards, drop incomplete/duplicate cards and keep the editor payload bounded. */
export function normalizeFlashcards(cards?: Flashcard[] | null, max = 20): Flashcard[] {
  const seen = new Set<string>();
  const result: Flashcard[] = [];
  for (const card of cards ?? []) {
    const front = String(card?.front ?? "").trim();
    const back = String(card?.back ?? "").trim();
    if (!front || !back) continue;
    const key = `${front.toLowerCase()}\u0000${back.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ front, back });
    if (result.length === max) break;
  }
  return result;
}

/** Trim matching pairs and require unique left and right labels so matching stays unambiguous. */
export function normalizeMatching(pairs?: MatchPair[] | null, max = 12): MatchPair[] {
  const lefts = new Set<string>();
  const rights = new Set<string>();
  const result: MatchPair[] = [];
  for (const pair of pairs ?? []) {
    const left = String(pair?.left ?? "").trim();
    const right = String(pair?.right ?? "").trim();
    if (!left || !right) continue;
    const leftKey = left.toLowerCase();
    const rightKey = right.toLowerCase();
    if (lefts.has(leftKey) || rights.has(rightKey)) continue;
    lefts.add(leftKey);
    rights.add(rightKey);
    result.push({ left, right });
    if (result.length === max) break;
  }
  return result;
}

/** Fisher–Yates order for the matching column; injectable random keeps it testable. */
export function shuffledIndexes(length: number, random: () => number = Math.random): number[] {
  const order = Array.from({ length: Math.max(0, length) }, (_, index) => index);
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [order[index], order[swap]] = [order[swap], order[index]];
  }
  return order;
}

/** How many left items were paired with their matching right item. */
export function matchingCorrect(pairs: MatchPair[], picks: Record<number, number>): number {
  return pairs.reduce((total, pair, index) => {
    const selected = picks[index];
    return total + (selected !== undefined && pairs[selected]?.right === pair.right ? 1 : 0);
  }, 0);
}

/** Student payloads omit answer keys; the server still grades the submitted attempt. */
export function withoutAnswers(content: InteractiveContent): InteractiveContent {
  const copy: InteractiveContent = { ...content };
  delete copy.correctChoice;
  if (copy.additionalQuestions) {
    copy.additionalQuestions = copy.additionalQuestions.map((question) => {
      const next = { ...question };
      delete next.correctChoice;
      return next;
    });
  }
  return copy;
}

/** Choose the right player element for a lesson media link. */
export function mediaKind(url?: string): "image" | "audio" | "video" | "file" | null {
  if (!url) return null;
  const path = url.split(/[?#]/)[0].toLowerCase();
  if (/\.(png|jpe?g|gif|webp|avif|bmp|svg)$/.test(path)) return "image";
  if (/\.(mp3|m4a|wav|ogg|aac)$/.test(path)) return "audio";
  if (/\.(mp4|webm|mov|ogv)$/.test(path)) return "video";
  return "file";
}
