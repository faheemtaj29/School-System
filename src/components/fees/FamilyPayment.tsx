"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Field, ModalForm, inputClass } from "@/components/ui";
import { formatNumber, toDateInput, type StudentItem } from "@/lib/types";

type Child = { _id: string; name: string; admissionNo: string; classLabel: string; due: number; monthlyFee: number };
type Overview = {
  parentName: string;
  parentPhone: string;
  students: Child[];
  totalDue: number;
  monthlyTotal: number;
};
type Result = {
  receiptNo: string;
  total: number;
  paidDues: number;
  advance: number;
  ledgerSyncPending?: boolean;
  allocations: { _id: string; name: string; admissionNo: string; total: number; lines: { title: string; amount: number; advance: boolean }[] }[];
};
type Method = "cash" | "bank" | "online" | "card";
const METHODS: Record<Method, string> = { cash: "Cash", bank: "Bank", online: "Online", card: "Card" };
const STEPS = ["Confirm family", "Payment details", "Review payment", "Receipt"] as const;
const round = (amount: number) => Math.round(amount * 100) / 100;

export function FamilyPaymentModal({ students, currency, initialMethod = "cash", lockMethod = false, onClose, onDone }: {
  students: StudentItem[];
  currency: string;
  initialMethod?: "cash" | "bank";
  lockMethod?: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [step, setStep] = useState(0);
  const [query, setQuery] = useState("");
  const [pick, setPick] = useState("");
  const [family, setFamily] = useState<Overview | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Method>(initialMethod);
  const [date, setDate] = useState(toDateInput(new Date()));
  const [advance, setAdvance] = useState(false);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const matches = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (search.length < 2 || pick) return [];
    return students
      .filter(student => student.status === "active" &&
        [student.firstName, student.lastName, student.admissionNo].join(" ").toLowerCase().includes(search))
      .slice(0, 8);
  }, [students, query, pick]);

  useEffect(() => {
    if (!pick) return;
    const controller = new AbortController();
    requestFamily(pick, controller.signal)
      .then(data => { if (!controller.signal.aborted) setFamily(data); })
      .catch(error => { if (!controller.signal.aborted) setErr(error.message || "Could not load the family."); });
    return () => controller.abort();
  }, [pick]);

  const money = round(Number(amount));
  const duePayment = family ? round(Math.max(0, Math.min(money, family.totalDue))) : 0;
  const surplus = family ? round(Math.max(0, money - family.totalDue)) : 0;
  const canAdvance = Boolean(family?.students.some(child => child.monthlyFee > 0));
  const validAmount = Number.isFinite(money) && money > 0 && money <= 100000000;
  const validPayment = Boolean(validAmount && date && (surplus === 0 || (advance && canAdvance)));
  const showMoney = (value: number) => currency + " " + formatNumber(value);

  function choose(student: StudentItem) {
    setPick(student._id);
    setFamily(null);
    setAmount("");
    setAdvance(false);
    setNote("");
    setErr("");
    setQuery([student.firstName, student.lastName].filter(Boolean).join(" "));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (result) { onClose(); return; }
    if (!pick || !family?.students.length) return;
    setErr("");
    if (step === 0) { setStep(1); return; }
    if (!validPayment) return;
    if (step === 1) { setStep(2); return; }

    setBusy(true);
    try {
      const latest = await requestFamily(pick);
      if (familySnapshot(family) !== familySnapshot(latest)) {
        setFamily(latest);
        setStep(latest.students.length ? 1 : 0);
        setErr("The family list or balances changed. Review the updated amounts before saving.");
        return;
      }
      const response = await fetch("/api/fees/family", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: pick, amount: money, method, date, note, advance: surplus > 0 && advance }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save the payment.");
      setResult(data);
      setStep(3);
      onDone();
    } catch (cause) {
      setErr(cause instanceof Error ? cause.message : "Could not save the payment.");
    } finally {
      setBusy(false);
    }
  }

  const submitLabels = ["Confirm family", "Review payment", "Save payment", "Close"];
  return (
    <ModalForm
      open
      onClose={() => { if (!busy) onClose(); }}
      onSubmit={submit}
      title="Family payment"
      subtitle={STEPS[step] + " · Step " + (step + 1) + " of " + STEPS.length}
      submitLabel={submitLabels[step]}
      submitDisabled={busy || (step === 0 ? !family?.students.length : step < 3 && !validPayment)}
      wide
    >
      {err ? <div className="alert err" role="alert">{err}</div> : null}
      {step === 0 ? (
        <>
          <Field label="Find one child by name or admission number" required>
            <input className={inputClass} value={query} onChange={event => {
              setQuery(event.target.value);
              setPick("");
              setFamily(null);
              setErr("");
            }} placeholder="Type at least 2 letters…" autoFocus />
          </Field>
          {matches.length ? <div className="fam-matches">
            {matches.map(student => (
              <button key={student._id} type="button" className="link-btn" onClick={() => choose(student)}>
                {student.firstName} {student.lastName} · {student.admissionNo}
              </button>
            ))}
          </div> : query.trim().length >= 2 && !pick ? <p>No active students match this search.</p> : null}
          {pick && !family && !err ? <p role="status">Loading family…</p> : null}
          {family ? <>
            <p><b>{family.parentName || "Parent"}</b>{family.parentPhone ? " · " + family.parentPhone : ""}</p>
            <p>Confirm the children below. The list uses the parent phone number on each student record. Monthly class fees shown here are before concessions.</p>
            {!family.students.length ? <p role="status">No active students in this family.</p> : null}
            <div className="table-scroll">
              <table className="reg">
                <thead><tr><th>Child</th><th>Class</th><th className="right">Current dues</th><th className="right">Monthly class fee</th></tr></thead>
                <tbody>
                  {family.students.map(child => (
                    <tr key={child._id}>
                      <td>{child.name} <small>({child.admissionNo})</small></td>
                      <td>{child.classLabel}</td>
                      <td className="num">{showMoney(child.due)}</td>
                      <td className="num">{child.monthlyFee ? showMoney(child.monthlyFee) : "Fee setup required"}</td>
                    </tr>
                  ))}
                  <tr><td colSpan={2}><b>Total</b></td><td className="num">{showMoney(family.totalDue)}</td>
                    <td className="num">{showMoney(family.monthlyTotal)}</td></tr>
                </tbody>
              </table>
            </div>
          </> : null}
        </>
      ) : null}

      {step === 1 && family ? (
        <>
          <p><b>Current family dues: {showMoney(family.totalDue)}</b> · {family.students.length} student(s)</p>
          <div className="form-grid">
            <Field label="Amount received" required>
              <input type="number" min="0.01" max={100000000} step="0.01" className={inputClass} value={amount}
                onChange={event => setAmount(event.target.value)} required autoFocus />
            </Field>
            <Field label="Received in">
              <select className={inputClass} value={method} disabled={lockMethod} onChange={event => setMethod(event.target.value as Method)}>
                {Object.entries(METHODS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </Field>
            <Field label="Date" required>
              <input type="date" className={inputClass} value={date} onChange={event => setDate(event.target.value)} required />
            </Field>
            <Field label="Note">
              <input className={inputClass} value={note} onChange={event => setNote(event.target.value)} placeholder="Optional" maxLength={500} />
            </Field>
          </div>
          {surplus > 0 ? (
            <div className="alert">
              {canAdvance ? <>
                <label><input type="checkbox" checked={advance} onChange={event => setAdvance(event.target.checked)} />{" "}
                  Apply {showMoney(surplus)} to upcoming fee challans.</label>
                <p>Current dues are paid first. Advance is applied one child at a time. A smaller balance can partly pay the next challan for one child.</p>
                {family.students.some(child => child.monthlyFee <= 0) ? <p>Children without a monthly fee setup are skipped for advance.</p> : null}
              </> : <p>Set a monthly class fee before taking advance. The amount above current dues is {showMoney(surplus)}.</p>}
            </div>
          ) : null}
          <button type="button" className="btn-ghost" onClick={() => setStep(0)}>Back to family</button>
        </>
      ) : null}

      {step === 2 && family ? (
        <>
          <p><b>{family.parentName || "Family"}</b> · {family.students.map(child => child.name).join(", ")}</p>
          <dl>
            <dt>Payment method and date</dt><dd>{METHODS[method]} · {date}</dd>
            <dt>Total received</dt><dd><b>{showMoney(money)}</b></dd>
            <dt>To current challans, oldest first</dt><dd>{showMoney(duePayment)}</dd>
            <dt>To upcoming challans as advance</dt><dd>{showMoney(surplus)}</dd>
            {note.trim() ? <><dt>Note</dt><dd>{note}</dd></> : null}
          </dl>
          <p>Save to issue one family receipt. The receipt shows how much went to each child and challan.</p>
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => { setErr(""); setStep(1); }}>Edit payment</button>
        </>
      ) : null}

      {result ? (
        <>
          <div className="alert ok" role="status">
            Received {showMoney(result.total)} · receipt <b>{result.receiptNo}</b><br />
            Current dues paid {showMoney(result.paidDues)} · advance {showMoney(result.advance)}
          </div>
          {result.ledgerSyncPending ? <div className="alert err" role="alert">
            Payment was saved. Accounting posting is pending. Check Fee Collections before retrying the posting.
          </div> : null}
          <div className="table-scroll">
            <table className="reg">
              <thead><tr><th>Child</th><th>Challan</th><th className="right">Amount</th></tr></thead>
              <tbody>{result.allocations.flatMap(allocation => allocation.lines.map((line, index) => (
                <tr key={allocation._id + ":" + index}>
                  <td>{allocation.name} · {allocation.admissionNo}</td>
                  <td>{line.title}{line.advance ? " (advance)" : ""}</td>
                  <td className="num">{showMoney(line.amount)}</td>
                </tr>
              )))}</tbody>
            </table>
          </div>
          <p><a className="btn-dark" href={"/print/family-ledger?student=" + encodeURIComponent(pick)} target="_blank" rel="noopener">Print family ledger</a></p>
        </>
      ) : null}
    </ModalForm>
  );
}

async function requestFamily(studentId: string, signal?: AbortSignal): Promise<Overview> {
  const response = await fetch("/api/fees/family?studentId=" + encodeURIComponent(studentId), { signal, cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Could not load the family.");
  return data;
}

function familySnapshot(family: Overview) {
  return JSON.stringify(family.students.map(child => [child._id, child.due, child.monthlyFee]).sort(([a], [b]) =>
    String(a).localeCompare(String(b))
  ));
}
