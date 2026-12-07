"use client";

import { useMemo, useState } from "react";
import { EmptyState, Field, ModalForm, Panel, StatusBadge, inputClass } from "@/components/ui";
import { formatNumber } from "@/lib/types";
import { tagOf } from "./QbVoucher";
import { LEVEL_NAME, NewAccountForm, TYPE_LABEL, type ChartAccount } from "./AccountForms";

export type CoaAccount = ChartAccount & {
  _id: string;
  isControl: boolean;
  isActive: boolean;
  openingBalance: number;
  openingBalanceSide?: "debit" | "credit";
  branchOpenings?: { branchCode: string; amount: number; side: "debit" | "credit" }[];
  systemKey?: string;
};

/**
 * Chart of accounts set-up: pick the main head, then each next dropdown shows only what sits
 * under your choice (up to 5 levels). The new account goes under the last thing you picked,
 * with its code filled in automatically (or typed in by hand).
 */
type Branch = { code: string; name: string };

export function CoaSetup({ accounts, branches, onChanged }: { accounts: CoaAccount[]; branches: Branch[]; onChanged: () => void }) {
  const [openingAccount, setOpeningAccount] = useState<CoaAccount>();
  const [startPath, setStartPath] = useState<string[]>([]);
  const [formKey, setFormKey] = useState(0);
  const [headFilter, setHeadFilter] = useState("");
  const [search, setSearch] = useState("");
  const byCode = useMemo(() => new Map(accounts.map((a) => [a.code, a])), [accounts]);
  const heads = accounts.filter((a) => a.level === 1).sort((a, b) => a.code.localeCompare(b.code));

  function startUnder(acc: CoaAccount) {
    const chain: string[] = [];
    let cur: CoaAccount | undefined = acc;
    while (cur) {
      chain.unshift(cur.code);
      cur = cur.parentCode ? byCode.get(cur.parentCode) : undefined;
    }
    setStartPath(chain);
    setFormKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const q = search.trim().toLowerCase();
  const list = accounts
    .filter((a) => !headFilter || a.code.startsWith(headFilter))
    .filter((a) => !q || `${a.code} ${a.name} ${a.bankName || ""} ${a.accountNumber || ""}`.toLowerCase().includes(q));

  return (
    <>
      <Panel title="Add an account" meta="CHOOSE STEP BY STEP">
        <NewAccountForm key={formKey} accounts={accounts} initialPath={startPath} onCreated={() => onChanged()} />
      </Panel>

      {openingAccount ? <BranchOpeningModal account={openingAccount} branches={branches}
        onClose={() => setOpeningAccount(undefined)} onSaved={() => { setOpeningAccount(undefined); onChanged(); }} /> : null}
      <Panel title="Chart of Accounts" meta={`${list.length} OF ${accounts.length} ACCOUNTS`}>
        <div className="chips no-print" style={{ marginBottom: 10 }}>
          <button type="button" className={`filter-chip${!headFilter ? " active" : ""}`} onClick={() => setHeadFilter("")}>All</button>
          {heads.map((h) => (
            <button key={h.code} type="button" className={`filter-chip${headFilter === h.code ? " active" : ""}`} onClick={() => setHeadFilter(h.code)}>
              {h.code} {h.name}
            </button>
          ))}
        </div>
        <input
          className={`${inputClass} no-print`}
          style={{ maxWidth: 340, marginBottom: 12 }}
          placeholder="Search by code or name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {!list.length ? (
          <EmptyState message="No accounts match." />
        ) : (
          <div className="table-scroll">
            <table className="reg">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Account name</th>
                  <th>Level</th>
                  <th>Kind</th>
                  <th className="right">Shared opening</th><th className="right">Branch openings</th>
                  <th className="right">Status</th>
                  <th className="no-print" />
                </tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a._id}>
                    <td className="num">{a.code}</td>
                    <td>
                      <div style={{ paddingLeft: (a.level - 1) * 18, fontWeight: a.isControl ? 700 : 500 }}>
                        {a.name}
                        {a.accountNumber ? <small style={{ color: "var(--text-dim)" }}> · A/C {a.accountNumber}</small> : null}
                      </div>
                    </td>
                    <td className="num">L{a.level} · {LEVEL_NAME[a.level]}</td>
                    <td>{a.isPosting ? tagOf(a) : `${TYPE_LABEL[a.type]} group`}</td>
                    <td className="num">{formatNumber(a.openingBalance || 0)}{a.openingBalance ? (a.openingBalanceSide === "credit" ? " Cr" : " Dr") : ""}</td>
                    <td className="num">
                      {a.branchOpenings?.length ? a.branchOpenings.map(opening => (
                        <div key={opening.branchCode}>{opening.branchCode} · {formatNumber(opening.amount)} {opening.side === "credit" ? "Cr" : "Dr"}</div>
                      )) : "—"}
                    </td>
                    <td className="right"><StatusBadge status={a.isActive ? "active" : "inactive"} /></td>
                    <td className="no-print">
                      {a.isPosting && a.isActive && a.systemKey !== "openingEquity" && branches.length ? (
                        <button type="button" className="filter-chip" onClick={() => setOpeningAccount(a)}>Branch opening</button>
                      ) : null}
                      {a.level < 5 ? (
                        <button type="button" className="filter-chip" onClick={() => startUnder(a)}>+ Add under</button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}

function BranchOpeningModal({ account, branches, onClose, onSaved }: {
  account: CoaAccount;
  branches: Branch[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [branchCode, setBranchCode] = useState("");
  const [amount, setAmount] = useState("0");
  const [side, setSide] = useState<"debit" | "credit">("debit");
  const [reason, setReason] = useState("");
  const [moveLegacy, setMoveLegacy] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const branchOpening = account.branchOpenings?.find(opening => opening.branchCode === branchCode);

  function chooseBranch(code: string) {
    const opening = account.branchOpenings?.find(item => item.branchCode === code);
    setBranchCode(code);
    setAmount(String(opening?.amount || 0));
    setSide(opening?.side || account.openingBalanceSide || "debit");
    setMoveLegacy(false);
    setError("");
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/accounting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "branch-opening", accountCode: account.code, branchCode, amount: Number(amount), side, moveLegacy, reason }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save opening balance.");
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save opening balance.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalForm open title="Branch opening balance" subtitle={account.code + " · " + account.name}
      onClose={() => { if (!busy) onClose(); }} onSubmit={save} submitLabel="Save opening"
      submitDisabled={!branchCode || reason.trim().length < 3 || (!moveLegacy && amount === "") || busy}>
      <p>Used for opening balances in reports. Use a dated journal voucher for a movement during the period.</p>
      <div className="form-grid">
        <Field label="Branch" required>
          <select className={inputClass} value={branchCode} onChange={event => chooseBranch(event.target.value)} required>
            <option value="">Choose branch</option>
            {branches.map(branch => <option key={branch.code} value={branch.code}>{branch.name}</option>)}
          </select>
        </Field>
        <Field label="Reason for change" required>
          <input className={inputClass} value={reason} onChange={event => setReason(event.target.value)} maxLength={200} required />
        </Field>
        {!moveLegacy ? <>
          <Field label="Opening amount" required>
            <input type="number" className={inputClass} min={0} max={1e12} step="0.01" value={amount}
              onChange={event => setAmount(event.target.value)} required />
          </Field>
          <Field label="Side">
            <select className={inputClass} value={side} onChange={event => setSide(event.target.value === "credit" ? "credit" : "debit")}>
              <option value="debit">Debit</option><option value="credit">Credit</option>
            </select>
          </Field>
        </> : null}
      </div>
      {account.openingBalance > 0 ? <div className="alert">
        <p>Shared opening: {formatNumber(account.openingBalance)} {account.openingBalanceSide === "credit" ? "Cr" : "Dr"}. It is included in All branches only.</p>
        {branchCode && !branchOpening?.amount ? <label>
          <input type="checkbox" checked={moveLegacy} onChange={event => setMoveLegacy(event.target.checked)} />{" "}
          Move this shared opening to the selected branch. The consolidated total stays the same.
        </label> : null}
      </div> : null}
      {error ? <div className="alert err" role="alert">{error}</div> : null}
    </ModalForm>
  );
}
