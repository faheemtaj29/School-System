"use client";

import { useEffect, useState } from "react";
import { Field, Panel, inputClass } from "@/components/ui";

type Run = { id: string; at: string; month: string; automatic: boolean; created: number; skipped: number; failed: number };
type State = { enabled: boolean; day: number; lastMonth: string | null; runs: Run[] };

export function PayrollAutomation({ refreshKey, onViewMonth }: { refreshKey: string; onViewMonth: (month: string) => void }) {
  const [state, setState] = useState<State>();
  const [settings, setSettings] = useState<{ enabled: boolean; day: number }>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const endpoint = "/api/hr/payslips/generate";

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load payroll history.");
        if (!controller.signal.aborted) {
          setState(data);
          setError("");
        }
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load payroll history.");
      }
    }
    void load();
    return () => controller.abort();
  }, [refreshKey]);

  const values = settings || state;
  async function save() {
    if (!settings) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save payroll automation.");
      setState(data);
      setSettings(undefined);
      setNotice("Payroll schedule saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save payroll automation.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title="Monthly Payroll Automation">
      {error ? <p className="alert err" role="alert">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {values ? (
        <div className="form-grid">
          <label>
            <input type="checkbox" checked={values.enabled} disabled={saving}
              onChange={event => setSettings({ enabled: event.target.checked, day: values.day })} /> Generate editable drafts every month
          </label>
          <Field label="Generation day">
            <select className={inputClass} value={values.day} disabled={saving}
              onChange={event => setSettings({ enabled: values.enabled, day: Number(event.target.value) })}>
              {Array.from({ length: 28 }, (_, index) => index + 1).map(day => <option key={day}>{day}</option>)}
            </select>
          </Field>
          <button className="btn-primary" type="button" onClick={() => void save()} disabled={!settings || saving}>
            {saving ? "Saving…" : "Save schedule"}
          </button>
        </div>
      ) : !error ? <p role="status">Loading payroll schedule…</p> : null}
      <h3>Monthly Payroll History</h3>
      <p>Review draft amounts before recording payment. Existing payslips are skipped.</p>
      {!state?.runs.length ? <p>No recorded runs yet.</p> : (
        <div className="table-scroll">
          <table className="reg">
            <thead><tr><th>Month</th><th>Run</th><th>Created</th><th>Already existed</th><th>Failed</th><th>Payslips</th></tr></thead>
            <tbody>{state.runs.map(run => (
              <tr key={run.id}>
                <td>{run.month}</td><td>{run.automatic ? "Automatic" : "Manual"} · {new Date(run.at).toLocaleString()}</td>
                <td>{run.created}</td><td>{run.skipped}</td><td>{run.failed}</td>
                <td><button type="button" className="link-btn" onClick={() => onViewMonth(run.month)}>View month</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
