"use client";

import { useState, type FormEvent } from "react";
import { Field, ModalForm, inputClass } from "@/components/ui";

export function StudentLifecycle({ studentId, status, classes, onSaved, admin }: { studentId: string; status: string; classes: { _id: string; name: string; section?: string }[]; onSaved: () => void; admin: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [date, setDate] = useState("");
  const [classId, setClassId] = useState("");
  const [requestId, setRequestId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const readmit = status === "inactive";
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/students/${studentId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "lifecycle", action: readmit ? "readmit" : "strike-off", reason, effectiveDate: date, classId: readmit && classId ? classId : undefined, requestId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save");
      setOpen(false); onSaved();
    } catch (error) { setError(error instanceof Error ? error.message : "Could not save"); }
    finally { setBusy(false); }
  }
  if (!admin || !["active", "inactive"].includes(status)) return null;
  return <>
    <button type="button" className="link-btn" onClick={() => { setReason(""); setClassId(""); setError(""); setRequestId(crypto.randomUUID()); const today = new Date(); setDate(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`); setOpen(true); }}>{readmit ? "Readmit" : "Strike off"}</button>
    <ModalForm open={open} title={readmit ? "Readmit existing student" : "Strike off student"} onClose={() => { if (!busy) setOpen(false); }} onSubmit={submit}>
      <p>This changes the existing student immediately. Admission number, fees, payments and results are retained. No new admission or fee is created.</p>
      <fieldset disabled={busy}>
        <Field label="Effective date (for history)"><input type="date" required value={date} className={inputClass} onChange={event => setDate(event.target.value)} /></Field>
        <Field label="Reason"><textarea required minLength={3} maxLength={500} value={reason} className={inputClass} onChange={event => setReason(event.target.value)} /></Field>
        {readmit ? <Field label="Readmission class"><select className={inputClass} value={classId} onChange={event => setClassId(event.target.value)}><option value="">Keep current class</option>{classes.map(placement => <option key={placement._id} value={placement._id}>{placement.name} {placement.section}</option>)}</select></Field> : null}
      </fieldset>
      <p role="status">{busy ? "Saving…" : error}</p>
    </ModalForm>
  </>;
}
