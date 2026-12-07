"use client";

import { useRef, useState } from "react";
import { KEYBOARD_ROWS, scriptOf, typingScore, type TypingItem } from "@/lib/lessonQuiz";

export type TypingResult = { accuracy: number; wpm: number };

/** Typing practice with an on-screen English or Urdu keyboard. The keyboard follows the script of the word shown. */
export function LessonTyping({ items, onDone }: { items: TypingItem[]; onDone?: (result: TypingResult) => void }) {
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [scores, setScores] = useState<TypingResult[]>([]);
  const startedAt = useRef<number | null>(null);
  const item = items[index];
  if (!item) return null;
  const script = scriptOf(item.target);
  const checked = scores.length > index ? scores[index] : null;
  const finished = scores.length === items.length;

  function change(next: string) {
    if (checked) return;
    if (startedAt.current === null && next) startedAt.current = Date.now();
    setTyped(next.slice(0, 200));
  }

  function check() {
    if (checked || !typed) return;
    const seconds = startedAt.current ? (Date.now() - startedAt.current) / 1000 : 1;
    const result = typingScore(item.target, typed, seconds);
    const all = [...scores, result];
    setScores(all);
    if (all.length === items.length && onDone) {
      onDone({
        accuracy: Math.round(all.reduce((sum, row) => sum + row.accuracy, 0) / all.length),
        wpm: Math.round(all.reduce((sum, row) => sum + row.wpm, 0) / all.length),
      });
    }
  }

  function next() {
    setIndex((value) => value + 1);
    setTyped("");
    startedAt.current = null;
  }

  function restart() {
    setIndex(0);
    setTyped("");
    setScores([]);
    startedAt.current = null;
  }

  return (
    <section className="lesson-typing" aria-label="Typing practice">
      <h4>Type this {script === "urdu" ? "(اردو)" : "(English)"}</h4>
      <p className="early-hint">{index + 1} / {items.length}{item.hint ? ` · ${item.hint}` : ""}</p>
      <p className="lesson-typing-target" dir={script === "urdu" ? "rtl" : "ltr"} lang={script === "urdu" ? "ur" : "en"}>{item.target}</p>
      <label className="lesson-typing-field">
        <span className="sr-only">Type the text shown</span>
        <input
          value={typed}
          onChange={(event) => change(event.target.value)}
          dir={script === "urdu" ? "rtl" : "ltr"}
          lang={script === "urdu" ? "ur" : "en"}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          readOnly={Boolean(checked)}
        />
      </label>
      {!checked ? (
        <div className="lesson-keyboard" dir="ltr" aria-label={script === "urdu" ? "Urdu keyboard" : "English keyboard"}>
          {KEYBOARD_ROWS[script].map((row, rowIndex) => (
            <div className="lesson-keyboard-row" key={rowIndex}>
              {row.map((key) => (
                <button key={key} type="button" lang={script === "urdu" ? "ur" : "en"} onClick={() => change(typed + key)}>{key}</button>
              ))}
            </div>
          ))}
          <div className="lesson-keyboard-row">
            <button type="button" className="wide" onClick={() => change(typed + " ")}>Space</button>
            <button type="button" className="wide" onClick={() => change(Array.from(typed).slice(0, -1).join(""))} aria-label="Delete last letter">Delete</button>
          </div>
        </div>
      ) : null}
      {checked ? (
        <p role="status">
          <strong>{checked.accuracy}% accurate · {checked.wpm} words per minute.</strong>{" "}
          {checked.accuracy === 100 ? "Perfect!" : "Try again next time."}
        </p>
      ) : null}
      <div className="early-actions">
        {!checked ? <button type="button" className="btn-ghost" disabled={!typed} onClick={check}>Check</button> : null}
        {checked && !finished ? <button type="button" className="btn-ghost" onClick={next}>Next</button> : null}
        {finished ? <button type="button" className="btn-ghost" onClick={restart}>Practise again</button> : null}
      </div>
    </section>
  );
}
