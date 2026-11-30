"use client";

import Link from "next/link";
import { FormEvent, KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";

type Answer = {
  text: string;
  learnt?: { id: string; curriculum: boolean; published: boolean };
  links?: { label: string; href: string; external?: boolean }[];
  table?: { head: string[]; rows: string[][] };
  chips?: string[];
  action?: { id: string; label: string };
  id?: string;
  mode?: "rules" | "ai";
  skill?: string;
};
type Msg = { from: "me" | "bot"; answer?: Answer; text?: string; rated?: boolean; acted?: boolean };

type SpeechRec = { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void };

const KEY = "assistant-chat-v2";

function load(key: string): Msg[] {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Msg[]).slice(-40) : [];
  } catch {
    return [];
  }
}

function csv(table: NonNullable<Answer["table"]>) {
  const cell = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const body = [table.head, ...table.rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + body], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `assistant-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * The in-app assistant: a floating button that opens a chat. It answers from this school's own
 * data as a school AI copilot, understands Roman Urdu and
 * follow-up questions, can scan for mistakes, and offers actions that run only on "Yes".
 * Alt+A opens it.
 */
export function AssistantPanel({ role, account }: { role: string; account: string }) {
  const storageKey = KEY + ":" + role + ":" + account;
  const [curriculum, setCurriculum] = useState<{ classes: { _id: string; name: string; section?: string; subjects: { _id: string; name: string }[] }[] }>();
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [published, setPublished] = useState(false);
  const [open, setOpen] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [wide, setWide] = useState(false);
  const [mini, setMini] = useState(false);
  const [side, setSide] = useState<false | "history" | "library">(false);
  const [chats, setChats] = useState<{ _id: string; title: string; updatedAt: string }[]>([]);
  const [docs, setDocs] = useState<{ _id: string; title: string; pages: number; words: number; createdAt: string }[]>([]);
  const [convId, setConvId] = useState<string | null>(() => { try { return typeof window === "undefined" ? null : sessionStorage.getItem(KEY + ":" + role + ":" + account + ":id"); } catch { return null; } });
  const [pull, setPull] = useState<{ state: string; pct: number; note: string }>({ state: "idle", pct: 0, note: "" });
  // Nothing from the chat is drawn until it is opened, so reading storage here is hydration-safe.
  const [msgs, setMsgs] = useState<Msg[]>(() => (typeof window === "undefined" ? [] : load(storageKey)));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [canStop, setCanStop] = useState(false);
  const [ai, setAi] = useState<boolean | null>(null);
  const [aiStatus, setAiStatus] = useState("");
  const [listening, setListening] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const rec = useRef<SpeechRec | null>(null);
  const generation = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(msgs.slice(-40)));
    } catch {
      /* private mode — chat just is not kept */
    }
  }, [msgs, storageKey]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs, open, busy]);

  useEffect(() => {
    if (!open || !["admin", "teacher"].includes(role)) return;
    const controller = new AbortController();
    void fetch("/api/classes", { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("Could not load curriculum");
      return response.json();
    }).then((data) => setCurriculum({ classes: data.classes })).catch(() => undefined);
    return () => controller.abort();
  }, [open, role]);

  const post = useCallback(async (body: unknown, signal?: AbortSignal): Promise<Answer> => {
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
      const data = await res.json();
      return res.ok ? data : { text: data.error || "Something went wrong." };
    } catch (cause) {
      if (signal?.aborted || (cause instanceof DOMException && cause.name === "AbortError")) return { text: "" };
      return { text: "I could not reach the server. Please try again." };
    }
  }, []);

  const ask = useCallback(
    async (question: string) => {
      const q = question.trim();
      if (!q || busy) return;
      setMsgs((m) => [...m, { from: "me", text: q }]);
      setText("");
      setBusy(true);
      const controller = new AbortController();
      generation.current = controller;
      setCanStop(true);
      const answer = await post({ text: q }, controller.signal);
      if (!controller.signal.aborted) setMsgs((m) => [...m, { from: "bot", answer }]);
      if (generation.current === controller) {
        generation.current = null;
        setCanStop(false);
        setBusy(false);
      }
      input.current?.focus();
    },
    [busy, post]
  );

  function stopGeneration() {
    const controller = generation.current;
    if (!controller) return;
    controller.abort();
    generation.current = null;
    setCanStop(false);
    setBusy(false);
    setMsgs((m) => [...m, { from: "bot", answer: { text: "Generation stopped. You can ask a shorter or more specific question." } }]);
  }

  /** 📎 — upload a PDF / Word / text file for the assistant to learn. */
  async function learnFile(file: File) {
    if (busy || (classId && !subjectId)) return;
    setMsgs((m) => [...m, { from: "me", text: `📎 ${file.name}` }]);
    setBusy(true);
    let answer: Answer;
    try {
      const body = new FormData();
      body.append("file", file);
      if (classId || subjectId) {
        body.append("classId", classId);
        body.append("subjectId", subjectId);
        body.append("published", String(published));
      }
      const res = await fetch("/api/assistant", { method: "POST", body });
      const data = await res.json();
      answer = res.ok ? data : { text: data.error || "I could not read that file." };
    } catch {
      answer = { text: "The upload failed. Please try again." };
    }
    setMsgs((m) => [...m, { from: "bot", answer }]);
    setBusy(false);
  }

  async function publishSource(id: string) {
    setBusy(true);
    const answer = await post({ publishCurriculum: id });
    setMsgs((messages) => [...messages, { from: "bot", answer }]);
    setBusy(false);
  }

  async function confirm(i: number, action: NonNullable<Answer["action"]>) {
    setMsgs((m) => m.map((x, j) => (j === i ? { ...x, acted: true } : x)));
    setMsgs((m) => [...m, { from: "me", text: `Yes — ${action.label}` }]);
    setBusy(true);
    const answer = await post({ confirm: action.id });
    setMsgs((m) => [...m, { from: "bot", answer }]);
    setBusy(false);
  }

  async function rate(i: number, id: string, helpful: boolean) {
    setMsgs((m) => m.map((x, j) => (j === i ? { ...x, rated: true } : x)));
    await post({ feedback: { id, helpful } });
  }

  const loadSide = useCallback(async (tab: "history" | "library") => {
    try {
      const res = await fetch(tab === "history" ? "/api/assistant?chats=1" : "/api/assistant?docs=1");
      const d = await res.json();
      if (tab === "history") setChats(d.chats || []); else setDocs(d.documents || []);
    } catch { /* list stays as it was */ }
  }, []);

  function openSide(tab: "history" | "library") {
    setSide((cur) => (cur === tab ? false : tab));
    void loadSide(tab);
  }

  async function openChat(id: string) {
    try {
      const res = await fetch(`/api/assistant?chat=${id}`);
      const d = await res.json();
      if (!res.ok) return;
      setMsgs((d.messages || []) as Msg[]);
      setConvId(id);
      if (!wide) setSide(false);
    } catch { /* keep current chat */ }
  }

  async function removeChat(id: string) {
    await post({ deleteChat: id });
    setChats((c) => c.filter((x) => x._id !== id));
    if (id === convId) { setConvId(null); setMsgs([]); void post({ reset: true }); void ask("help"); }
  }

  async function removeDoc(id: string) {
    if (!window.confirm("Delete this document from what the assistant has learnt?")) return;
    await post({ removeDoc: id });
    setDocs((d) => d.filter((x) => x._id !== id));
  }

  // Save the chat to history a moment after it changes.
  useEffect(() => {
    try { if (convId) sessionStorage.setItem(storageKey + ":id", convId); else sessionStorage.removeItem(storageKey + ":id"); } catch { /* ignore */ }
  }, [convId, storageKey]);
  useEffect(() => {
    if (role === "student" || busy || !msgs.some((m) => m.from === "me")) return;
    const t = setTimeout(async () => {
      const title = msgs.find((m) => m.from === "me")?.text || "New chat";
      const r = await post({ saveChat: { id: convId || undefined, title, messages: msgs.slice(-80) } }) as unknown as { id?: string };
      if (r?.id && r.id !== convId) setConvId(r.id);
      if (side === "history") void loadSide("history");
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msgs, busy]);

  async function clear() {
    setConvId(null);
    setMsgs([]);
    if (role !== "student") await post({ reset: true });
    void ask("help");
  }

  function refreshStatus() {
    return fetch("/api/assistant")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { setAi(Boolean(d?.ai)); setAiStatus(String(d?.status || "")); if (d?.pull) setPull(d.pull); })
      .catch(() => { setAi(false); setAiStatus("offline"); });
  }

  async function downloadModel() {
    setPull({ state: "pulling", pct: 0, note: "Starting…" });
    await post({ pullModel: true }).catch(() => undefined);
    void refreshStatus();
  }

  // While the model downloads, check progress every 2 seconds.
  useEffect(() => {
    if (!open || pull.state !== "pulling") return;
    const t = setInterval(() => void refreshStatus(), 2000);
    return () => clearInterval(t);
  }, [open, pull.state]);

  // Ollama can be started after the school app. Refresh the lightweight health
  // endpoint while chat is open so an old "offline" banner cannot mislead staff.
  useEffect(() => {
    if (!open || pull.state === "pulling") return;
    const t = setInterval(() => void refreshStatus(), 20_000);
    return () => clearInterval(t);
  }, [open, pull.state]);

  function toggle() {
    const next = !open;
    setOpen(next);
    setMini(false);
    if (next) {
      void refreshStatus();
      if (!msgs.length) void ask("help");
      setTimeout(() => input.current?.focus(), 50);
    }
  }

  // Alt+A opens / closes the assistant.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.altKey && (e.key === "a" || e.key === "A")) {
        e.preventDefault();
        document.querySelector<HTMLButtonElement>(".assistant-fab")?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function voice() {
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Ctor) {
      setMsgs((m) => [...m, { from: "bot", answer: { text: "Voice input works in Chrome or Edge." } }]);
      return;
    }
    if (listening) {
      rec.current?.stop();
      return;
    }
    const r = new Ctor();
    r.lang = "en-PK";
    r.interimResults = false;
    r.onresult = (e) => {
      const said = e.results[0]?.[0]?.transcript || "";
      if (said) void ask(said);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowUp" && !text) {
      const last = [...msgs].reverse().find((m) => m.from === "me" && m.text && !m.text.startsWith("Yes — "));
      if (last?.text) {
        e.preventDefault();
        setText(last.text);
      }
    }
    if (e.key === "Escape") setOpen(false);
  }

  const isTeaching = ["admin", "teacher"].includes(role) && Boolean(curriculum);
  const who = role === "student" ? "Class Learning Copilot" : role === "teacher" ? "Teaching Copilot" : role === "staff" ? "School Operations Copilot" : "School AI Copilot";
  const provenance = (answer?: Answer) => {
    if (!answer) return null;
    if (answer.skill === "general-copilot" || answer.skill === "school-writing") return { label: "AI draft · review", title: "Generated by the local AI model; it is not a verified school record." };
    if (answer.skill === "documents") return { label: "Approved source", title: "Answer retrieved from an approved uploaded school source." };
    if (answer.mode === "ai") return { label: "AI + school tools", title: "Local AI response using verified school-tool results where needed." };
    if (answer.skill && answer.skill !== "fallback") return { label: "School data", title: "Answer generated from a verified School System module or rule." };
    return null;
  };

  return (
    <>
      {!open ? (
        <button type="button" className="assistant-fab no-print" onClick={toggle} aria-label="Open the assistant (Alt+A)" aria-expanded={false} title="Assistant (Alt+A)">
          ✦<span>Ask</span>
        </button>
      ) : null}
      {open ? (
        <section className={`assistant-panel no-print${wide ? " wide" : ""}${side ? " side-open" : ""}${mini ? " mini" : ""}`} role="dialog" aria-label={who}>
          {side ? (
            <aside className="assistant-side" aria-label={side === "history" ? "Chat history" : "Library"}>
              <div className="assistant-side-tabs">
                <button type="button" className={side === "history" ? "on" : ""} onClick={() => openSide("history")}>History</button>
                <button type="button" className={side === "library" ? "on" : ""} onClick={() => openSide("library")}>Library</button>
                <button type="button" className="assistant-side-close" onClick={() => setSide(false)} aria-label="Close the list">✕</button>
              </div>
              {side === "history" ? (
                <>
                  <button type="button" className="assistant-side-new" onClick={() => { void clear(); if (!wide) setSide(false); }}>＋ New chat</button>
                  <div className="assistant-side-list">
                    {chats.length ? chats.map((c) => (
                      <div key={c._id} className={`assistant-side-item${c._id === convId ? " on" : ""}`}>
                        <button type="button" onClick={() => openChat(c._id)} title={c.title}><span>{c.title}</span><small>{new Date(c.updatedAt).toLocaleDateString("en-PK", { day: "numeric", month: "short" })}</small></button>
                        <button type="button" className="del" onClick={() => removeChat(c._id)} aria-label="Delete this chat" title="Delete">🗑</button>
                      </div>
                    )) : <p className="assistant-side-empty">No saved chats yet. Your conversations are saved here automatically.</p>}
                  </div>
                </>
              ) : (
                <>
                  {isTeaching ? <button type="button" className="assistant-side-new" onClick={() => { setShowUpload(true); setSide(false); }}>＋ Upload a document</button> : null}
                  <div className="assistant-side-list">
                    {docs.length ? docs.map((d) => (
                      <div key={d._id} className="assistant-side-item">
                        <a href={`/api/assistant?doc=${d._id}`} target="_blank" rel="noopener noreferrer" title="Open"><span>{d.title}</span><small>{d.pages} p · {d.words.toLocaleString()} words</small></a>
                        <button type="button" className="ask" onClick={() => { setSide(false); setText(`According to "${d.title}", `); input.current?.focus(); }} aria-label="Ask about this document" title="Ask about this document">💬</button>
                        {role === "admin" ? <button type="button" className="del" onClick={() => removeDoc(d._id)} aria-label="Delete document" title="Delete">🗑</button> : null}
                      </div>
                    )) : <p className="assistant-side-empty">No documents learnt yet. Upload a PDF or Word file and I will answer from it.</p>}
                  </div>
                </>
              )}
            </aside>
          ) : null}
          <header onDoubleClick={() => setMini((v) => !v)}>
            <div className="assistant-head">
              <b>{who}</b>
              <span className="assistant-head-btns">
                {role !== "student" ? <button type="button" className={`assistant-x${side === "history" ? " on" : ""}`} onClick={() => openSide("history")} aria-label="Chat history" title="Chat history">☰</button> : null}
                {role !== "student" ? <button type="button" className={`assistant-x${side === "library" ? " on" : ""}`} onClick={() => openSide("library")} aria-label="Library of learnt documents" title="Library (documents I have learnt)">📚</button> : null}
                <button type="button" className="assistant-x keep" onClick={() => setMini((v) => !v)} aria-label={mini ? "Restore the chat" : "Minimise the chat"} title={mini ? "Restore" : "Minimise"}>{mini ? "▢" : "—"}</button>
                <button type="button" className="assistant-x" onClick={() => setWide((v) => !v)} aria-label={wide ? "Smaller" : "Bigger"} title={wide ? "Smaller" : "Bigger"}>{wide ? "⤡" : "⤢"}</button>
                <button type="button" className="assistant-clear" onClick={clear} title="Start a new chat">New chat</button>
                <button type="button" className="assistant-x keep" onClick={() => setOpen(false)} aria-label="Close the assistant" title="Close (Esc)">✕</button>
              </span>
            </div>
            <small className={ai ? "ok" : ""}><i className="assistant-dot" />{ai ? "AI ready · works only from this school's data" : aiStatus === "offline" ? "AI model is offline · using school rules and approved sources" : aiStatus === "model_missing" ? "Configured model is not installed · using school rules and approved sources" : "Works only from this school's data"}</small>
          </header>
          {role === "admin" && (pull.state === "pulling" || aiStatus === "model_missing") ? (
            <div className="assistant-banner">
              {pull.state === "pulling" ? (
                <>
                  <b>Downloading AI model… {pull.pct}%</b>
                  <div className="assistant-bar"><i style={{ width: `${pull.pct}%` }} /></div>
                  <small>{pull.note} — you can keep working; this takes a while.</small>
                </>
              ) : (
                <>
                  <b>AI model is not downloaded yet</b>
                  <small>{pull.state === "error" ? pull.note : "One-time download, then the chat answers in natural language."}</small>
                  <button type="button" onClick={downloadModel}>Download AI model</button>
                </>
              )}
            </div>
          ) : aiStatus === "offline" && role === "admin" ? (
            <div className="assistant-banner"><b>Ollama is not running</b><small>Start the Ollama app (llama icon in the taskbar), then reopen this chat.</small></div>
          ) : null}
          <div className="assistant-body" aria-live="polite">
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
                  {m.answer?.action && !m.acted ? (
                    <div className="am-action">
                      <button type="button" onClick={() => confirm(i, m.answer!.action!)} disabled={busy}>Yes, {m.answer.action.label.charAt(0).toLowerCase() + m.answer.action.label.slice(1)}</button>
                    </div>
                  ) : null}
                  {m.answer?.links?.length ? (
                    <div className="am-links">
                      {m.answer.links.map((l) =>
                        l.external ? (
                          <a key={l.href + l.label} href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a>
                        ) : (
                          <Link key={l.href + l.label} href={l.href} onClick={() => setOpen(false)}>{l.label} →</Link>
                        )
                      )}
                    </div>
                  ) : null}
                  {(m.answer?.id || m.answer?.table) ? (
                    <div className="am-tools">
                      {provenance(m.answer) ? <span className="am-badge" title={provenance(m.answer)!.title}>{provenance(m.answer)!.label}</span> : null}
                      {m.answer?.table ? <button type="button" onClick={() => csv(m.answer!.table!)} title="Download as Excel/CSV">⤓ CSV</button> : null}
                      {m.answer?.id && !m.rated ? (
                        <>
                          <button type="button" onClick={() => rate(i, m.answer!.id!, true)} title="Helpful" aria-label="Helpful">👍</button>
                          <button type="button" onClick={() => rate(i, m.answer!.id!, false)} title="Not helpful" aria-label="Not helpful">👎</button>
                        </>
                      ) : m.rated ? <span className="am-thanks">Thanks</span> : null}
                    </div>
                  ) : null}
                  {["admin", "teacher"].includes(role) && m.answer?.learnt?.curriculum && !m.answer.learnt.published && (
                    <button type="button" disabled={busy} onClick={() => publishSource(m.answer!.learnt!.id)}>Publish to class</button>
                  )}
                  {m.answer?.chips?.length && i === msgs.length - 1 ? (
                    <div className="am-chips">{m.answer.chips.map((c) => <button key={c} type="button" onClick={() => ask(c)} disabled={busy}>{c}</button>)}</div>
                  ) : null}
                </div>
              )
            )}
            {busy ? <div className="am bot am-typing"><span /><span /><span /></div> : null}
            <div ref={end} />
          </div>
          {showUpload && isTeaching ? (
            <div className="assistant-upload">
              <div className="assistant-upload-head"><b>Upload a document to learn</b><button type="button" onClick={() => setShowUpload(false)} aria-label="Hide upload options">✕</button></div>
              <label>Belongs to <select value={classId} onChange={(e) => { setClassId(e.target.value); setSubjectId(""); setPublished(false); }}>
                <option value="">General school document (policy, circular…)</option>
                {curriculum!.classes.map((item) => <option key={item._id} value={item._id}>{item.name} {item.section}</option>)}
              </select></label>
              {classId ? <label>Subject <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                <option value="">Select subject</option>
                {(curriculum!.classes.find((item) => item._id === classId)?.subjects ?? []).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
              </select></label> : null}
              {classId ? <label className="assistant-upload-pub"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> Show to students right after upload</label> : null}
              <label className="assistant-upload-go">Choose PDF / Word file
                <input
                type="file"
                accept=".pdf,.docx,.txt,.md,.csv,application/pdf"
                hidden
                disabled={busy || Boolean(classId && !subjectId)}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) { setShowUpload(false); void learnFile(f); }
                }}
              />
              </label>
            </div>
          ) : null}
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void ask(text);
            }}
          >
            <input ref={input} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} placeholder="Ask or give a command…" maxLength={500} aria-label="Your question" />
            {role !== "student" && (isTeaching
              ? <button type="button" className={`assistant-mic assistant-clip${showUpload ? " on" : ""}`} onClick={() => setShowUpload((v) => !v)} title="Upload a PDF, Word or text file for me to learn" aria-label="Upload a document to learn" aria-expanded={showUpload}>📎</button>
              : <label className="assistant-mic assistant-clip" title="Upload a PDF, Word or text file for me to learn" aria-label="Upload a document to learn">📎
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md,.csv,application/pdf"
                hidden
                disabled={busy || Boolean(classId && !subjectId)}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) { setShowUpload(false); void learnFile(f); }
                }}
              />
            </label>)}
            <button type="button" className={`assistant-mic${listening ? " on" : ""}`} onClick={voice} title="Speak" aria-label="Speak your question">🎤</button>
            <button type="submit" className="assistant-send" disabled={busy || !text.trim()} aria-label="Send">↑</button>
            {canStop ? <button type="button" className="assistant-stop" onClick={stopGeneration} aria-label="Stop AI generation">Stop</button> : null}
          </form>
        </section>
      ) : null}
    </>
  );
}
