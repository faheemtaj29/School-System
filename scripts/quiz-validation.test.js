const test = require("node:test");
const assert = require("node:assert/strict");

test("quiz configuration accepts bounded timers and attempt limits", async () => {
  const { quizSchema } = await import("../src/backend/validators/modules.validator.ts");
  const result = quizSchema.safeParse({
    courseId: "course", title: "Unit test", passPercent: 60, attemptLimit: 2, durationMin: 30,
    questions: [{ prompt: "Pick one", options: ["A", "B"], correctIndex: 1 }], active: true,
  });
  assert.equal(result.success, true);
  assert.equal(result.data.attemptLimit, 2);
  assert.equal(result.data.durationMin, 30);
});

test("quiz configuration rejects an answer key outside available choices", async () => {
  const { quizSchema } = await import("../src/backend/validators/modules.validator.ts");
  const result = quizSchema.safeParse({
    courseId: "course", title: "Bad key", questions: [{ prompt: "Pick one", options: ["A", "B"], correctIndex: 2 }],
  });
  assert.equal(result.success, false);
});

test("quiz attempts require distinct start and answer submission payloads", async () => {
  const { quizAttemptSchema } = await import("../src/backend/validators/modules.validator.ts");
  assert.equal(quizAttemptSchema.safeParse({ action: "start", quizId: "quiz" }).success, true);
  assert.equal(quizAttemptSchema.safeParse({ action: "submit", attemptId: "attempt", answers: [-1, 1] }).success, true);
  assert.equal(quizAttemptSchema.safeParse({ action: "start" }).success, false);
  assert.equal(quizAttemptSchema.safeParse({ action: "submit", attemptId: "attempt", answers: [] }).success, false);
});
