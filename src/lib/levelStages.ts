/**
 * One place that describes every learning level. Programs, the lesson editor, the syllabus
 * workspace and the learner journey all read from here, so a level looks and behaves the same
 * everywhere. Nothing here is stored; it only drives defaults and labels.
 */
export type AgeBand = "early" | "primary" | "middle" | "senior";
export type StageKey = "play" | "primary" | "middle" | "short" | "certificate" | "diploma" | "degree" | "custom";
export type ActivityKey = "rhyme" | "flashcards" | "matching" | "quiz" | "tracing" | "typing" | "reading" | "memory";

export type Stage = {
  key: StageKey;
  label: string;
  badge: string;
  blurb: string;
  /** Strong colour for headers, soft colour for backgrounds, ink for text on the soft colour. */
  color: string;
  tint: string;
  ink: string;
  ageBand: AgeBand | null;
  /** Values for the existing course and program fields. Only fields that already exist. */
  course: { level: "short" | "certificate" | "diploma" | "degree"; audience: "school" | "external" | "both"; credentialType: "none" | "certificate" | "diploma" };
  structure: string;
  activities: ActivityKey[];
  progress: string;
  parentView: string;
};

const ALL: ActivityKey[] = ["rhyme", "flashcards", "matching", "quiz", "tracing", "typing", "reading", "memory"];

export const STAGES: Stage[] = [
  {
    key: "play", label: "Play and Nursery", badge: "P", blurb: "Ages 3 to 5. Rhymes, sounds, flashcards",
    color: "#d6483d", tint: "#fceae8", ink: "#b42318", ageBand: "early",
    course: { level: "short", audience: "school", credentialType: "none" },
    structure: "Session, Term, Subject, Topic, Activity",
    activities: ["rhyme", "flashcards", "matching", "quiz", "tracing", "typing", "reading", "memory"],
    progress: "Stars and badges, no marks", parentView: "On. Parents see finished activities",
  },
  {
    key: "primary", label: "Primary", badge: "1", blurb: "Class 1 to 5. Reading, typing, games",
    color: "#e8992e", tint: "#fcf1dd", ink: "#8a5a0a", ageBand: "primary",
    course: { level: "short", audience: "school", credentialType: "none" },
    structure: "Session, Term, Subject, Unit, Topic",
    activities: ["flashcards", "matching", "quiz", "typing", "reading", "memory", "rhyme"],
    progress: "Stars, badges and simple percentages", parentView: "On. Parents see lessons, typing and reading",
  },
  {
    key: "middle", label: "Middle and Secondary", badge: "6", blurb: "Class 6 to 10. Notes, quizzes, papers",
    color: "#4c5fd5", tint: "#eceefc", ink: "#3a46a8", ageBand: "middle",
    course: { level: "short", audience: "school", credentialType: "none" },
    structure: "Session, Term, Subject, Unit, Topic",
    activities: ["quiz", "flashcards", "typing", "reading", "matching"],
    progress: "Percentages and quiz results", parentView: "On. Parents see results and weak topics",
  },
  {
    key: "short", label: "Short course", badge: "S", blurb: "Workshops and skill courses",
    color: "#0b8aa3", tint: "#e3f4f7", ink: "#0b6376", ageBand: null,
    course: { level: "short", audience: "both", credentialType: "none" },
    structure: "Course, Lecture, Material, Quiz",
    activities: ["quiz", "reading", "typing"],
    progress: "Lectures completed", parentView: "Optional",
  },
  {
    key: "certificate", label: "Certificate", badge: "C", blurb: "Internal school certificate",
    color: "#157a5c", tint: "#e3f2ec", ink: "#0e5c44", ageBand: null,
    course: { level: "certificate", audience: "both", credentialType: "certificate" },
    structure: "Program, Course, Lecture, Quiz",
    activities: ["quiz", "reading", "typing"],
    progress: "Courses completed toward the certificate", parentView: "Optional",
  },
  {
    key: "diploma", label: "Diploma", badge: "D", blurb: "Multi-semester internal diploma",
    color: "#ea7a1c", tint: "#fef0e0", ink: "#9a3d06", ageBand: "senior",
    course: { level: "diploma", audience: "both", credentialType: "diploma" },
    structure: "Program, Semester, Course, Lecture, Quiz",
    activities: ["quiz", "reading"],
    progress: "Courses completed and percentage", parentView: "Optional",
  },
  {
    key: "degree", label: "Degree / University", badge: "U", blurb: "Years, semesters, credit hours",
    color: "#7a4cd5", tint: "#f0eafc", ink: "#5b34b0", ageBand: "senior",
    course: { level: "degree", audience: "both", credentialType: "diploma" },
    structure: "Year or Semester, Course, Chapter, Topic, Resource",
    activities: ["quiz", "reading"],
    progress: "Credit hours, percentage, GPA", parentView: "Optional",
  },
  {
    key: "custom", label: "Custom", badge: "+", blurb: "Build your own structure",
    color: "#d6338a", tint: "#fde7f3", ink: "#a3105f", ageBand: null,
    course: { level: "certificate", audience: "both", credentialType: "none" },
    structure: "Your own structure",
    activities: ALL,
    progress: "Your own", parentView: "Optional",
  },
];

export const ACTIVITY_LABELS: Record<ActivityKey, { label: string; group: string }> = {
  rhyme: { label: "Rhyme or song", group: "Listen and say" },
  flashcards: { label: "Flashcards", group: "Look and match" },
  matching: { label: "Matching", group: "Look and match" },
  quiz: { label: "Picture quiz", group: "Look and match" },
  tracing: { label: "Letter tracing", group: "Write and type" },
  typing: { label: "Typing: English or Urdu", group: "Write and type" },
  reading: { label: "Book reading", group: "Read and play" },
  memory: { label: "Memory game", group: "Read and play" },
};

export const STAGE_BY_KEY: Record<StageKey, Stage> = Object.fromEntries(STAGES.map((stage) => [stage.key, stage])) as Record<StageKey, Stage>;

/** Which stage a lesson's age band belongs to. Senior lessons use the Middle and Secondary look. */
export function stageForAgeBand(band: AgeBand | undefined): Stage {
  if (band === "early") return STAGE_BY_KEY.play;
  if (band === "primary") return STAGE_BY_KEY.primary;
  return STAGE_BY_KEY.middle;
}

/** Activities to offer first for a lesson's age band. The editor can always show the rest. */
export function activitiesForBand(band: AgeBand | undefined): ActivityKey[] {
  return stageForAgeBand(band).activities;
}

/** Groups an activity list for the "Add an activity" panel, keeping the original group order. */
export function groupedActivities(keys: ActivityKey[]): { group: string; items: ActivityKey[] }[] {
  const groups: { group: string; items: ActivityKey[] }[] = [];
  for (const key of keys) {
    const group = ACTIVITY_LABELS[key].group;
    const found = groups.find((entry) => entry.group === group);
    if (found) found.items.push(key); else groups.push({ group, items: [key] });
  }
  return groups;
}

/** Which activities a lesson actually contains, from its saved interactive block. */
export function activitiesInLesson(interactive?: {
  prompt?: string; additionalQuestions?: unknown[]; flashcards?: unknown[]; matching?: unknown[];
  typing?: unknown[]; reading?: unknown[]; rhyme?: unknown; tracing?: boolean; memory?: boolean;
} | null): ActivityKey[] {
  if (!interactive) return [];
  const found: ActivityKey[] = [];
  if (interactive.rhyme) found.push("rhyme");
  if (interactive.flashcards?.length) found.push("flashcards");
  if (interactive.matching?.length) found.push("matching");
  if (interactive.prompt || interactive.additionalQuestions?.length) found.push("quiz");
  if (interactive.tracing) found.push("tracing");
  if (interactive.typing?.length) found.push("typing");
  if (interactive.reading?.length) found.push("reading");
  if (interactive.memory && (interactive.matching?.length ?? 0) >= 2) found.push("memory");
  return found;
}

/** What must be true before a lesson is published. */
export function publishChecklist(input: { topic: string; summary: string; activities: number; previewed: boolean }): { label: string; done: boolean }[] {
  return [
    { label: "Class and topic", done: Boolean(input.topic.trim()) },
    { label: "Summary of at least 10 letters", done: input.summary.trim().length >= 10 },
    { label: "At least one activity or media file", done: input.activities > 0 },
    { label: "Student preview opened", done: input.previewed },
  ];
}
