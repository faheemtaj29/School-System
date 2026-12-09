import test from "node:test";
import assert from "node:assert/strict";
import { EARLY_PACK, defaultSourceFor, earlyYearsLevel, earlyYearsSubjectKey } from "../src/backend/data/earlyYears.ts";

test("class names map to the right starter pack", () => {
  const cases = [["Play Group", "play"], ["Pre-Nursery", "play"], ["Nursery", "nursery"], ["Prep", "prep"], ["Prep (KG)", "prep"],
    ["Class 1", "class1"], ["Class One", "class1"], ["Class 2", "class2"], ["Class 12", "class12"], ["Class 11", "class11"], ["Grade 11", "class11"], ["Class 13", null], ["Class 3", "class3"], ["Class 5", "class5"], ["Class 6", "class6"], ["Class 8", "class8"], ["Class 9", "class9"], ["Class 10", "class10"]];
  for (const [name, expected] of cases) assert.equal(earlyYearsLevel(name), expected, name);
});

test("every starter unit is complete and weeks fit one school year", () => {
  for (const [level, subjects] of Object.entries(EARLY_PACK)) {
    for (const [subject, units] of Object.entries(subjects)) {
      assert.ok(units.length > 0, `${level} ${subject}`);
      for (const unit of units) {
        assert.ok(unit.title && unit.topics.length && unit.objectives.length, `${level} ${subject} ${unit.title}`);
        assert.ok(unit.weeks[0] >= 1 && unit.weeks[1] <= 36 && unit.weeks[0] <= unit.weeks[1], `${level} ${subject} ${unit.title} weeks`);
        assert.ok(unit.lesson.summary.length >= 10, `${level} ${subject} ${unit.title} summary`);
        const l = unit.lesson;
        if (l.quiz) assert.ok(l.quiz[1].includes(l.quiz[2]), `${level} ${unit.title} quiz answer is one of the choices`);
      }
    }
  }
});

test("school subjects map to pack subjects", () => {
  assert.equal(earlyYearsSubjectKey({ name: "Islamiyat" }), "islamiat");
  assert.equal(earlyYearsSubjectKey({ name: "Urdu" }), "urdu");
  assert.equal(earlyYearsSubjectKey({ name: "Mathematics" }), "math");
  assert.equal(earlyYearsSubjectKey({ name: "Rhymes" }), "rhymes");
  assert.equal(earlyYearsSubjectKey({ name: "Chemistry" }), "chemistry");
  assert.equal(earlyYearsSubjectKey({ name: "Physics" }), "physics");
  assert.equal(earlyYearsSubjectKey({ name: "Pakistan Studies" }), "social");
  assert.equal(earlyYearsSubjectKey({ name: "Painting" }), null);
  assert.equal(earlyYearsSubjectKey({ name: "General Science" }), "science");
  assert.equal(earlyYearsSubjectKey({ name: "Computer Studies" }), "computer");
  assert.equal(earlyYearsSubjectKey({ name: "Social Studies" }), "social");
});

test("core subjects default to Cambridge and local subjects to the national curriculum", () => {
  assert.equal(defaultSourceFor("math"), "Cambridge");
  assert.equal(defaultSourceFor("english"), "Cambridge");
  assert.equal(defaultSourceFor("islamiat"), "Federal (SNC)");
  assert.equal(defaultSourceFor("urdu"), "Federal (SNC)");
  assert.equal(defaultSourceFor("art"), "School's own");
});
