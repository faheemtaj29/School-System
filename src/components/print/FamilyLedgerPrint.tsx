"use client";

import { DocFoot, DocumentSigns, PrintShell, QbLetterhead, fmtDate, usePrintData, type SchoolHeader } from "./PrintShell";

type Data = {
  school: SchoolHeader & { currency?: string };
  parentName: string;
  parentPhone: string;
  students: { _id: string; name: string; admissionNo: string; classLabel: string; status: string; charged: number; paid: number; balance: number }[];
  rows: { date: string; student: string; number: string; description: string; debit: number; credit: number; balance: number; kind: string }[];
  receipts: { receiptNo: string; date: string; amount: number; students: string[] }[];
  totalDebit: number;
  totalCredit: number;
  balance: number;
};

const money = (n: number) => new Intl.NumberFormat("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0);

/**
 * One ledger for a whole family. Each child's challans are charges (debit); each payment from the
 * parent is one credit under one receipt number, however many children or months it covered.
 */
export function FamilyLedgerPrintPage({ query }: { query: string }) {
  const id = new URLSearchParams(query).get("student") || "";
  const { data, error } = usePrintData<Data>(id ? `/api/fees/family?view=ledger&studentId=${id}` : null);
  const cur = data?.school.currency || "Rs";
  return (
    <PrintShell title={data ? `Family fee ledger · ${data.parentName || data.students[0]?.name}` : "Family fee ledger"} error={error} loading={!data}>
      {data ? (
        <section className="doc-page qbp family-ledger">
          <QbLetterhead school={data.school} />
          <h1 className="qbp-title">FAMILY FEE LEDGER</h1>
          <div className="qbp-info">
            <div>
              <h4>Parent / guardian</h4>
              <p>
                <b>{data.parentName || "—"}</b>
                {data.parentPhone ? <><br />{data.parentPhone}</> : null}
              </p>
            </div>
            <div>
              <h4>Children</h4>
              <p>{data.students.length}</p>
            </div>
            <table className="qbp-meta">
              <tbody>
                <tr><td>Printed</td><td>{fmtDate(new Date().toISOString())}</td></tr>
                <tr><td>{data.balance > 0 ? "Balance due" : "Advance"}</td><td>{cur} {money(Math.abs(data.balance))}</td></tr>
              </tbody>
            </table>
          </div>

          <table className="qbp-lines fl-kids">
            <thead>
              <tr><th>Student</th><th>Class</th><th className="num">Charged</th><th className="num">Paid</th><th className="num">Balance</th></tr>
            </thead>
            <tbody>
              {data.students.map((s) => (
                <tr key={s._id}>
                  <td>{s.name} <small>({s.admissionNo})</small></td>
                  <td>{s.classLabel}</td>
                  <td className="num">{money(s.charged)}</td>
                  <td className="num">{money(s.paid)}</td>
                  <td className="num">{s.balance < 0 ? `${money(-s.balance)} adv.` : money(s.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="qbp-lines">
            <thead>
              <tr>
                <th style={{ width: 78 }}>Date</th>
                <th style={{ width: 100 }}>Student</th>
                <th style={{ width: 96 }}>Challan / receipt</th>
                <th>Description</th>
                <th className="num" style={{ width: 82 }}>Debit</th>
                <th className="num" style={{ width: 82 }}>Credit</th>
                <th className="num" style={{ width: 92 }}>Balance</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={i} className={r.kind === "payment" ? "fl-pay" : ""}>
                  <td>{fmtDate(r.date)}</td>
                  <td>{r.student}</td>
                  <td>{r.number}</td>
                  <td>{r.description}</td>
                  <td className="num">{r.debit ? money(r.debit) : ""}</td>
                  <td className="num">{r.credit ? money(r.credit) : ""}</td>
                  <td className="num">{r.balance < 0 ? `${money(-r.balance)} Cr` : money(r.balance)}</td>
                </tr>
              ))}
              <tr className="gl-total">
                <td colSpan={4}><b>Total</b></td>
                <td className="num"><b>{money(data.totalDebit)}</b></td>
                <td className="num"><b>{money(data.totalCredit)}</b></td>
                <td className="num"><b>{data.balance < 0 ? `${money(-data.balance)} Cr` : money(data.balance)}</b></td>
              </tr>
            </tbody>
          </table>

          {data.receipts.length ? (
            <div className="qbp-sum">
              <div className="qbp-words">
                <p><b>Payments received from the parent</b></p>
                {data.receipts.map((r) => (
                  <p key={r.receiptNo}>
                    {fmtDate(r.date)} · {r.receiptNo} · {cur} {money(r.amount)} — {r.students.join(", ")}
                  </p>
                ))}
              </div>
              <div className="qbp-tot">
                <div><span>TOTAL CHARGED</span><span>{money(data.totalDebit)}</span></div>
                <div><span>TOTAL RECEIVED / CONCESSION</span><span>{money(data.totalCredit)}</span></div>
                <div className="qbp-big"><span>{data.balance > 0 ? "BALANCE DUE" : "ADVANCE WITH SCHOOL"}</span><b>{cur} {money(Math.abs(data.balance))}</b></div>
              </div>
            </div>
          ) : null}
          <DocumentSigns signatures={data.school.signatures} signers={[
            { label: "Accounts office", role: "accountant" },
            { label: "Checked by", role: "checkedBy" },
            { label: "Parent's signature" },
          ]} />
          <DocFoot school={data.school} />
        </section>
      ) : null}
    </PrintShell>
  );
}
