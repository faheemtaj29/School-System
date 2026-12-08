/**
 * Builds a learner's journey from records the system already keeps: lesson progress, typing,
 * reading, tracing and game results. It only reads. Marks and results stay in Exams and Results.
 */
export type JourneyProgress = {
  resourceId: string;
  subjectId?: string;
  status?: "started" | "completed";
  completedAt?: Date | string;
  updatedAt?: Date | string;
  quiz?: { correct?: boolean[] };
  activity?: {
    typing?: { accuracy?: number; wpm?: number; bestAccuracy?: number; bestWpm?: number; attempts?: number; at?: Date | string };
    reading?: { pagesRead?: number; at?: Date | string };
    tracingAt?: Date | string;
    games?: { played?: number; won?: number; at?: Date | string };
  };
};
export type JourneyResource = { id: string; subjectId: string; title: string; readingPages?: number };
export type JourneySubject = { id: string; name: string };

export type JourneyEvent = { id: string; title: string; kind: "Lesson" | "Quiz" | "Typing" | "Book reading" | "Tracing" | "Game"; result: string; at: string };
export type JourneyBadge = { key: string; label: string; earned: boolean; hint: string; color: string };
export type Journey = {
  totals: { lessonsDone: number; lessonsTotal: number; booksRead: number; bestWpm: number; bestAccuracy: number; gamesPlayed: number; gamesWon: number };
  subjects: { id: string; name: string; done: number; total: number; percent: number }[];
  week: { label: string; date: string; count: number }[];
  badges: JourneyBadge[];
  recent: JourneyEvent[];
};

const iso = (value?: Date | string) => (value ? new Date(value).toISOString() : "");

/** YYYY-MM-DD of an instant in a time zone; falls back to UTC for an unknown zone. */
export function dayKey(value: Date | string, timeZone = "UTC"): string {
  const date = new Date(value);
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function validTimeZone(zone?: string | null): string {
  if (!zone) return "UTC";
  try { new Intl.DateTimeFormat("en", { timeZone: zone }); return zone; } catch { return "UTC"; }
}

function lastDays(now: Date, timeZone: string, days = 7) {
  const keys: { date: string; label: string }[] = [];
  for (let back = days - 1; back >= 0; back -= 1) {
    const moment = new Date(now.getTime() - back * 86_400_000);
    keys.push({
      date: dayKey(moment, timeZone),
      label: new Intl.DateTimeFormat("en", { timeZone, weekday: "short" }).format(moment),
    });
  }
  return keys;
}

export function buildJourney(input: { progress: JourneyProgress[]; resources: JourneyResource[]; subjects: JourneySubject[]; now?: Date; timeZone?: string }): Journey {
  const now = input.now ?? new Date();
  const timeZone = validTimeZone(input.timeZone);
  const byResource = new Map(input.resources.map((resource) => [resource.id, resource]));
  const known = input.progress.filter((row) => byResource.has(String(row.resourceId)));
  const completed = new Set(known.filter((row) => row.status === "completed").map((row) => String(row.resourceId)));

  const events: JourneyEvent[] = [];
  let booksRead = 0, bestWpm = 0, bestAccuracy = 0, gamesPlayed = 0, gamesWon = 0, tracings = 0, perfectQuiz = false;
  for (const row of known) {
    const resource = byResource.get(String(row.resourceId))!;
    const title = resource.title;
    const id = String(row.resourceId);
    if (row.status === "completed" && row.completedAt) events.push({ id: `${id}:lesson`, title, kind: "Lesson", result: "Completed", at: iso(row.completedAt) });
    const typing = row.activity?.typing;
    if (typing?.at) events.push({ id: `${id}:typing`, title, kind: "Typing", result: `${typing.accuracy ?? 0}% accuracy, ${typing.wpm ?? 0} wpm`, at: iso(typing.at) });
    bestWpm = Math.max(bestWpm, typing?.bestWpm ?? typing?.wpm ?? 0);
    bestAccuracy = Math.max(bestAccuracy, typing?.bestAccuracy ?? typing?.accuracy ?? 0);
    const reading = row.activity?.reading;
    if (reading?.at) {
      const pages = reading.pagesRead ?? 0;
      const total = resource.readingPages ?? 0;
      const finished = total > 0 && pages >= total;
      if (finished) booksRead += 1;
      events.push({ id: `${id}:reading`, title, kind: "Book reading", result: finished ? "Finished" : `${pages} page${pages === 1 ? "" : "s"} read`, at: iso(reading.at) });
    }
    if (row.activity?.tracingAt) { tracings += 1; events.push({ id: `${id}:tracing`, title, kind: "Tracing", result: "Done", at: iso(row.activity.tracingAt) }); }
    const games = row.activity?.games;
    if (games?.at) {
      gamesPlayed += games.played ?? 0;
      gamesWon += games.won ?? 0;
      events.push({ id: `${id}:game`, title, kind: "Game", result: `Won ${games.won ?? 0} of ${games.played ?? 0}`, at: iso(games.at) });
    }
    const correct = row.quiz?.correct;
    if (correct?.length) {
      const right = correct.filter(Boolean).length;
      if (right === correct.length) perfectQuiz = true;
      events.push({ id: `${id}:quiz`, title, kind: "Quiz", result: `${right} of ${correct.length}`, at: iso(row.updatedAt) });
    }
  }
  events.sort((a, b) => b.at.localeCompare(a.at));

  const days = lastDays(now, timeZone);
  const week = days.map((day) => ({ ...day, count: events.filter((event) => event.at && dayKey(event.at, timeZone) === day.date).length }));

  const subjects = input.subjects.map((subject) => {
    const total = input.resources.filter((resource) => resource.subjectId === subject.id).length;
    const done = input.resources.filter((resource) => resource.subjectId === subject.id && completed.has(resource.id)).length;
    return { id: subject.id, name: subject.name, done, total, percent: total ? Math.round((done / total) * 100) : 0 };
  });

  const lessonsDone = completed.size;
  const badges: JourneyBadge[] = [
    { key: "first-reader", label: "First reader", earned: booksRead >= 1, hint: "Finish reading one book", color: "#ea7a1c" },
    { key: "fast-typist", label: "Fast typist", earned: bestWpm >= 15 && bestAccuracy >= 80, hint: "Type 15 words a minute with 80% accuracy", color: "#0b8aa3" },
    { key: "game-winner", label: "Game winner", earned: gamesWon >= 1, hint: "Win one memory game", color: "#d6338a" },
    { key: "tracer", label: "Letter tracer", earned: tracings >= 1, hint: "Trace one letter", color: "#7a4cd5" },
    { key: "quiz-star", label: "Quiz star", earned: perfectQuiz, hint: "Answer every question of a lesson quiz correctly", color: "#4c5fd5" },
    { key: "finisher", label: "Lesson finisher", earned: lessonsDone >= 5, hint: "Complete 5 lessons", color: "#157a5c" },
  ];

  return {
    totals: { lessonsDone, lessonsTotal: input.resources.length, booksRead, bestWpm, bestAccuracy, gamesPlayed, gamesWon },
    subjects, week, badges, recent: events.slice(0, 10),
  };
}
