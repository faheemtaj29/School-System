"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Hero, Panel, inputClass } from "@/components/ui";

type HistoryRow = { _id: string; at: string; actor?: string; module: string; action: string; summary: string; recordId?: string; before?: Record<string, unknown>; after?: Record<string, unknown> };
const modules = ["accounting", "fees", "inventory", "ai", "students", "teachers", "staff", "classes", "subjects", "exams", "programs", "hr", "attendance"];
function display(value: unknown) { return value == null ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value); }

export default function HistoryPage() {
  const [search, setSearch] = useState("");
  const [moduleName, setModuleName] = useState("");
  const [query, setQuery] = useState({ search: "", module: "", page: 1, refresh: 0 });
  const [data, setData] = useState<{ records: HistoryRow[]; total: number }>({ records: [], total: 0 });
  const [error, setError] = useState("");
  const [loadedQuery, setLoadedQuery] = useState<typeof query>();
  const loading = loadedQuery !== query;
  useEffect(() => {
    const controller = new AbortController();
    const parameters = new URLSearchParams({ search: query.search, module: query.module, page: String(query.page) });
    fetch(`/api/history?${parameters}`, { signal: controller.signal }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load history");
      if (!controller.signal.aborted) { setData(result); setError(""); }
    }).catch(reason => { if (!controller.signal.aborted) setError(reason.message); }).finally(() => { if (!controller.signal.aborted) setLoadedQuery(query); });
    return () => controller.abort();
  }, [query]);
  function filter(event: FormEvent) { event.preventDefault(); setQuery({ search, module: moduleName, page: 1, refresh: query.refresh + 1 }); }
  return <>
    <Hero title="Activity History" subtitle="See who changed a record, when it changed, and the saved details" />
    <Panel title="Find a record">
      <form onSubmit={filter} className="period-bar">
        <label>Search<input className={inputClass} maxLength={100} value={search} onChange={event => setSearch(event.target.value)} placeholder="Person, description or record ID" /></label>
        <label>Module<select className={inputClass} value={moduleName} onChange={event => setModuleName(event.target.value)}><option value="">All recorded modules</option>{modules.map(module => <option key={module}>{module}</option>)}</select></label>
        <button type="submit" className="btn-primary" disabled={loading}>Search / refresh</button>
        <button type="button" className="link-btn" onClick={() => { setSearch(""); setModuleName(""); setQuery({ search: "", module: "", page: 1, refresh: query.refresh + 1 }); }}>Clear filters</button>
      </form>
    </Panel>
    <p>History shows events that were saved by the system. Some modules do not yet record every action; older missing history cannot be reconstructed here.</p>
    <Panel title="Saved activity" meta={`${data.total} RECORDS`}>
      <div role="status">{loading ? "Loading history…" : error || (!data.total ? "No saved activity matches these filters." : "Open Details to compare saved values.")}</div>
      {!loading && !error ? <><div className="table-scroll"><table className="reg"><thead><tr>{["Date & time", "Person", "Module", "Action", "Description", "Details"].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{data.records.map(record => <tr key={record._id}><td>{new Date(record.at).toLocaleString()}</td><td>{record.actor || "Not recorded"}</td><td>{record.module}</td><td>{record.action}</td><td>{record.summary}</td><td><details><summary>Details</summary><p>Record: {record.recordId || "Not recorded"}</p><table><thead><tr><th>Field</th><th>Before</th><th>After / saved value</th></tr></thead><tbody>{[...new Set([...Object.keys(record.before || {}), ...Object.keys(record.after || {})])].map(field => <tr key={field}><td>{field}</td><td style={{ overflowWrap: "anywhere" }}>{display(record.before?.[field])}</td><td style={{ overflowWrap: "anywhere" }}>{display(record.after?.[field])}</td></tr>)}</tbody></table></details></td></tr>)}</tbody></table></div>
      <div className="list-pagination"><button type="button" disabled={query.page === 1} onClick={() => setQuery({ ...query, page: query.page - 1 })}>Previous</button><span>Page {query.page} of {Math.max(1, Math.ceil(data.total / 25))}</span><button type="button" disabled={query.page * 25 >= data.total} onClick={() => setQuery({ ...query, page: query.page + 1 })}>Next</button></div></> : null}
    </Panel>
  </>;
}
