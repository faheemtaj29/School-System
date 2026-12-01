"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PartyForm, type ChartAccount, type CreatedParty } from "@/components/accounting/AccountForms";
import { inputClass, Backdrop } from "@/components/ui";

type Party = { _id: string; name: string; code?: string };

/**
 * Supplier picker that is tied to the Chart of Accounts: the list is the real supplier
 * accounts, and "+" opens the very same Add Supplier form used there, so a supplier created
 * here immediately exists in accounting (with its own ledger account) and in purchase bills.
 * The value is the supplier's name, as the inventory records already store it.
 */
export function SupplierSelect({
  value,
  onChange,
  onPick,
  placeholder = "Select supplier",
  required,
}: {
  value: string;
  onChange: (name: string) => void;
  /** Receives the saved party record so stock vouchers can link their ledger account. */
  onPick?: (party: Party | null) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const [parties, setParties] = useState<Party[]>([]);
  const [chart, setChart] = useState<ChartAccount[]>([]);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    fetch("/api/parties?type=supplier")
      .then((r) => r.json())
      .then((d) => setParties(Array.isArray(d) ? d : []))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
    fetch("/api/accounting?view=accounts")
      .then((r) => r.json())
      .then((d) => setChart(d.accounts || []))
      .catch(() => undefined);
  }, [load]);

  // A value saved earlier (or typed as free text) stays selectable.
  const names = parties.map((p) => p.name);
  const shown = value && !names.includes(value) ? [...names, value] : names;
  const groups = chart.filter((a) => a.level === 4 && a.code.startsWith("2103"));

  function saved(party: CreatedParty) {
    setParties((current) => [...current, { _id: party._id, name: party.name, code: party.code }]);
    onChange(party.name);
    onPick?.(party);
    setOpen(false);
    load();
  }

  return (
    <>
      <div className="select-add-row">
        <select className={inputClass} value={value} onChange={(e) => {
          const name = e.target.value;
          onChange(name);
          onPick?.(parties.find((p) => p.name === name) || null);
        }} required={required}>
          <option value="">{placeholder}</option>
          {shown.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
        <button type="button" className="select-add-btn" onClick={() => setOpen(true)} title="Add supplier" aria-label="Add supplier">
          +
        </button>
      </div>
      {open
        ? createPortal(
        <Backdrop style={{ zIndex: 80 }} onClose={() => setOpen(false)}>
          <div className="modal wide" role="dialog" aria-label="Add supplier">
            <div className="modal-head">
              <div>
                <h2>Add supplier</h2>
                <div className="sub">Same form as Chart of Accounts — creates the supplier&apos;s ledger account too</div>
              </div>
              <button type="button" className="modal-close" onClick={() => setOpen(false)} aria-label="Close">✕</button>
            </div>
            <div className="modal-body">
              <PartyForm partyType="supplier" groups={groups} onSaved={saved} onCancel={() => setOpen(false)} />
            </div>
          </div>
        </Backdrop>,
        document.body
      )
        : null}
    </>
  );
}
