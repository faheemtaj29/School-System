const test = require("node:test");
const assert = require("node:assert/strict");

test("starter packs have unique identities, distinct choices and valid answer references", async () => {
  const { VISUAL_LESSON_PACKS: packs } = await import("../src/backend/data/visualLessonPacks.ts");
  assert.equal(new Set(packs.map((pack) => pack.key)).size, packs.length);
  for (const pack of packs) {
    assert.equal(new Set(pack.lessons.map((lesson) => lesson.key)).size, pack.lessons.length, pack.key);
    for (const lesson of pack.lessons) {
      const choices = lesson.choices.map((choice) => choice.trim().toLowerCase());
      assert.equal(new Set(choices).size, choices.length, lesson.topic);
      assert.equal(choices.filter((choice) => choice === lesson.correctChoice.trim().toLowerCase()).length, 1, lesson.topic);
      assert.ok(lesson.prompt.trim() && lesson.summary.trim(), lesson.topic);
    }
  }
  const hen = packs.find((pack) => pack.key === "reading-cvc").lessons.find((lesson) => lesson.key === "hen");
  assert.match(hen.prompt, /rhymes with pen/);
  assert.equal(hen.correctChoice, "hen");
});
