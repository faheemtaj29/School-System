"use client";

import { useMemo, useState } from "react";
import {
  lessonQuestions,
  matchingCorrect,
  mediaKind,
  shuffledIndexes,
  type Flashcard,
  type InteractiveContent,
  type MatchPair,
} from "@/lib/lessonQuiz";

export type { InteractiveContent } from "@/lib/lessonQuiz";
export type QuizOutcome = { correct?: boolean[] };

export function EarlyLessonPlayer({ item, language, onQuizFinished }: {
  item: InteractiveContent;
  language?: string;
  onQuizFinished?: (answers: string[]) => Promise<QuizOutcome | void>;
}) {
  const [answer, setAnswer] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<QuizOutcome | null>(null);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [leftPick, setLeftPick] = useState<number | null>(null);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const { symbol, word, sentence, spelling } = item;
  const questions = lessonQuestions(item);
  const current = questions[answers.length];
  const complete = questions.length > 0 && answers.length === questions.length;
  const revealed = complete
    ? outcome?.correct ?? (questions.every((question) => question.correctChoice)
      ? answers.map((value, index) => value === questions[index]?.correctChoice)
      : undefined)
    : undefined;
  const lastQuestion = questions[answers.length - 1];
  const previousFeedback = !complete && answers.length && lastQuestion?.correctChoice
    ? (answers.at(-1) === lastQuestion.correctChoice ? "Previous answer was correct." : "Previous answer was incorrect.")
    : "";

  const flashcards: Flashcard[] = item.flashcards ?? [];
  const matching: MatchPair[] = item.matching ?? [];
  const rightOrder = useMemo(() => shuffledIndexes(matching.length), [matching.length]);
  const matched = matchingCorrect(matching, picks);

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
      const result = await onQuizFinished(attempt);
      if (result?.correct) setOutcome({ correct: result.correct });
    } catch {
      setSaveError("Could not save this attempt.");
    } finally {
      setSaving(false);
    }
  }

  function submitAnswer() {
    if (!answer) return;
    const attempt = [...answers, answer];
    setAnswers(attempt);
    setAnswer("");
    if (attempt.length === questions.length) void recordAttempt(attempt);
  }

  function tryAgain() {
    setAnswers([]);
    setAnswer("");
    setOutcome(null);
    setSaveError("");
  }

  function toggleCard(index: number) {
    setFlipped((currentFlipped) => currentFlipped.includes(index)
      ? currentFlipped.filter((value) => value !== index)
      : [...currentFlipped, index]);
  }

  function pickRight(rightIndex: number) {
    if (leftPick === null) return;
    setPicks((currentPicks) => ({ ...currentPicks, [leftPick]: rightIndex }));
    setLeftPick(null);
  }

  const visualType = mediaKind(item.visualUrl);
  const videoType = mediaKind(item.videoUrl);
  const audioType = mediaKind(item.audioUrl);

  return (
    <div className="early-lesson" dir={language === "urdu" ? "rtl" : undefined} lang={language === "urdu" ? "ur" : undefined}>
      {symbol ? <button type="button" className="early-symbol" onClick={() => speak(symbol)} aria-label={`Hear ${symbol}`}>{symbol}</button> : null}
      <div className="early-actions">
        {word ? <button type="button" onClick={() => speak(word)}>🔊 {word}</button> : null}
        {sentence ? <button type="button" onClick={() => speak(sentence)}>▶ {sentence}</button> : null}
        {spelling ? <button type="button" onClick={() => speak(spelling)}>🔤 {spelling}</button> : null}
      </div>

      {visualType === "image" && item.visualUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="early-media-image" src={item.visualUrl} alt={word ? `${word} visual` : "Lesson visual"} loading="lazy" />
      ) : null}
      {videoType === "video" && item.videoUrl ? (
        <video className="early-media-player" controls preload="metadata" src={item.videoUrl}>Your browser cannot play this lesson video.</video>
      ) : null}
      {videoType === "audio" && item.videoUrl ? (
        <audio className="early-media-player" controls preload="metadata" src={item.videoUrl}>Your browser cannot play this recording.</audio>
      ) : null}
      {audioType === "audio" && item.audioUrl ? (
        <audio className="early-media-player" controls preload="metadata" src={item.audioUrl}>Your browser cannot play this narration.</audio>
      ) : null}
      {audioType === "video" && item.audioUrl ? (
        <video className="early-media-player" controls preload="metadata" src={item.audioUrl}>Your browser cannot play this recording.</video>
      ) : null}

      {flashcards.length ? (
        <section className="early-flashcards" aria-label="Flashcards">
          <h4>Flashcards</h4>
          <p className="early-hint">Tap a card to turn it over.</p>
          <div className="early-flashcard-grid">
            {flashcards.map((card, index) => (
              <button
                key={`${card.front}-${index}`}
                type="button"
                className={`early-flashcard ${flipped.includes(index) ? "flipped" : ""}`}
                aria-pressed={flipped.includes(index)}
                onClick={() => toggleCard(index)}
              >
                <span>{flipped.includes(index) ? card.back : card.front}</span>
                <small>{flipped.includes(index) ? "Back" : "Tap to flip"}</small>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {matching.length ? (
        <section className="early-matching" aria-label="Matching pairs">
          <h4>Match each item</h4>
          <p className="early-hint">Choose a left item, then its partner on the right.</p>
          <div className="early-match-grid">
            <div className="early-match-column">
              {matching.map((pair, index) => {
                const chosen = picks[index];
                const state = chosen === undefined ? "" : (matching[chosen]?.right === pair.right ? "correct" : "incorrect");
                return (
                  <button
                    key={pair.left}
                    type="button"
                    className={leftPick === index ? "selected" : state}
                    aria-pressed={leftPick === index}
                    aria-label={`${pair.left}${state ? `, ${state}` : ""}`}
                    onClick={() => setLeftPick(index)}
                  >
                    {pair.left}{state ? <span aria-hidden="true">{state === "correct" ? " ✓" : " ✗"}</span> : null}
                  </button>
                );
              })}
            </div>
            <div className="early-match-column">
              {rightOrder.map((rightIndex) => (
                <button
                  key={matching[rightIndex]?.right}
                  type="button"
                  disabled={leftPick === null || Object.values(picks).includes(rightIndex)}
                  onClick={() => pickRight(rightIndex)}
                >
                  {matching[rightIndex]?.right}
                </button>
              ))}
            </div>
          </div>
          <p role="status">Matched correctly: {matched} / {matching.length}</p>
          <button type="button" className="btn-ghost" onClick={() => { setPicks({}); setLeftPick(null); }}>Reset matches</button>
        </section>
      ) : null}

      {questions.length ? (
        <section className="early-quiz" aria-label="Lesson quiz">
          {complete ? (
            <>
              <p role="status">
                <strong>{revealed ? `Score: ${revealed.filter(Boolean).length} / ${questions.length}` : "Attempt saved."}</strong>
                {revealed ? ` · ${revealed.filter(Boolean).length === questions.length ? "All answers correct." : "Review the lesson and try again."}` : ""}
              </p>
              {saveError ? <p role="alert">{saveError} <button type="button" onClick={() => void recordAttempt(answers)}>Save attempt again</button></p> : null}
              <button type="button" className="btn-ghost" disabled={saving} onClick={tryAgain}>Try again</button>
            </>
          ) : current ? (
            <>
              <p><strong>{questions.length > 1 ? `${answers.length + 1} / ${questions.length}. ` : ""}{current.prompt}</strong></p>
              <div className="early-choices">
                {current.choices.map((choice) => (
                  <button key={choice} type="button" aria-pressed={answer === choice} className={answer === choice ? "selected" : ""} onClick={() => setAnswer(choice)}>{choice}</button>
                ))}
              </div>
              <button type="button" className="btn-ghost" disabled={!answer || saving} onClick={submitAnswer}>{saving ? "Saving…" : "Check answer"}</button>
              {previousFeedback ? <p role="status">{previousFeedback}</p> : null}
              {saveError ? <p role="alert">{saveError} <button type="button" onClick={() => void recordAttempt(answers)}>Save attempt again</button></p> : null}
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
