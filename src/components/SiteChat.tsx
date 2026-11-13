"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

type Msg = { from: "visitor" | "agent" | "bot"; text: string; agentName?: string; at: string };
type State = { status: string; messages: Msg[]; chips?: string[]; link?: { label: string; href: string } | null };

const KEY = "school_site_chat";

/**
 * Website chat: a green WhatsApp button and a chat button. The chat answers common questions
 * (admissions, fees, courses, contact) and, on request, hands over to a live person who replies
 * from the school's staff inbox.
 */
export function SiteChat({ whatsapp, brandName }: { whatsapp: string; brandName: string }) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ status: "bot", messages: [] });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setToken(saved);
    } catch {}
  }, []);

  const poll = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`/api/public/chat?token=${encodeURIComponent(token)}`);
      if (res.status === 404) {
        setToken("");
        setState({ status: "bot", messages: [] });
        try {
          localStorage.removeItem(KEY);
        } catch {}
        return;
      }
      const data = await res.json();
      if (res.ok) setState((s) => ({ ...s, status: data.status, messages: data.messages }));
    } catch {}
  }, [token]);

  useEffect(() => {
    if (!open || !token) return;
    void poll();
    const id = window.setInterval(poll, 4000);
    return () => window.clearInterval(id);
  }, [open, token, poll]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [state.messages, open]);

  async function send(message: string) {
    const q = message.trim();
    if (!q || busy) return;
    setBusy(true);
    setErr("");
    setText("");
    setState((s) => ({ ...s, messages: [...s.messages, { from: "visitor", text: q, at: new Date().toISOString() }], chips: [] }));
    try {
      const body = token ? { action: "send", token, text: q } : { action: "start", name, phone, text: q };
      const res = await fetch("/api/public/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send");
      if (data.token) {
        setToken(data.token);
        try {
          localStorage.setItem(KEY, data.token);
        } catch {}
      }
      setState({ status: data.status, messages: data.messages, chips: data.chips, link: data.link });
    } catch (cause) {
      setErr(cause instanceof Error ? cause.message : "Could not send");
    } finally {
      setBusy(false);
    }
  }

  const live = state.status === "waiting" || state.status === "open";
  const wa = whatsapp;

  return (
    <>
      {wa ? (
        <a className="site-wa-fab" href={wa} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp">
          <span>WhatsApp</span>
        </a>
      ) : null}
      <button type="button" className="site-chat-fab" onClick={() => setOpen((o) => !o)} aria-label="Open chat" aria-expanded={open}>
        {open ? "✕" : "💬 Chat"}
      </button>
      {open ? (
        <section className="site-chat" role="dialog" aria-label={`Chat with ${brandName}`}>
          <header>
            <b>{brandName}</b>
            <small>{live ? "You are chatting with our team" : "Ask us anything — we reply here"}</small>
          </header>
          <div className="site-chat-body">
            {!state.messages.length ? (
              <div className="sc bot">Assalam o Alaikum! Ask about admissions, fees, courses or contact details, or choose a topic below.</div>
            ) : null}
            {state.messages.map((m, i) => (
              <div key={i} className={`sc ${m.from === "visitor" ? "me" : m.from}`}>
                {m.from === "agent" && m.agentName ? <small>{m.agentName}</small> : null}
                <span>{m.text}</span>
              </div>
            ))}
            {state.link && state.link.href !== "#agent" ? <Link className="sc-link" href={state.link.href}>{state.link.label} →</Link> : null}
            {live && state.status === "waiting" ? <div className="sc note">Our team has been told. Please keep this window open for the reply.</div> : null}
            <div className="sc-chips">
              {(state.messages.length ? state.chips || [] : ["Admissions", "Fees", "Courses", "Contact", "Talk to a person"]).map((c) => (
                <button key={c} type="button" onClick={() => send(c)}>{c}</button>
              ))}
              {!live && state.messages.length ? <button type="button" className="agent" onClick={() => send("Talk to a person")}>Talk to a person</button> : null}
              {wa ? <a className="wa" href={wa} target="_blank" rel="noreferrer">Continue on WhatsApp</a> : null}
            </div>
            <div ref={end} />
          </div>
          {err ? <div className="sc-err">{err}</div> : null}
          {!token ? (
            <div className="sc-who">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name (optional)" maxLength={80} />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)" maxLength={30} inputMode="tel" />
            </div>
          ) : null}
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void send(text);
            }}
          >
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your message…" maxLength={500} />
            <button type="submit" disabled={busy || !text.trim()}>Send</button>
          </form>
        </section>
      ) : null}
    </>
  );
}
