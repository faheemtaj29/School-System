"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";

type Answer = {
  text: string;
  links?: { label: string; href: string }[];
  table?: { head: string[]; rows: string[][] };
  chips?: string[];
};
type Msg = { from: "me" | "bot"; answer?: Answer; text?: string };

/**
 * The in-app assistant: a floating button that opens a chat. It answers from this school's own
 * data as an accountant, teacher's assistant or office assistant, and can scan for mistakes.
 */
export function AssistantPanel({ role }: { role: string }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs, open]);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setMsgs((m) => [...m, { from: "me", text: q }]);
    setText("");
    setBusy(true);
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: q }) });
      const data = await res.json();
      setMsgs((m) => [...m, { from: "bot", answer: res.ok ? data : { text: data.error || "Something went wrong." } }]);
    } catch {
      setMsgs((m) => [...m, { from: "bot", answer: { text: "I could not reach the server. Please try again." } }]);
    } finally {
      setBusy(false);
    }
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !msgs.length) void ask("help");
  }

  const who = role === "teacher" ? "Teacher assistant" : role === "staff" ? "Office & accounts assistant" : "Accountant assistant";

  return (
    <>
      <button type="button" className="assistant-fab no-print" onClick={toggle} aria-label="Open the assistant" aria-expanded={open}>
        {open ? "✕" : "✦"}
        <span>{open ? "Close" : "Ask"}</span>
      </button>
      {open ? (
        <section className="assistant-panel no-print" role="dialog" aria-label={who}>
          <header>
            <b>{who}</b>
            <small>Works only from this school&apos;s data</small>
          </header>
          <div className="assistant-body">
            {msgs.map((m, i) =>
              m.from === "me" ? (
                <div key={i} className="am me">{m.text}</div>
              ) : (
                <div key={i} className="am bot">
                  {m.answer?.text ? <p>{m.answer.text}</p> : null}
                  {m.answer?.table ? (
                    <div className="am-table">
                      <table>
                        <thead><tr>{m.answer.table.head.map((h, j) => <th key={j}>{h}</th>)}</tr></thead>
                        <tbody>{m.answer.table.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
                      </table>
                    </div>
                  ) : null}
                  {m.answer?.links?.length ? (
                    <div className="am-links">{m.answer.links.map((l) => <Link key={l.href + l.label} href={l.href} onClick={() => setOpen(false)}>{l.label} →</Link>)}</div>
                  ) : null}
                  {m.answer?.chips?.length && i === msgs.length - 1 ? (
                    <div className="am-chips">{m.answer.chips.map((c) => <button key={c} type="button" onClick={() => ask(c)}>{c}</button>)}</div>
                  ) : null}
                </div>
              )
            )}
            {busy ? <div className="am bot"><p>Looking…</p></div> : null}
            <div ref={end} />
          </div>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void ask(text);
            }}
          >
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask… e.g. aaj ki collection, check for errors" maxLength={300} />
            <button type="submit" disabled={busy || !text.trim()}>Send</button>
          </form>
        </section>
      ) : null}
    </>
  );
}
