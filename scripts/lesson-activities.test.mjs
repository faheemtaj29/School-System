import test from "node:test";
import assert from "node:assert/strict";
import {
  lessonQuestions,
  matchingCorrect,
  mediaKind,
  normalizeFlashcards,
  normalizeMatching,
  shuffledIndexes,
  withoutAnswers,
  normalizeTyping,
  normalizeReading,
  normalizeRhyme,
  scriptOf,
  typingScore,
  KEYBOARD_ROWS,
} from "../src/lib/lessonQuiz.ts";

test("lesson questions combine the main question with additional ones", () => {
  const questions = lessonQuestions({
    prompt: "Which word starts with A?",
    choices: ["Apple", "Ball"],
    correctChoice: "Apple",
    additionalQuestions: [{ prompt: "Which is a fruit?", choices: ["Apple", "Cat"], correctChoice: "Apple" }],
  });
  assert.equal(questions.length, 2);
  assert.equal(questions[0].prompt, "Which word starts with A?");
  assert.equal(questions[1].correctChoice, "Apple");
});

test("a main question without an answer key stays playable", () => {
  const questions = lessonQuestions({ prompt: "Name the letter", choices: ["A", "B"] });
  assert.equal(questions.length, 1);
  assert.equal(questions[0].correctChoice, undefined);
});

test("flashcards are trimmed, deduplicated and bounded", () => {
  const cards = normalizeFlashcards([
    { front: " Apple ", back: " Fruit " },
    { front: "apple", back: "fruit" },
    { front: "", back: "Missing front" },
    { front: "Ball", back: "" },
    ...Array.from({ length: 25 }, (_, index) => ({ front: `Word ${index}`, back: `Meaning ${index}` })),
  ]);
  assert.equal(cards.length, 20);
  assert.deepEqual(cards[0], { front: "Apple", back: "Fruit" });
  assert.equal(cards.filter((card) => card.front.toLowerCase() === "apple").length, 1);
});

test("matching pairs require both sides and unique labels", () => {
  const pairs = normalizeMatching([
    { left: "Apple", right: "Fruit" },
    { left: "apple", right: "Tree" },
    { left: "Carrot", right: "fruit" },
    { left: "Carrot", right: "Vegetable" },
    { left: "Only left", right: " " },
  ]);
  assert.deepEqual(pairs, [
    { left: "Apple", right: "Fruit" },
    { left: "Carrot", right: "Vegetable" },
  ]);
});

test("normalisation never mutates the editor drafts", () => {
  const drafts = [{ front: " A ", back: " B " }];
  normalizeFlashcards(drafts);
  assert.deepEqual(drafts, [{ front: " A ", back: " B " }]);
});

test("shuffled indexes return a deterministic permutation", () => {
  const random = () => 0.42;
  assert.deepEqual(shuffledIndexes(4, random), shuffledIndexes(4, random));
  assert.deepEqual([...shuffledIndexes(5, random)].sort((a, b) => a - b), [0, 1, 2, 3, 4]);
  assert.deepEqual(shuffledIndexes(0), []);
});

test("matching score counts only correct left-to-right pairs", () => {
  const pairs = [
    { left: "Apple", right: "Fruit" },
    { left: "Carrot", right: "Vegetable" },
  ];
  assert.equal(matchingCorrect(pairs, { 0: 0, 1: 1 }), 2);
  assert.equal(matchingCorrect(pairs, { 0: 1, 1: 0 }), 0);
  assert.equal(matchingCorrect(pairs, { 0: 0 }), 1);
});

test("student content strips answer keys without touching the source", () => {
  const content = {
    prompt: "Which word starts with A?",
    choices: ["Apple", "Ball"],
    correctChoice: "Apple",
    additionalQuestions: [{ prompt: "Which is a fruit?", choices: ["Apple", "Cat"], correctChoice: "Apple" }],
  };
  const safe = withoutAnswers(content);
  assert.equal(safe.correctChoice, undefined);
  assert.equal(safe.additionalQuestions?.[0].correctChoice, undefined);
  assert.equal(content.correctChoice, "Apple");
  assert.equal(content.additionalQuestions[0].correctChoice, "Apple");
  assert.equal(safe.prompt, content.prompt);
});

test("media kind is inferred from the file extension", () => {
  assert.equal(mediaKind("/api/uploads/files/visual-lessons/chart.png"), "image");
  assert.equal(mediaKind("https://example.test/audio.mp3?download=1"), "audio");
  assert.equal(mediaKind("https://example.test/video.webm#t=10"), "video");
  assert.equal(mediaKind("https://example.test/worksheet.pdf"), "file");
  assert.equal(mediaKind(undefined), null);
});

test("typing items are trimmed, de-duplicated and bounded", () => {
  const items = normalizeTyping([{ target: "  Apple " }, { target: "Apple" }, { target: "" }, { target: "آم", hint: "mango" }]);
  assert.deepEqual(items, [{ target: "Apple" }, { target: "آم", hint: "mango" }]);
  assert.equal(normalizeTyping(Array.from({ length: 30 }, (_, i) => ({ target: "w" + i }))).length, 10);
});

test("typing score counts characters typed correctly in place", () => {
  assert.deepEqual(typingScore("cat", "cat", 6), { accuracy: 100, wpm: 6 });
  assert.equal(typingScore("cat", "cut", 6).accuracy, 67);
  assert.equal(typingScore("cat", "", 6).accuracy, 0);
  assert.equal(typingScore("cat", "catalog", 6).accuracy, 43);
  assert.deepEqual(typingScore("", "x", 5), { accuracy: 0, wpm: 0 });
});

test("urdu text gets the urdu keyboard and english text the english one", () => {
  assert.equal(scriptOf("آم"), "urdu");
  assert.equal(scriptOf("Apple"), "english");
  assert.ok(KEYBOARD_ROWS.urdu.flat().includes("ٹ"));
  assert.equal(KEYBOARD_ROWS.english.flat().length, 26);
});

test("reading pages and rhymes ignore empty content", () => {
  assert.deepEqual(normalizeReading(["  one ", "", "two"]), ["one", "two"]);
  assert.equal(normalizeRhyme({ title: "Ducks", lines: ["", " "] }), undefined);
  assert.deepEqual(normalizeRhyme({ title: " Ducks ", lines: ["line a", "", "line b"] }), { title: "Ducks", lines: ["line a", "line b"] });
});
