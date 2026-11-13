"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState, Panel, inputClass } from "@/components/ui";

type Subject = { _id: string; name: string; code: string; credits: number };
type Registration = {
  _id: string;
  academicYear: string;
  semester: number;
  totalCredits: number;
  subjectIds: { _id: string; name: string; code: string; credits: number }[];
  feeId?: { _id: string; amount: number; paidAmount: number; status: string } | null;
};
type Data = {
  registrations: Registration[];
  limits: { maxCredits: number; creditHourFee: number; academicYear: string; currency: string };
};

/** Semester course registration: credit limit check, and the tuition voucher follows the credits. */
export function SemesterRegistration({ studentId, canEdit }: { studentId: string; canEdit: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [year, setYear] = useState("");
  const [semester, setSemester] = useState(1);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [d, s] = await Promise.all([
      fetch(`/api/students/${studentId}/semester`).then((r) => r.json()),
      fetch("/api/subjects").then((r) => r.json()),
    ]);
    setData(d.error ? null : d);
    setSubjects(s.subjects || []);
  }, [studentId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const selYear = year || data?.limits.academicYear || "";
  const credits = useMemo(
    () => subjects.filter((s) => picked.has(s._id)).reduce((sum, s) => sum + (s.credits || 0), 0),
    [subjects, picked]
  );
  const max = data?.limits.maxCredits ?? 21;
  const fee = data?.limits.creditHourFee ?? 0;
  const over = credits > max;

  function toggle(id: string) {
    setPicked((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function edit(r: Registration) {
    setYear(r.academicYear);
    setSemester(r.semester);
    setPicked(new Set(r.subjectIds.map((s) => s._id)));
    setMsg("");
    setErr("");
  }

  async function register() {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch(`/api/students/${studentId}/semester`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ academicYear: selYear, semester, subjectIds: [...picked] }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Could not register");
      setMsg(`Registered for semester ${semester}: ${d.credits} credit hours${d.feeRaised ? " — tuition voucher is in Fees" : ""}.`);
      setPicked(new Set());
      await load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function drop(r: Registration) {
    if (!confirm(`Drop semester ${r.semester} (${r.academicYear})? Its unpaid tuition voucher is removed too.`)) return;
    const res = await fetch(`/api/students/${studentId}/semester?year=${encodeURIComponent(r.academicYear)}&semester=${r.semester}`, { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) setErr(d.error || "Could not drop");
    else await load();
  }

  return (
    <Panel title="Semester registration" meta={`MAX ${max} CREDIT HOURS`}>
      {err ? <div className="alert err">{err}</div> : null}
      {msg ? <div className="alert ok">{msg}</div> : null}

      {!data?.registrations.length ? (
        <EmptyState message="No semester registered yet." />
      ) : (
        <div className="table-scroll" style={{ marginBottom: 16 }}>
          <table className="reg report-table">
            <thead>
              <tr><th>Year</th><th>Semester</th><th>Courses</th><th className="right">Credits</th><th className="right">Tuition</th>{canEdit ? <th /> : null}</tr>
            </thead>
            <tbody>
              {data.registrations.map((r) => (
                <tr key={r._id}>
                  <td>{r.academicYear}</td>
                  <td>{r.semester}</td>
                  <td>{r.subjectIds.map((s) => s.code || s.name).join(", ")}</td>
                  <td className="num">{r.totalCredits}</td>
                  <td className="right">
                    {r.feeId ? `${data.limits.currency} ${r.feeId.amount} · ${r.feeId.status}` : "—"}
                  </td>
                  {canEdit ? (
                    <td className="right">
                      <button type="button" className="link-btn" onClick={() => edit(r)}>Change</button>{" "}
                      <button type="button" className="link-btn" onClick={() => drop(r)}>Drop</button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canEdit ? (
        <>
          <div className="form-section-label">Register / change a semester</div>
          <div className="form-grid">
            <div className="field">
              <label>Academic year</label>
              <input className={inputClass} value={selYear} onChange={(e) => setYear(e.target.value)} />
            </div>
            <div className="field">
              <label>Semester no.</label>
              <input type="number" min={1} max={24} className={inputClass} value={semester} onChange={(e) => setSemester(Number(e.target.value))} />
            </div>
          </div>
          <div className="sem-courses" style={{ display: "grid", gap: 6, margin: "12px 0", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
            {subjects.map((s) => (
              <label key={s._id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 10, background: picked.has(s._id) ? "var(--sec-soft, #e3f2ec)" : "#fff", cursor: "pointer" }}>
                <input type="checkbox" checked={picked.has(s._id)} onChange={() => toggle(s._id)} />
                <span style={{ flex: 1 }}><b>{s.code}</b> {s.name}</span>
                <small>{s.credits} cr</small>
              </label>
            ))}
          </div>
          <p style={{ color: over ? "var(--red)" : "var(--text-2)", fontWeight: 600, marginBottom: 10 }}>
            {credits} / {max} credit hours{fee > 0 ? ` · tuition ${data?.limits.currency} ${credits * fee}` : ""}
            {over ? " — over the limit" : ""}
          </p>
          <button type="button" className="btn-primary" disabled={busy || !picked.size || over || !selYear} onClick={register}>
            {busy ? "Saving…" : "Save registration"}
          </button>
        </>
      ) : null}
    </Panel>
  );
}
