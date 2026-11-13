"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Field, ModalForm, inputClass } from "@/components/ui";
import { formatNumber, type StudentItem } from "@/lib/types";

type Overview = {
  parentName: string;
  parentPhone: string;
  students: { _id: string; name: string; admissionNo: string; classLabel: string; due: number; monthlyFee: number }[];
  totalDue: number;
  monthlyTotal: number;
};

type Result = {
  receiptNo: string;
  total: number;
  paidDues: number;
  advance: number;
  allocations: { _id: string; name: string; admissionNo: string; total: number; lines: { title: string; amount: number; advance: boolean }[] }[];
};

/**
 * One payment from a parent for all their children: pick any child, the brothers and sisters are
 * found by the parent's phone number, and the money is spread over their dues and, if more was
 * given, over the coming months — all under one receipt.
 */
export function FamilyPaymentModal({ students, currency, onClose, onDone }: { students: StudentItem[]; currency: string; onClose: () => void; onDone: () => void }) {
  const [query, setQuery] = useState("");
  const [pick, setPick] = useState("");
  const [family, setFamily] = useState<Overview | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [advance, setAdvance] = useState(true);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const matches = useMemo(() => {
    const t = query.trim().toLowerCase();
    if (t.length < 2) return [];
    return students
      .filter((s) => `${s.firstName} ${s.lastName} ${s.admissionNo}`.toLowerCase().includes(t))
      .slice(0, 8);
  }, [students, query]);

  useEffect(() => {
    if (!pick) return;
    let live = true;
    fetch(`/api/fees/family?studentId=${pick}`)
      .then((r) => r.json())
      .then((d) => {
        if (!live) return;
        if (d.error) setErr(d.error);
        else {
          setErr("");
          setFamily(d);
        }
      })
      .catch(() => live && setErr("Could not load the family"));
    return () => {
      live = false;
    };
  }, [pick]);

  const money = Number(amount) || 0;
  const surplus = family ? Math.max(0, money - family.totalDue) : 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/fees/family", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: pick, amount: money, method, date, note, advance }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save the payment");
      setResult(data);
      onDone();
    } catch (cause) {
      setErr(cause instanceof Error ? cause.message : "Could not save the payment");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalForm
      open
      onClose={onClose}
      onSubmit={result ? (e) => { e.preventDefault(); onClose(); } : submit}
      title="Family payment"
      subtitle="One payment from a parent for all their children"
      submitLabel={result ? "Close" : busy ? "Saving…" : "Receive payment"}
      wide
    >
      {err ? <div className="alert err">{err}</div> : null}

      {result ? (
        <div>
          <div className="alert ok">
            Received {currency} {formatNumber(result.total)} · receipt <b>{result.receiptNo}</b> — dues cleared {formatNumber(result.paidDues)}, advance {formatNumber(result.advance)}.
          </div>
          <table className="reg">
            <thead><tr><th>Child</th><th>Applied to</th><th className="right">Amount</th></tr></thead>
            <tbody>
              {result.allocations.map((a) => (
                <tr key={a._id}>
                  <td><b>{a.name}</b><div className="num" style={{ fontSize: 11 }}>{a.admissionNo}</div></td>
                  <td>
                    {a.lines.map((l, i) => (
                      <div key={i} style={{ fontSize: 12 }}>{l.title}{l.advance ? " (advance)" : ""} — {formatNumber(l.amount)}</div>
                    ))}
                  </td>
                  <td className="num">{formatNumber(a.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ marginTop: 10, display: "flex", gap: 12, flexWrap: "wrap" }}>
            <a className="btn-dark" href={`/print/family-ledger?student=${pick}`} target="_blank" rel="noreferrer">Print family ledger</a>
          </p>
        </div>
      ) : (
        <div className="form-grid">
          <div style={{ gridColumn: "1 / -1" }}>
            <Field label="Find any one child (name or admission no.)" required>
              <input className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type at least 2 letters…" autoFocus />
            </Field>
            {matches.length ? (
              <div className="fam-matches">
                {matches.map((s) => (
                  <button
                    key={s._id}
                    type="button"
                    className={`link-btn${pick === s._id ? " active" : ""}`}
                    onClick={() => {
                      setPick(s._id);
                      setFamily(null);
                      setQuery(`${s.firstName} ${s.lastName}`);
                    }}
                  >
                    {s.firstName} {s.lastName} · {s.admissionNo}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {family ? (
            <div style={{ gridColumn: "1 / -1" }}>
              <p style={{ margin: "4px 0 8px" }}>
                <b>{family.parentName || "Parent"}</b>{family.parentPhone ? ` · ${family.parentPhone}` : ""} — {family.students.length} child{family.students.length === 1 ? "" : "ren"} found
                {family.students.length === 1 ? " (brothers and sisters are matched by the same parent phone number)" : ""}
              </p>
              <table className="reg">
                <thead><tr><th>Child</th><th>Class</th><th className="right">Due now</th><th className="right">Monthly fee</th></tr></thead>
                <tbody>
                  {family.students.map((s) => (
                    <tr key={s._id}>
                      <td>{s.name} <small>({s.admissionNo})</small></td>
                      <td>{s.classLabel}</td>
                      <td className="num">{formatNumber(s.due)}</td>
                      <td className="num">{formatNumber(s.monthlyFee)}</td>
                    </tr>
                  ))}
                  <tr>
                    <td colSpan={2}><b>Total</b></td>
                    <td className="num"><b>{currency} {formatNumber(family.totalDue)}</b></td>
                    <td className="num"><b>{currency} {formatNumber(family.monthlyTotal)}</b></td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : null}

          <Field label="Amount received" required>
            <input type="number" min={1} className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </Field>
          <Field label="Received in">
            <select className={inputClass} value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
              <option value="online">Online</option>
              <option value="card">Card</option>
            </select>
          </Field>
          <Field label="Date">
            <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Note">
            <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
          </Field>
          <label style={{ gridColumn: "1 / -1", display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" checked={advance} onChange={(e) => setAdvance(e.target.checked)} />
            If the amount is more than the dues, keep the rest as advance (coming months, one month for every child at a time)
          </label>
          {family && money > 0 ? (
            <p style={{ gridColumn: "1 / -1" }} className="muted">
              {money <= family.totalDue
                ? `All ${currency} ${formatNumber(money)} goes to current dues, oldest first.`
                : `${currency} ${formatNumber(family.totalDue)} clears the dues; ${currency} ${formatNumber(surplus)} becomes advance${family.monthlyTotal ? ` — about ${(surplus / family.monthlyTotal).toFixed(1)} month${surplus / family.monthlyTotal === 1 ? "" : "s"} for all children` : ""}.`}
            </p>
          ) : null}
        </div>
      )}
    </ModalForm>
  );
}
