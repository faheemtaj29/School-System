import assert from "node:assert/strict";
import test from "node:test";
import { calculateCourseProgress } from "../src/backend/lib/courseProgress.ts";
import { courseSchema } from "../src/backend/validators/modules.validator.ts";

const chapters = [
  {
    id: "chapter-1",
    week: 1,
    title: "Foundations",
    topics: [{
      id: "topic-1",
      title: "Getting started",
      items: [
        { id: "video-1", type: "video", title: "Lesson video", required: true, videoRequiredPercent: 90 },
        { id: "note-1", type: "note", title: "Reading", required: true },
      ],
    }],
  },
  {
    id: "chapter-2",
    week: 2,
    title: "Practice",
    topics: [{
      id: "topic-2",
      title: "Assessment",
      items: [
        { id: "quiz-item", type: "quiz", title: "Quiz", required: true, quizId: "quiz-1" },
        { id: "project-item", type: "project", title: "Project", required: true, homeworkId: "homework-1" },
        { id: "extra-item", type: "note", title: "Optional reading", required: false },
      ],
    }],
  },
];

const facts = {
  completedItemIds: new Set(["note-1"]),
  openedItemIds: new Set(["note-1"]),
  videoPercentByItemId: new Map([["video-1", 95]]),
  passedQuizIds: new Set(["quiz-1"]),
  attemptedQuizIds: new Set(["quiz-1"]),
  homeworkStatusById: new Map([["homework-1", "submitted"]]),
  assignmentRule: "grading",
};

test("required counts exclude optional work and mark ungraded submissions as awaiting grading", () => {
  const result = calculateCourseProgress(chapters, facts, "certificate", 100);

  assert.deepEqual(result.progress, { completed: 3, total: 4, percent: 75 });
  assert.equal(result.chapters[0].progress.percent, 100);
  assert.deepEqual(
    result.chapters[1].topics[0].items.map((item) => item.status),
    ["completed", "awaiting-grading", "not-started"],
  );
  assert.equal(result.nextRequiredItem.id, "project-item");
  assert.equal(result.credential.eligible, false);
});

test("grading completes the required work and stable item IDs survive outline reorder and rename", () => {
  const gradedFacts = { ...facts, homeworkStatusById: new Map([["homework-1", "graded"]]) };
  const result = calculateCourseProgress([...chapters].reverse().map((chapter) => ({
    ...chapter,
    title: `${chapter.title} revised`,
  })), gradedFacts, "certificate", 100);

  assert.deepEqual(result.progress, { completed: 4, total: 4, percent: 100 });
  assert.equal(result.credential.eligible, true);
  assert.equal(result.chapters.find((chapter) => chapter.id === "chapter-1").progress.completed, 2);
});

test("submission-based assignment rules complete a submitted task without waiting for grading", () => {
  const result = calculateCourseProgress(chapters, { ...facts, assignmentRule: "submission" }, "diploma", 100);
  assert.deepEqual(result.progress, { completed: 4, total: 4, percent: 100 });
});

test("course setup accepts audience, credential rules, and a stable nested outline", () => {
  const result = courseSchema.safeParse({
    code: "DL-101",
    title: "Foundations",
    audience: "both",
    credentialType: "certificate",
    minimumProgressPercent: 80,
    assignmentRule: "submission",
    issuerRoles: ["admin", "teacher"],
    outline: [{
      id: "chapter-1",
      week: 1,
      title: "Getting started",
      type: "lecture",
      topics: [{
        id: "topic-1",
        title: "Introduction",
        items: [{ id: "video-1", type: "video", title: "Watch", required: true, url: "https://example.test/video.mp4", videoDurationSeconds: 120 }],
      }],
    }],
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.audience, "both");
    assert.equal(result.data.minimumProgressPercent, 80);
    assert.equal(result.data.outline[0].topics[0].items[0].id, "video-1");
  }
});
