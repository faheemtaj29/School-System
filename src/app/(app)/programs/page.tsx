"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Hero, Panel, inputClass } from "@/components/ui";

type Program = { _id: string; code: string; name: string; department: string; level: string; durationYears: number; semesters: number; requiredCredits: number; status: string };
const blank = { code: "", name: "", department: "", level: "undergraduate", durationYears: 4, semesters: 8, requiredCredits: 120, status: "active" };

export default function ProgramsPage() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/programs", { signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load programs");
      setPrograms(data.programs);
    }).catch(error => { if (!controller.signal.aborted) setMessage(error.message); });
    return () => controller.abort();
  }, []);
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/programs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, id: editing }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save program");
      setPrograms(current => [...current.filter(program => program._id !== data.program._id), data.program].sort((first, second) => first.name.localeCompare(second.name)));
      setForm(blank);
      setEditing(undefined);
      setMessage("Program saved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Save failed"); }
    finally { setBusy(false); }
  }
  return <>
    <Hero title="Academic Programs" subtitle="School, college, degree and diploma program catalogue" />
    <p>This catalogue defines programs. Student enrollment, semester courses and graduation checks are not yet linked.</p>
    {message ? <p role="status">{message}</p> : null}
    <Panel title={editing ? "Edit program" : "Add program"}>
      <form onSubmit={save}>
        <fieldset disabled={busy} className="form-grid">
          {(["code", "name", "department"] as const).map(field => <label key={field}>{field === "code" ? "Program code" : field === "name" ? "Program name" : "Department"}<input required className={inputClass} value={form[field]} onChange={event => setForm({ ...form, [field]: event.target.value })} /></label>)}
          <label>Level<select className={inputClass} value={form.level} onChange={event => setForm({ ...form, level: event.target.value })}>{["school", "college", "undergraduate", "postgraduate", "diploma"].map(level => <option key={level}>{level}</option>)}</select></label>
          {(["durationYears", "semesters", "requiredCredits"] as const).map(field => <label key={field}>{field === "durationYears" ? "Duration (years)" : field === "semesters" ? "Terms / semesters" : "Required credits (0 if not applicable)"}<input type="number" required min={field === "requiredCredits" ? 0 : 1} max={field === "durationYears" ? 12 : field === "semesters" ? 24 : 1000} step="1" className={inputClass} value={form[field]} onChange={event => setForm({ ...form, [field]: Number(event.target.value) })} /></label>)}
          <label>Status<select className={inputClass} value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}><option value="active">Active</option><option value="archived">Archived</option></select></label>
          <button className="btn-primary" type="submit">{busy ? "Saving…" : "Save program"}</button>
          <button type="button" className="link-btn" onClick={() => { setForm(blank); setEditing(undefined); }}>Clear / cancel</button>
        </fieldset>
      </form>
    </Panel>
    <Panel title="Program catalogue" meta={`${programs.length} PROGRAMS`}>
      <div className="table-scroll"><table className="reg"><thead><tr>{["Code", "Name", "Department", "Level", "Years", "Terms", "Credits", "Status", "Actions"].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{programs.map(program => <tr key={program._id}><td>{program.code}</td><td>{program.name}</td><td>{program.department}</td><td>{program.level}</td><td>{program.durationYears}</td><td>{program.semesters}</td><td>{program.requiredCredits}</td><td>{program.status}</td><td><button type="button" className="link-btn" disabled={busy} onClick={() => { setEditing(program._id); setForm(program); }}>Edit / archive</button></td></tr>)}</tbody></table></div>
    </Panel>
  </>;
}
