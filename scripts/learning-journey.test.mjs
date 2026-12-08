import test from "node:test";
import assert from "node:assert/strict";
import { buildJourney, dayKey, validTimeZone } from "../src/lib/learningJourney.ts";
import { memoryDeck, memoryMatch } from "../src/lib/lessonQuiz.ts";
import { activitiesForBand, activitiesInLesson, groupedActivities, publishChecklist, stageForAgeBand, STAGES } from "../src/lib/levelStages.ts";

const now = new Date("2026-12-08T10:00:00Z");
const subjects = [{ id: "s1", name: "English" }, { id: "s2", name: "Science" }];
const resources = [
  { id: "a", subjectId: "s1", title: "A for Apple", readingPages: 2 },
  { id: "b", subjectId: "s1", title: "B for Ball", readingPages: 0 },
  { id: "c", subjectId: "s2", title: "Plants" },
];

test("journey totals, subjects and recent events come from learning records", () => {
  const journey = buildJourney({ now, subjects, resources, progress: [
    { resourceId: "a", status: "completed", completedAt: "2026-12-07T08:00:00Z", activity: {
      typing: { accuracy: 96, wpm: 18, bestAccuracy: 96, bestWpm: 18, attempts: 2, at: "2026-12-08T07:00:00Z" },
      reading: { pagesRead: 2, at: "2026-12-06T07:00:00Z" },
      tracingAt: "2026-12-05T07:00:00Z", games: { played: 3, won: 2, at: "2026-12-08T09:00:00Z" } },
      quiz: { correct: [true, true] }, updatedAt: "2026-12-04T07:00:00Z" },
    { resourceId: "ghost", status: "completed", completedAt: "2026-12-08T08:00:00Z" },
  ] });
  assert.equal(journey.totals.lessonsDone, 1);
  assert.equal(journey.totals.lessonsTotal, 3);
  assert.equal(journey.totals.booksRead, 1);
  assert.equal(journey.totals.bestWpm, 18);
  assert.equal(journey.totals.gamesPlayed, 3);
  assert.equal(journey.totals.gamesWon, 2);
  assert.deepEqual(journey.subjects.map((s) => [s.id, s.done, s.total, s.percent]), [["s1", 1, 2, 50], ["s2", 0, 1, 0]]);
  assert.equal(journey.recent[0].kind, "Game");
  assert.ok(!journey.recent.some((event) => event.title === "ghost"));
  assert.equal(journey.week.length, 7);
  assert.equal(journey.week.at(-1).date, "2026-12-08");
  assert.equal(journey.week.at(-1).count, 2);
  const earned = Object.fromEntries(journey.badges.map((b) => [b.key, b.earned]));
  assert.deepEqual([earned["first-reader"], earned["fast-typist"], earned["game-winner"], earned["tracer"], earned["quiz-star"], earned["finisher"]], [true, true, true, true, true, false]);
});

test("an empty journey is all zeros and earns no badges", () => {
  const journey = buildJourney({ now, subjects: [], resources: [], progress: [] });
  assert.equal(journey.totals.lessonsTotal, 0);
  assert.equal(journey.recent.length, 0);
  assert.ok(journey.badges.every((badge) => !badge.earned));
});

test("time zones decide which day an activity belongs to", () => {
  assert.equal(dayKey("2026-12-07T21:00:00Z", "Asia/Karachi"), "2026-12-08");
  assert.equal(dayKey("2026-12-07T21:00:00Z", "UTC"), "2026-12-07");
  assert.equal(validTimeZone("Not/AZone"), "UTC");
});

test("memory deck holds both sides of every pair and only different tiles of one pair match", () => {
  const pairs = [{ left: "A", right: "Apple" }, { left: "B", right: "Ball" }];
  const deck = memoryDeck(pairs, () => 0.5);
  assert.equal(deck.length, 4);
  assert.deepEqual(deck.map((tile) => tile.text).sort(), ["A", "Apple", "B", "Ball"]);
  const a = deck.findIndex((tile) => tile.text === "A");
  const apple = deck.findIndex((tile) => tile.text === "Apple");
  const ball = deck.findIndex((tile) => tile.text === "Ball");
  assert.equal(memoryMatch(deck, a, apple), true);
  assert.equal(memoryMatch(deck, a, ball), false);
  assert.equal(memoryMatch(deck, a, a), false);
  assert.deepEqual(memoryDeck([pairs[0]]), []);
});

test("levels list the right activities and the lesson editor can read what a lesson contains", () => {
  assert.equal(stageForAgeBand("early").key, "play");
  assert.equal(stageForAgeBand("senior").key, "middle");
  assert.ok(activitiesForBand("early").includes("tracing"));
  assert.ok(!activitiesForBand("middle").includes("tracing"));
  assert.equal(STAGES.length, new Set(STAGES.map((stage) => stage.key)).size);
  assert.deepEqual(groupedActivities(["rhyme", "flashcards", "quiz"]).map((g) => g.group), ["Listen and say", "Look and match"]);
  assert.deepEqual(activitiesInLesson({ prompt: "Q", matching: [{}, {}], memory: true, tracing: true }), ["matching", "quiz", "tracing", "memory"]);
  assert.deepEqual(activitiesInLesson({ memory: true, matching: [{}] }), ["matching"]);
  const list = publishChecklist({ topic: "A", summary: "short", activities: 0, previewed: false });
  assert.deepEqual(list.map((item) => item.done), [true, false, false, false]);
});
