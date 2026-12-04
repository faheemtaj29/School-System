"use client";

import { useEffect, useState } from "react";
import { EmptyState, Hero, Panel } from "@/components/ui";

type Data = {
  status: { ai: boolean; configured: boolean; status: string; model?: string; reason?: string; api?: string; queue?: { active: number; waiting: number; concurrency: number } };
  range: string;
  summary: { total: number; answeredByAi: number; rules: number; failed: number; negative: number; modelFailures: number; avgMs: number };
  unanswered: { question: string; role: string; at: string }[];
  negative: { question: string; role: string; at: string; skill?: string }[];
  modelFailures: { question: string; role: string; at: string; status: string; error: string }[];
  requests: { skill: string; count: number }[];
  documents: { id: string; title: string; pages: number; words: number; chunks: number; audience: string; curriculum: boolean; published: boolean; at: string }[];
  curriculum: { year: string; total: number; ready: number; rows: { className: string; subject: string; syllabus: boolean; sourceCount: number; publishedSources: number }[] };
  actions: { id: string; kind: string; label: string; role: string; status: string; expiresAt: string; confirmedAt?: string; completedAt?: string; result?: string; error?: string; at: string }[];
};

export default function AiControlPage() {
  const [data, setData] = useState<Data>();
  const [error, setError] = useState("");
  const [testing, setTesting] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [testResult, setTestResult] = useState<{ healthy: boolean; latencyMs?: number; coldLatencyMs?: number; warmLatencyMs?: number; message: string }>();
  const load = async () => {
    setRefreshing(true);
    try {
      const response = await fetch("/api/assistant/analytics");
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load AI analytics");
      setData(body);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load AI analytics");
    } finally {
      setRefreshing(false);
    }
  };
  useEffect(() => { void load(); }, []);
  const installModel = async () => {
    setInstalling(true); setError("");
    try {
      const response = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pullModel: true }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not install the configured model");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not install the configured model");
    } finally { setInstalling(false); }
  };
  const format = (at: string) => new Date(at).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
  const testModel = async () => {
    setTesting(true); setTestResult(undefined); setError("");
    try {
      const response = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ testModel: true }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not test the local model");
      setTestResult({ healthy: Boolean(body.healthy), latencyMs: body.latencyMs, coldLatencyMs: body.coldLatencyMs, warmLatencyMs: body.warmLatencyMs, message: String(body.message || "Test completed") });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not test the local model"); }
    finally { setTesting(false); }
  };
  return <>
    <Hero title="AI Control Center" subtitle="Model readiness, school assistant quality and questions that still need teaching." />
    {error ? <p role="alert" className="alert err">{error}</p> : null}
    {!data ? <p>Loading AI analytics.</p> : <>
      <Panel title="Model status" meta={data.status.ai ? "READY" : data.status.status.toUpperCase()} exportable={false}>
        <button type="button" className="btn secondary" disabled={refreshing} onClick={() => void load()}>{refreshing ? "Refreshing…" : "Refresh AI status and reports"}</button>
        <p>{data.status.ai ? `Local model ${data.status.model || ""} is available${data.status.api ? ` through ${data.status.api} API` : ""}.${data.status.queue ? ` AI queue: ${data.status.queue.active} running, ${data.status.queue.waiting} waiting (limit ${data.status.queue.concurrency}).` : ""}` : data.status.status === "not_configured" ? "No local model is configured. The assistant is using rules and approved school sources." : `${data.status.reason || "The configured model is not currently available."} The assistant remains in safe school-data mode.`}</p>
        {!data.status.configured ? <p className="muted">Local AI is off. Set <code>AI_ASSISTANT_MODEL</code> and <code>AI_ASSISTANT_LOCAL_PORT</code> (or <code>AI_ASSISTANT_BASE_URL</code>) in the server environment and restart it. Until then the assistant answers only from this school&apos;s rules and approved sources.</p> : null}
        {data.status.status === "model_missing" ? <><p className="muted">The configured model {data.status.model || ""} is not installed on the local AI server. Install it first, then run the live test.</p><button type="button" className="btn secondary" disabled={installing} onClick={() => void installModel()}>{installing ? "Installing model…" : "Install configured model"}</button></> : null}
        <button type="button" className="btn secondary" disabled={testing || !data.status.configured} onClick={() => void testModel()}>{testing ? "Testing local AI…" : "Run live AI test"}</button>
        {testResult ? <p className={testResult.healthy ? "alert ok" : "alert err"}>{testResult.healthy ? "Live model test passed" : "Live model test failed"}{testResult.warmLatencyMs ? ` — cold ${testResult.coldLatencyMs} ms, warm ${testResult.warmLatencyMs} ms` : testResult.latencyMs ? ` in ${testResult.latencyMs} ms` : ""}: {testResult.message}</p> : null}
      </Panel>
      <div className="kpi-grid">
        {[['Questions', data.summary.total], ['AI answers', data.summary.answeredByAi], ['Rule answers', data.summary.rules], ['Model issues', data.summary.modelFailures], ['Unanswered', data.summary.failed], ['Not helpful', data.summary.negative], ['Average response', `${data.summary.avgMs} ms`]].map(([label, value]) => <div className="kpi" key={String(label)}><small>{label}</small><strong>{value}</strong><span>{data.range}</span></div>)}
      </div>
      <Panel title="Most requested school functions" exportable={false}>
        {data.requests.length ? <table className="reg"><thead><tr><th>Function</th><th>Requests</th></tr></thead><tbody>{data.requests.map((item) => <tr key={item.skill}><td>{item.skill}</td><td>{item.count}</td></tr>)}</tbody></table> : <EmptyState message="No assistant activity recorded yet." />}
      </Panel>
      <Panel title="Local model failures" meta={`${data.summary.modelFailures} IN LAST 7 DAYS · LATEST ${Math.min(data.modelFailures.length, 20)}`} exportable={false}>
        {data.modelFailures.length ? <table className="reg"><thead><tr><th>Question</th><th>Issue</th><th>Role</th><th>When</th></tr></thead><tbody>{data.modelFailures.map((item, index) => <tr key={index}><td>{item.question}</td><td><strong>{item.status}</strong><br /><small>{item.error}</small></td><td>{item.role}</td><td>{format(item.at)}</td></tr>)}</tbody></table> : <EmptyState message="No empty replies or local-model failures in the last 7 days." />}
      </Panel>
      <Panel title="AI knowledge sources" meta={`${data.documents.length} DOCUMENTS`} exportable={false}>
        {data.documents.length ? <table className="reg"><thead><tr><th>Source</th><th>Text / passages</th><th>Access</th><th>Curriculum status</th><th>Uploaded</th></tr></thead><tbody>{data.documents.map((item) => <tr key={item.id}><td>{item.title}</td><td>{item.words.toLocaleString()} words · {item.chunks} passages</td><td>{item.audience}</td><td>{item.curriculum ? item.published ? "Published to students" : "Teacher review required" : "Staff source"}</td><td>{format(item.at)}</td></tr>)}</tbody></table> : <EmptyState message="No school knowledge documents have been uploaded yet." />}
        <p className="muted">A scanned image-only PDF is not a usable AI source until it is converted with OCR. Review curriculum sources before publishing them to students.</p>
      </Panel>
      <Panel title="Class-wise curriculum readiness" meta={`${data.curriculum.ready} / ${data.curriculum.total} READY · ${data.curriculum.year}`} exportable={false}>
        {data.curriculum.rows.length ? <table className="reg"><thead><tr><th>Class</th><th>Subject</th><th>Published syllabus</th><th>Approved AI sources</th><th>Readiness</th></tr></thead><tbody>{data.curriculum.rows.map((item) => {
          const ready = item.syllabus && item.publishedSources > 0;
          return <tr key={`${item.className}:${item.subject}`}><td>{item.className}</td><td>{item.subject}</td><td>{item.syllabus ? "Published" : "Missing"}</td><td>{item.publishedSources} published / {item.sourceCount} uploaded</td><td>{ready ? "Ready for source-grounded AI" : item.syllabus ? "Upload approved notes or textbook" : "Publish syllabus first"}</td></tr>;
        })}</tbody></table> : <EmptyState message="No class–subject assignments found yet." />}
        <p className="muted">Students should receive source-grounded answers only where the class syllabus and approved learning material have both been published.</p>
      </Panel>
      <Panel title="AI action audit trail" meta={`${data.actions.filter((item) => item.status === "pending").length} PENDING`} exportable={false}>
        {data.actions.length ? <table className="reg"><thead><tr><th>Prepared action</th><th>Role</th><th>Status</th><th>When</th><th>Outcome</th></tr></thead><tbody>{data.actions.map((item) => <tr key={item.id}><td><strong>{item.label}</strong><br /><small>{item.kind}</small></td><td>{item.role}</td><td>{item.status}</td><td>{format(item.completedAt || item.confirmedAt || item.at)}</td><td>{item.error || item.result || (item.status === "pending" ? `Waiting until ${format(item.expiresAt)}` : "-")}</td></tr>)}</tbody></table> : <EmptyState message="No AI action has been prepared yet." />}
      </Panel>
      <Panel title={`Unanswered questions — latest ${Math.min(data.unanswered.length, 20)} of ${data.summary.failed}`} exportable={false}>
        {data.unanswered.length ? <table className="reg"><thead><tr><th>Question</th><th>Role</th><th>When</th></tr></thead><tbody>{data.unanswered.map((item, index) => <tr key={index}><td>{item.question}</td><td>{item.role}</td><td>{format(item.at)}</td></tr>)}</tbody></table> : <EmptyState message="No unanswered questions in the last 7 days." />}
      </Panel>
      <Panel title={`Answers marked not helpful — latest ${Math.min(data.negative.length, 20)} of ${data.summary.negative}`} exportable={false}>
        {data.negative.length ? <table className="reg"><thead><tr><th>Question</th><th>Skill</th><th>Role</th><th>When</th></tr></thead><tbody>{data.negative.map((item, index) => <tr key={index}><td>{item.question}</td><td>{item.skill || "-"}</td><td>{item.role}</td><td>{format(item.at)}</td></tr>)}</tbody></table> : <EmptyState message="No negative feedback in the last 7 days." />}
      </Panel>
    </>}
  </>;
}
