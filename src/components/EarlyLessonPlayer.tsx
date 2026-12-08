"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LessonTyping } from "@/components/LessonTyping";
import {
  lessonQuestions,
  matchingCorrect,
  mediaKind,
  memoryDeck,
  memoryMatch,
  shuffledIndexes,
  type Flashcard,
  type InteractiveContent,
  type MatchPair,
} from "@/lib/lessonQuiz";

export type { InteractiveContent } from "@/lib/lessonQuiz";
export type QuizOutcome = { correct?: boolean[] };
/** Practice results reported by the typing, reading and tracing activities. */
export type LessonActivity =
  | { kind: "typing"; accuracy: number; wpm: number }
  | { kind: "reading"; pagesRead: number }
  | { kind: "tracing" }
  | { kind: "game"; won: boolean };

export function EarlyLessonPlayer({ item, language, onQuizFinished, onActivity }: {
  item: InteractiveContent;
  language?: string;
  onQuizFinished?: (answers: string[]) => Promise<QuizOutcome | void>;
  onActivity?: (activity: LessonActivity) => Promise<void> | void;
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

      {item.rhyme?.title && item.rhyme.lines?.length ? (
        <section className="early-rhyme" aria-label="Rhyme">
          <h4>{item.rhyme.title}</h4>
          <ol>{item.rhyme.lines.map((line, index) => <li key={index}>{line}</li>)}</ol>
          <button type="button" className="btn-ghost" onClick={() => speak(item.rhyme!.lines.join(". "))}>🔊 Read the rhyme aloud</button>
        </section>
      ) : null}

      {item.memory && (item.matching?.length ?? 0) >= 2 ? <MemoryGame pairs={item.matching!} speak={speak} onFinish={(won) => void onActivity?.({ kind: "game", won })} /> : null}

      {item.tracing && symbol ? <TracingPad symbol={symbol} onDone={() => void onActivity?.({ kind: "tracing" })} /> : null}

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

      {item.reading?.length ? <ReadingPages pages={item.reading} speak={speak} onFinish={(pagesRead) => void onActivity?.({ kind: "reading", pagesRead })} /> : null}

      {item.typing?.length ? <LessonTyping items={item.typing} onDone={(result) => void onActivity?.({ kind: "typing", ...result })} /> : null}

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

/** Trace the lesson symbol with a finger or mouse. */
function TracingPad({ symbol, onDone }: { symbol: string; onDone?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [done, setDone] = useState(false);
  const paintGuide = useCallback(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    ctx.clearRect(0, 0, el.width, el.height);
    ctx.fillStyle = "#d0d5dd";
    ctx.font = "bold 150px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(symbol, el.width / 2, el.height / 2);
  }, [symbol]);
  useEffect(() => paintGuide(), [paintGuide]);

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const el = canvas.current!;
    const rect = el.getBoundingClientRect();
    return { x: ((event.clientX - rect.left) * el.width) / rect.width, y: ((event.clientY - rect.top) * el.height) / rect.height };
  }
  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    drawing.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, y } = point(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }
  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = canvas.current?.getContext("2d");
    if (!drawing.current || !ctx) return;
    const { x, y } = point(event);
    ctx.strokeStyle = "#157a5c";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  return (
    <section className="early-tracing" aria-label="Letter tracing">
      <h4>Trace it</h4>
      <p className="early-hint">Draw over the grey letter with your finger or mouse.</p>
      <canvas
        ref={canvas}
        width={320}
        height={220}
        role="img"
        aria-label={`Tracing pad for ${symbol}`}
        style={{ touchAction: "none", maxWidth: "100%", border: "2px dashed #98a2b3", borderRadius: 12, background: "#fff" }}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={() => { drawing.current = false; }}
        onPointerCancel={() => { drawing.current = false; }}
      />
      <div className="early-actions">
        <button type="button" className="btn-ghost" onClick={() => { paintGuide(); setDone(false); }}>Clear</button>
        <button type="button" className="btn-ghost" disabled={done} onClick={() => { setDone(true); onDone?.(); }}>{done ? "Done ✓" : "I traced it"}</button>
      </div>
    </section>
  );
}

/** Page-by-page reading with read-aloud. */
function ReadingPages({ pages, speak, onFinish }: { pages: string[]; speak: (text: string) => void; onFinish?: (pagesRead: number) => void }) {
  const [page, setPage] = useState(0);
  const [finished, setFinished] = useState(false);
  const last = page === pages.length - 1;
  return (
    <section className="early-reading" aria-label="Reading">
      <h4>Read</h4>
      <p className="early-hint">Page {page + 1} of {pages.length}</p>
      <p className="early-reading-page">{pages[page]}</p>
      <div className="early-actions">
        <button type="button" className="btn-ghost" onClick={() => speak(pages[page])}>🔊 Read this page to me</button>
        <button type="button" className="btn-ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Back</button>
        {!last ? <button type="button" className="btn-ghost" onClick={() => setPage(page + 1)}>Next page</button> : null}
        {last ? <button type="button" className="btn-ghost" disabled={finished} onClick={() => { setFinished(true); onFinish?.(pages.length); }}>{finished ? "Finished ✓" : "I finished reading"}</button> : null}
      </div>
    </section>
  );
}

/** Flip two tiles at a time and find every pair. Built from the lesson's matching pairs. */
function MemoryGame({ pairs, speak, onFinish }: { pairs: MatchPair[]; speak: (text: string) => void; onFinish?: (won: boolean) => void }) {
  const [round, setRound] = useState(0);
  const deck = useMemo(() => memoryDeck(pairs), [pairs, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const reported = useRef(false);
  const won = deck.length > 0 && found.length === deck.length;

  useEffect(() => {
    if (won && !reported.current) { reported.current = true; onFinish?.(true); }
  }, [won, onFinish]);

  function flip(index: number) {
    if (open.length === 2 || open.includes(index) || found.includes(index)) return;
    speak(deck[index].text);
    const next = [...open, index];
    setOpen(next);
    if (next.length < 2) return;
    setMoves((value) => value + 1);
    if (memoryMatch(deck, next[0], next[1])) {
      setFound((value) => [...value, ...next]);
      setOpen([]);
    } else {
      window.setTimeout(() => setOpen([]), 900);
    }
  }
  function again() { reported.current = false; setOpen([]); setFound([]); setMoves(0); setRound((value) => value + 1); }

  return (
    <section className="early-memory" aria-label="Memory game">
      <h4>Memory game</h4>
      <p className="early-hint">Flip two tiles. Find the tile that goes with each one. Moves: {moves}</p>
      <div className="early-memory-grid">
        {deck.map((tile, index) => {
          const shown = open.includes(index) || found.includes(index);
          return (
            <button key={`${round}-${index}`} type="button" className={`early-memory-tile ${shown ? "shown" : ""} ${found.includes(index) ? "found" : ""}`} aria-label={shown ? tile.text : "Hidden tile"} aria-pressed={shown} onClick={() => flip(index)}>
              {shown ? tile.text : "?"}
            </button>
          );
        })}
      </div>
      {won ? <p role="status" className="early-memory-win">You found every pair in {moves} moves. Well done!</p> : null}
      <div className="early-actions"><button type="button" className="btn-ghost" onClick={again}>{won ? "Play again" : "Start over"}</button></div>
    </section>
  );
}
