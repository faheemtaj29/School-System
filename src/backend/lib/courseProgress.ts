export type LearningItemType = "video" | "pdf" | "note" | "quiz" | "assignment" | "project";
export type LearningItemStatus = "not-started" | "in-progress" | "completed" | "awaiting-grading";

export type LearningItem = {
  id?: string;
  type: LearningItemType;
  title: string;
  required: boolean;
  url?: string;
  content?: string;
  lectureId?: unknown;
  materialId?: unknown;
  quizId?: unknown;
  homeworkId?: unknown;
  videoRequiredPercent?: number;
  videoDurationSeconds?: number;
};

export type LearningTopic = { id?: string; title: string; items?: LearningItem[] };
export type LearningChapter = { id?: string; week: number; title: string; topics?: LearningTopic[] };

export type CourseProgressFacts = {
  completedItemIds: Set<string>;
  openedItemIds: Set<string>;
  videoPercentByItemId: Map<string, number>;
  passedQuizIds: Set<string>;
  attemptedQuizIds: Set<string>;
  homeworkStatusById: Map<string, "submitted" | "late" | "graded">;
  assignmentRule: "submission" | "grading";
};

export type ItemProgress = {
  id: string;
  title: string;
  type: LearningItemType;
  required: boolean;
  status: LearningItemStatus;
  topicId: string;
  chapterId: string;
  url?: string;
  content?: string;
  quizId?: unknown;
  homeworkId?: unknown;
  videoPercent?: number;
  videoRequiredPercent?: number;
  videoDurationSeconds?: number;
};

export type CountProgress = { completed: number; total: number; percent: number };

function percentage(completed: number, total: number) {
  return total === 0 ? 100 : Math.round((completed / total) * 100);
}

function itemStatus(item: LearningItem, facts: CourseProgressFacts): LearningItemStatus {
  const id = item.id || "";
  if (item.type === "video") {
    const percent = facts.videoPercentByItemId.get(id) || 0;
    return percent >= (item.videoRequiredPercent || 90) ? "completed" : percent > 0 ? "in-progress" : "not-started";
  }
  if (item.type === "pdf" || item.type === "note") {
    return facts.completedItemIds.has(id) ? "completed" : facts.openedItemIds.has(id) ? "in-progress" : "not-started";
  }
  if (item.type === "quiz") {
    const quizId = item.quizId ? String(item.quizId) : "";
    if (quizId && facts.passedQuizIds.has(quizId)) return "completed";
    return quizId && facts.attemptedQuizIds.has(quizId) ? "in-progress" : "not-started";
  }
  const homeworkId = item.homeworkId ? String(item.homeworkId) : "";
  const submission = homeworkId ? facts.homeworkStatusById.get(homeworkId) : undefined;
  if (!submission) return "not-started";
  if (facts.assignmentRule === "grading" && submission !== "graded") return "awaiting-grading";
  return "completed";
}

export function calculateCourseProgress(
  chapters: LearningChapter[],
  facts: CourseProgressFacts,
  credentialType: "none" | "certificate" | "diploma",
  minimumProgressPercent: number,
) {
  let requiredCompleted = 0;
  let requiredTotal = 0;
  let completedChapters = 0;
  let nextRequiredItem: ItemProgress | null = null;

  const chapterProgress = chapters.map((chapter, chapterIndex) => {
    const chapterId = chapter.id || `chapter-${chapterIndex + 1}`;
    let chapterCompleted = 0;
    let chapterTotal = 0;
    const topicProgress = (chapter.topics || []).map((topic, topicIndex) => {
      const topicId = topic.id || `${chapterId}-topic-${topicIndex + 1}`;
      const items = (topic.items || []).map((item, itemIndex) => {
        const id = item.id || `${topicId}-item-${itemIndex + 1}`;
        const status = itemStatus({ ...item, id }, facts);
        const percent = item.type === "video" ? facts.videoPercentByItemId.get(id) || 0 : undefined;
        const view: ItemProgress = {
          id,
          title: item.title,
          type: item.type,
          required: item.required,
          status,
          topicId,
          chapterId,
          url: item.url,
          content: item.content,
          quizId: item.quizId ? String(item.quizId) : undefined,
          homeworkId: item.homeworkId ? String(item.homeworkId) : undefined,
          videoPercent: percent,
          videoRequiredPercent: item.videoRequiredPercent,
          videoDurationSeconds: item.videoDurationSeconds,
        };
        if (item.required) {
          requiredTotal += 1;
          chapterTotal += 1;
          if (status === "completed") {
            requiredCompleted += 1;
            chapterCompleted += 1;
          } else if (!nextRequiredItem) {
            nextRequiredItem = view;
          }
        }
        return view;
      });
      const requiredItems = items.filter((item) => item.required);
      return {
        id: topicId,
        title: topic.title,
        progress: {
          completed: requiredItems.filter((item) => item.status === "completed").length,
          total: requiredItems.length,
          percent: percentage(requiredItems.filter((item) => item.status === "completed").length, requiredItems.length),
        } satisfies CountProgress,
        items,
      };
    });
    if (chapterCompleted === chapterTotal) completedChapters += 1;
    return {
      id: chapterId,
      title: chapter.title,
      progress: { completed: chapterCompleted, total: chapterTotal, percent: percentage(chapterCompleted, chapterTotal) },
      topics: topicProgress,
    };
  });

  const progress = { completed: requiredCompleted, total: requiredTotal, percent: percentage(requiredCompleted, requiredTotal) };
  return {
    chapters: chapterProgress,
    progress,
    completedChapters,
    remainingRequiredItems: requiredTotal - requiredCompleted,
    nextRequiredItem,
    credential: {
      type: credentialType,
      eligible: credentialType !== "none" && progress.percent >= minimumProgressPercent,
      minimumProgressPercent,
      remaining: credentialType === "none"
        ? ["No credential is configured for this course."]
        : progress.percent >= minimumProgressPercent
          ? []
          : [`Complete the remaining required items (${requiredCompleted}/${requiredTotal}).`],
    },
  };
}
