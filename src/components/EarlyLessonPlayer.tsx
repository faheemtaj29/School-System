"use client";

import { useState } from "react";
import { lessonQuestions, type LessonQuestion } from "@/lib/lessonQuiz";

export type InteractiveContent = {
  symbol?: string;
  word?: string;
  sentence?: string;
  spelling?: string;
  prompt?: string;
  choices?: string[];
  correctChoice?: string;
  additionalQuestions?: LessonQuestion[];
};

export function EarlyLessonPlayer({ item, language, onQuizFinished }: { item: InteractiveContent; language?: string; onQuizFinished?: (answers: string[]) => Promise<void> }) {
  const [answer, setAnswer] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const { symbol, word, sentence, spelling, prompt, choices, correctChoice } = item;
  const additional = item.additionalQuestions ?? [];
  const questions = lessonQuestions(item);
  const current = questions[answers.length];

  function speak(text: string) {
    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    const useUrdu = language === "urdu" || (language === "bilingual" && /\p{Script=Arabic}/u.test(text));
    utterance.lang = useUrdu ? "ur-PK" : "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  async function recordAttempt(attempt: string[]) {
    if (!onQuizFinished) return;
    setSaving(true);
    setSaveError("");
    try {
      await onQuizFinished(attempt);
    } catch {
      setSaveError("Could not save this attempt.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="early-lesson">
      {symbol ? <button type="button" className="early-symbol" onClick={() => speak(symbol)} aria-label={`Hear ${symbol}`}>{symbol}</button> : null}
      <div className="early-actions">
        {word ? <button type="button" onClick={() => speak(word)}>🔊 {word}</button> : null}
        {sentence ? <button type="button" onClick={() => speak(sentence)}>▶ {sentence}</button> : null}
        {spelling ? <button type="button" onClick={() => speak(spelling)}>🔤 {spelling}</button> : null}
      </div>
      {additional.length && current ? (
        <>
          <p><strong>{answers.length + 1} / {questions.length}. {current.prompt}</strong></p>
          <div className="early-choices">
            {current.choices.map(choice => (
              <button key={choice} type="button" aria-pressed={answer === choice} onClick={() => setAnswer(choice)}>{choice}</button>
            ))}
          </div>
          <button type="button" className="btn-ghost" disabled={!answer} onClick={() => {
            const attempt = [...answers, answer];
            setAnswers(attempt);
            setAnswer("");
            if (attempt.length === questions.length) void recordAttempt(attempt);
          }}>Check answer</button>
          {answers.length ? <p role="status">{answers.at(-1) === questions[answers.length - 1]?.correctChoice ? "Previous answer was correct." : "Previous answer was incorrect."}</p> : null}
        </>
      ) : additional.length ? (
        <>
          <p role="status">Practice score: {questions.filter((question, index) => question.correctChoice === answers[index]).length} / {questions.length}</p>
          {saveError ? <p role="alert">{saveError} <button type="button" onClick={() => void recordAttempt(answers)}>Save attempt again</button></p> : null}
          <button type="button" className="btn-ghost" disabled={saving} onClick={() => { setSaveError(""); setAnswers([]); }}>Try again</button>
        </>
      ) : null}
      {!additional.length && prompt ? <p><strong>{prompt}</strong></p> : null}
      {!additional.length && choices?.length ? (
        <div className="early-choices">
          {choices.map(choice => (
            <button key={choice} type="button" className={answer === choice ? "selected" : ""} aria-pressed={answer === choice} onClick={() => setAnswer(choice)}>
              {choice}
            </button>
          ))}
        </div>
      ) : null}
      {!additional.length && answer ? <p role="status">{answer === correctChoice ? "Great job! Correct answer." : "Try again and listen once more."}</p> : null}
    </div>
  );
}
