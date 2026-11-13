"use client";

import { useMemo } from "react";
import { DocumentSigns, PrintShell, QbLetterhead, fmtDate, usePrintData, type SchoolHeader, DocFoot } from "./PrintShell";

type Group = { code: string; name: string; total: number; accounts: { code: string; name: string; amount: number }[] };
type Section = { groups: Group[]; total: number };
type IncomeStatement = {
  school: SchoolHeader & { currency: string; campusCode: string };
  income: Section;
  expense: Section;
  cogs: Section;
  operating: Section;
  grossProfit: number;
  surplus: number;
};
type TrialBalance = {
  school: SchoolHeader & { currency: string; campusCode: string };
  rows: { code: string; name: string; type: string; openingDebit: number; openingCredit: number; periodDebit: number; periodCredit: number; debit: number; credit: number }[];
  openingDebit: number;
  openingCredit: number;
  periodDebit: number;
  periodCredit: number;
  totalDebit: number;
  totalCredit: number;
};
type CashFlow = {
  school: SchoolHeader & { currency: string; campusCode: string };
  operating: Section;
  investing: Section;
  financing: Section;
  netChange: number;
  openingCash: number;
  closingCash: number;
  reconciled: boolean;
};
type BalanceSheet = {
  school: SchoolHeader & { currency: string; campusCode: string };
  assets: Section;
  liabilities: Section;
  equity: Section;
  surplus: number;
  equityTotal: number;
  totalAssets: number;
  totalLiabilitiesEquity: number;
  balanced: boolean;
};

const money = (value: number) => new Intl.NumberFormat("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value || 0);

function SectionRows({ title, section }: { title: string; section: Section }) {
  return (
    <tbody>
      <tr className="statement-print-section"><th colSpan={3}>{title}</th></tr>
      {section.groups.length ? section.groups.map((group) => (
        <FragmentGroup key={group.code} group={group} />
      )) : <tr><td colSpan={3} className="statement-print-empty">No activity</td></tr>}
      <tr className="statement-print-subtotal"><td colSpan={2}>Total {title}</td><td className="num">{money(section.total)}</td></tr>
    </tbody>
  );
}

function FragmentGroup({ group }: { group: Group }) {
  return (
    <>
      <tr className="statement-print-group"><td>{group.code}</td><td>{group.name}</td><td className="num">{money(group.total)}</td></tr>
      {group.accounts.map((account) => (
        <tr key={account.code} className="statement-print-account"><td>{account.code}</td><td>{account.name}</td><td className="num">{money(account.amount)}</td></tr>
      ))}
    </>
  );
}

function TotalRow({ title, amount, strong = false }: { title: string; amount: number; strong?: boolean }) {
  return <tbody><tr className={strong ? "statement-print-total strong" : "statement-print-total"}><td colSpan={2}>{title}</td><td className="num">{money(amount)}</td></tr></tbody>;
}

/** Long statements print a little tighter so they still fit one page instead of spilling a few lines onto a second. */
function density(data: { assets?: Section; liabilities?: Section; equity?: Section; operating?: Section; investing?: Section; financing?: Section; income?: Section; cogs?: Section }, kind: string | null) {
  const sections = (kind === "balance" ? [data.assets, data.liabilities, data.equity] : kind === "cashflow" ? [data.operating, data.investing, data.financing] : kind === "trial" ? [] : [data.income, data.cogs, data.operating]).filter(Boolean) as Section[];
  const rows = sections.reduce((n, s) => n + s.groups.reduce((m, g) => m + 1 + g.accounts.length, 0) + 3, 4);
  return kind === "trial" ? "" : rows > 44 ? " dense2" : rows > 26 ? " dense" : "";
}

/** A dedicated A4 document; report filters, navigation and other modules stay off the paper. */
export function AccountingStatementPrintPage({ query }: { query: string }) {
  const params = useMemo(() => new URLSearchParams(query), [query]);
  const kind = params.get("type");
  const balance = kind === "balance";
  const trial = kind === "trial";
  const cash = kind === "cashflow";
  const title = balance ? "Statement of Financial Position" : trial ? "Trial Balance" : cash ? "Statement of Cash Flows" : "Income Statement";
  const view = balance ? "balance-sheet" : trial ? "trial-balance" : cash ? "cash-flow" : "profit-loss";
  const apiParams = new URLSearchParams({ view });
  for (const key of ["branch", "from", "to"]) {
    const value = params.get(key);
    if (value) apiParams.set(key, value);
  }
  const { data, error } = usePrintData<IncomeStatement & BalanceSheet & TrialBalance & CashFlow>(`/api/accounting?${apiParams}`);
  const from = params.get("from");
  const to = params.get("to");
  const branch = params.get("branch");
  const period = balance
    ? `As at ${to ? fmtDate(to) : "latest posted date"}`
    : `${from ? fmtDate(from) : "Inception"} to ${to ? fmtDate(to) : "latest posted date"}`;

  return (
    <PrintShell title={title} info={period} error={error} loading={!data}>
      {data ? (
        <section className={`doc-page qbp statement-print${density(data, kind)}`}>
          <QbLetterhead school={{ ...data.school, campus: branch ? data.school.campus : "" }} />
          <h1 className="qbp-title">{title.toUpperCase()}</h1>
          <div className="statement-print-meta">
            <span>{branch ? data.school.campus || `Campus ${branch}` : "All campuses · Consolidated"}</span>
            <strong>{period}</strong>
          </div>
          {trial ? (
            <table className="statement-print-table tb-table">
              <thead>
                <tr><th rowSpan={2}>Code</th><th rowSpan={2}>Account</th><th colSpan={2} className="num grp">Opening</th><th colSpan={2} className="num grp">Period movement</th><th colSpan={2} className="num grp">Closing</th></tr>
                <tr><th className="num">Debit</th><th className="num">Credit</th><th className="num">Debit</th><th className="num">Credit</th><th className="num">Debit</th><th className="num">Credit</th></tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.code} className="statement-print-account">
                    <td>{row.code}</td><td>{row.name}</td>
                    <td className="num">{row.openingDebit ? money(row.openingDebit) : ""}</td><td className="num">{row.openingCredit ? money(row.openingCredit) : ""}</td>
                    <td className="num">{row.periodDebit ? money(row.periodDebit) : ""}</td><td className="num">{row.periodCredit ? money(row.periodCredit) : ""}</td>
                    <td className="num">{row.debit ? money(row.debit) : ""}</td><td className="num">{row.credit ? money(row.credit) : ""}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="statement-print-total strong">
                  <td colSpan={2}>TOTAL ({data.school.currency})</td>
                  <td className="num">{money(data.openingDebit)}</td><td className="num">{money(data.openingCredit)}</td>
                  <td className="num">{money(data.periodDebit)}</td><td className="num">{money(data.periodCredit)}</td>
                  <td className="num">{money(data.totalDebit)}</td><td className="num">{money(data.totalCredit)}</td>
                </tr>
              </tfoot>
            </table>
          ) : (
          <table className="statement-print-table">
            <thead><tr><th>Code</th><th>Account / head</th><th className="num">Amount ({data.school.currency})</th></tr></thead>
            {cash ? (
              <>
                <SectionRows title="Operating activities" section={data.operating} />
                <SectionRows title="Investing activities" section={data.investing} />
                <SectionRows title="Financing activities" section={data.financing} />
                <TotalRow title="NET INCREASE / (DECREASE) IN CASH" amount={data.netChange} />
                <TotalRow title="Cash and bank at the beginning" amount={data.openingCash} />
                <TotalRow title="CASH AND BANK AT THE END" amount={data.closingCash} strong />
              </>
            ) : balance ? (
              <>
                <SectionRows title="Assets" section={data.assets} />
                <TotalRow title="TOTAL ASSETS" amount={data.totalAssets} strong />
                <SectionRows title="Liabilities" section={data.liabilities} />
                <SectionRows title="Equity" section={data.equity} />
                <TotalRow title="Current period surplus / (loss)" amount={data.surplus} />
                <TotalRow title="TOTAL LIABILITIES & EQUITY" amount={data.totalLiabilitiesEquity} strong />
              </>
            ) : (
              <>
                <SectionRows title="Revenue" section={data.income} />
                {data.cogs.groups.length ? <><SectionRows title="Cost of Goods Sold" section={data.cogs} /><TotalRow title="GROSS PROFIT / (LOSS)" amount={data.grossProfit} /></> : null}
                <SectionRows title="Operating Expenses" section={data.operating || data.expense} />
                <TotalRow title="NET PROFIT / (LOSS)" amount={data.surplus} strong />
              </>
            )}
          </table>
          )}
          {cash ? <p className={`statement-print-check${data.reconciled ? "" : " bad"}`}>{data.reconciled ? "Opening cash plus net movement agrees with closing cash and bank." : "Cash movement does not reconcile to the cash and bank balances — review before use."}</p> : null}
          {trial ? <p className={`statement-print-check${Math.abs(data.totalDebit - data.totalCredit) < 0.01 ? "" : " bad"}`}>{Math.abs(data.totalDebit - data.totalCredit) < 0.01 ? "Total debits equal total credits." : "Debits and credits differ — the books are out of balance."}</p> : null}
          {balance ? <p className={`statement-print-check${data.balanced ? "" : " bad"}`}>
            {data.balanced ? "Assets equal liabilities and equity." : "Out of balance — review the trial balance before using this statement."}
          </p> : null}
          <DocumentSigns signatures={data.school.signatures} signers={[
            { label: "Prepared by", role: "preparedBy" },
            { label: "Checked by", role: "checkedBy" },
            { label: "Principal", role: "principal" },
          ]} />
          <DocFoot school={data.school} />
        </section>
      ) : null}
    </PrintShell>
  );
}
