export type LessonQuestion = { prompt: string; choices: string[]; correctChoice: string };

export function lessonQuestions(content?: Partial<LessonQuestion> & { additionalQuestions?: LessonQuestion[] }) {
  const additional = content?.additionalQuestions ?? [];
  if (!content?.prompt || !content.choices?.length || !content.correctChoice) return additional;
  const { prompt, choices, correctChoice } = content;
  return [{ prompt, choices, correctChoice }, ...additional];
}
