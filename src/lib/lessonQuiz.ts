export type LessonQuestion = { prompt: string; choices: string[]; correctChoice?: string };
export type Flashcard = { front: string; back: string };
export type MatchPair = { left: string; right: string };
/** A word or sentence a child practises typing. Language is detected from the text, so one list can mix English and Urdu. */
export type TypingItem = { target: string; hint?: string };
export type Rhyme = { title: string; lines: string[] };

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
  typing?: TypingItem[];
  reading?: string[];
  rhyme?: Rhyme;
  tracing?: boolean;
  /** Memory game built from the matching pairs: flip two tiles to find each pair. */
  memory?: boolean;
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

/** Trim typing items, drop empty or duplicate targets and keep the payload bounded. */
export function normalizeTyping(items?: TypingItem[] | null, max = 10): TypingItem[] {
  const seen = new Set<string>();
  const result: TypingItem[] = [];
  for (const item of items ?? []) {
    const target = String(item?.target ?? "").trim().replace(/\s+/g, " ");
    const hint = String(item?.hint ?? "").trim();
    if (!target || target.length > 200 || seen.has(target)) continue;
    seen.add(target);
    result.push(hint ? { target, hint } : { target });
    if (result.length === max) break;
  }
  return result;
}

/** Trim reading pages (one string per page) and drop empty ones. */
export function normalizeReading(pages?: string[] | null, max = 20): string[] {
  return (pages ?? []).map((page) => String(page ?? "").trim()).filter(Boolean).slice(0, max).map((page) => page.slice(0, 2000));
}

/** A rhyme needs a title and at least one line. */
export function normalizeRhyme(rhyme?: Rhyme | null): Rhyme | undefined {
  const title = String(rhyme?.title ?? "").trim().slice(0, 120);
  const lines = (rhyme?.lines ?? []).map((line) => String(line ?? "").trim().slice(0, 200)).filter(Boolean).slice(0, 40);
  return title && lines.length ? { title, lines } : undefined;
}

/** Which keyboard to show for a piece of text. */
export function scriptOf(text: string): "urdu" | "english" {
  return /\p{Script=Arabic}/u.test(text) ? "urdu" : "english";
}

export const KEYBOARD_ROWS: Record<"english" | "urdu", string[][]> = {
  english: [
    "qwertyuiop".split(""),
    "asdfghjkl".split(""),
    "zxcvbnm".split(""),
  ],
  urdu: [
    ["ا", "آ", "ب", "پ", "ت", "ٹ", "ث", "ج", "چ", "ح", "خ"],
    ["د", "ڈ", "ذ", "ر", "ڑ", "ز", "ژ", "س", "ش", "ص", "ض"],
    ["ط", "ظ", "ع", "غ", "ف", "ق", "ک", "گ", "ل", "م", "ن", "ں"],
    ["و", "ہ", "ھ", "ء", "ی", "ے", "ئ", "ؤ", "۔", "،", "؟"],
  ],
};

/** Typing result: accuracy is the share of target characters typed correctly in place; wpm uses 5 characters per word. */
export function typingScore(target: string, typed: string, seconds: number): { accuracy: number; wpm: number } {
  const goal = Array.from(target);
  const entered = Array.from(typed);
  if (!goal.length) return { accuracy: 0, wpm: 0 };
  const right = goal.reduce((total, char, index) => total + (entered[index] === char ? 1 : 0), 0);
  const accuracy = Math.max(0, Math.round((right / Math.max(goal.length, entered.length)) * 100));
  const minutes = Math.max(seconds, 1) / 60;
  const wpm = Math.round((entered.length / 5) / minutes);
  return { accuracy, wpm };
}

export type MemoryTile = { pair: number; text: string };

/** Memory-game tiles: both sides of every matching pair, shuffled. Needs at least two pairs. */
export function memoryDeck(pairs: MatchPair[], random: () => number = Math.random): MemoryTile[] {
  if (pairs.length < 2) return [];
  const tiles = pairs.flatMap((pair, index) => [{ pair: index, text: pair.left }, { pair: index, text: pair.right }]);
  return shuffledIndexes(tiles.length, random).map((index) => tiles[index]);
}

/** Two different tiles of the same pair count as a match. */
export function memoryMatch(deck: MemoryTile[], first: number, second: number): boolean {
  return first !== second && deck[first] !== undefined && deck[second] !== undefined && deck[first].pair === deck[second].pair;
}
