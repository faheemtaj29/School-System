"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { EmptyState, Hero, Panel, StatusBadge, inputClass } from "@/components/ui";

type Row = { _id: string; name: string; phone: string; status: string; unread: number; assignedName: string; lastAt: string; preview: string };
type Thread = { _id: string; name: string; phone: string; status: string; assignedName: string; messages: { from: "visitor" | "agent" | "bot"; text: string; agentName?: string; at: string }[] };

const time = (v: string) => new Date(v).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Staff inbox for website chats: visitors who asked for a person appear here; replies show up in their chat window. */
export default function LiveChatPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState("open");
  const [current, setCurrent] = useState<Thread | null>(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const loadList = useCallback(async () => {
    const q = filter === "open" ? "" : `?status=${filter}`;
    const d = await fetch(`/api/chat${q}`).then((r) => r.json()).catch(() => null);
    if (d?.threads) setRows(d.threads);
    else if (d?.error) setErr(d.error);
  }, [filter]);

  const loadThread = useCallback(async (id: string) => {
    const d = await fetch(`/api/chat?id=${id}`).then((r) => r.json()).catch(() => null);
    if (d?.thread) setCurrent(d.thread);
  }, []);

  useEffect(() => {
    void loadList();
    const id = window.setInterval(() => {
      void loadList();
      if (current) void loadThread(current._id);
    }, 4000);
    return () => window.clearInterval(id);
  }, [loadList, loadThread, current]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [current?.messages.length]);

  async function reply(e: FormEvent) {
    e.preventDefault();
    if (!current || !text.trim() || sending) return;
    setErr("");
    setSending(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: current._id, text }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not send reply.");
      setText("");
      setCurrent(d.thread);
      void loadList();
    } catch (cause) {
      setErr(cause instanceof Error ? cause.message : "Could not send reply. Please try again.");
    } finally {
      setSending(false);
    }
  }

  async function setStatus(status: "closed" | "bot") {
    if (!current || changingStatus) return;
    setErr("");
    setChangingStatus(true);
    try {
      const res = await fetch(`/api/chat/${current._id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not update conversation.");
      if (status === "closed") setCurrent(null);
      else setCurrent({ ...current, status: "bot" });
      void loadList();
    } catch (cause) {
      setErr(cause instanceof Error ? cause.message : "Could not update conversation.");
    } finally {
      setChangingStatus(false);
    }
  }

  const waiting = rows.filter((r) => r.status === "waiting").length;

  return (
    <>
      <Hero kicker="Website" title="Live Chat" subtitle={`Visitors who ask for a person appear here. ${waiting ? `${waiting} waiting for a reply.` : "Nobody is waiting."}`} />
      {err ? <div className="alert err">{err}</div> : null}
      <div className="chat-inbox">
        <Panel title="Conversations" meta={`${rows.length}`}>
          <select className={inputClass} value={filter} onChange={(e) => setFilter(e.target.value)} style={{ marginBottom: 8 }}>
            <option value="open">Active</option>
            <option value="waiting">Waiting for a person</option>
            <option value="bot">Answered by the bot</option>
            <option value="closed">Closed</option>
          </select>
          {!rows.length ? <EmptyState message="No conversations." /> : (
            <ul className="chat-list">
              {rows.map((r) => (
                <li key={r._id}>
                  <button type="button" className={current?._id === r._id ? "active" : ""} onClick={() => loadThread(r._id)}>
                    <b>{r.name}{r.unread ? <span className="chat-unread">{r.unread}</span> : null}</b>
                    <small>{r.preview}</small>
                    <small>{time(r.lastAt)} · {r.status}{r.phone ? ` · ${r.phone}` : ""}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={current ? current.name : "Conversation"} meta={current ? current.status.toUpperCase() : ""}>
          {!current ? <EmptyState message="Choose a conversation on the left." /> : (
            <div className="chat-thread">
              <div className="chat-msgs">
                {current.messages.map((m, i) => (
                  <div key={i} className={`cm ${m.from}`}>
                    <small>{m.from === "visitor" ? current.name : m.from === "bot" ? "Bot" : m.agentName || "Staff"} · {time(m.at)}</small>
                    <span>{m.text}</span>
                  </div>
                ))}
                <div ref={end} />
              </div>
              <form onSubmit={reply} className="chat-reply">
                <input className={inputClass} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a reply…" maxLength={1000} />
                <button type="submit" className="btn-dark" disabled={!text.trim() || sending}>{sending ? "Sending…" : "Send"}</button>
              </form>
              <div className="chat-actions">
                {current.phone ? <a className="link-btn" href={`https://wa.me/${current.phone.replace(/\D/g, "").replace(/^0/, "92")}`} target="_blank" rel="noreferrer">Message on WhatsApp</a> : null}
                <button type="button" className="link-btn" disabled={changingStatus} onClick={() => setStatus("bot")}>Hand back to the bot</button>
                <button type="button" className="link-btn danger" disabled={changingStatus} onClick={() => setStatus("closed")}>{changingStatus ? "Updating…" : "Close chat"}</button>
                <StatusBadge status={current.status === "closed" ? "inactive" : "active"} />
              </div>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
