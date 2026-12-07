"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { EmptyState, Field, PaginationControls, Panel, inputClass, usePaginatedList } from "@/components/ui";
import { downloadCsv } from "@/lib/downloadCsv";
import { printSection } from "@/lib/print";
import { formatNumber, prettyDate, toDateInput } from "@/lib/types";

type Product = {
  _id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  reorderLevel: number;
  unitCost: number;
  location?: string;
  branchCode?: string;
  stock?: { branchCode: string; quantity: number }[];
};

const voucherLabels = {
  purchase: "Purchase",
  purchase_return: "Purchase return",
  sales: "Sale",
  sales_return: "Sales return",
  transfer: "Transfer",
  adjustment: "Adjustment",
};
type VoucherType = keyof typeof voucherLabels;
type Voucher = {
  _id: string;
  number: string;
  voucherType: VoucherType;
  date: string;
  branchCode: string;
  toBranchCode?: string;
  partyName?: string;
  grandTotal: number;
  items: { itemId: string; quantity: number }[];
};

const reportNames = {
  stock: "Stock on Hand",
  reorder: "Low Stock & Reorder",
  valuation: "Stock Valuation",
  trade: "Purchases, Sales & Returns",
  changes: "Transfers & Adjustments",
  slow: "Slow-Moving Stock",
};
type Report = keyof typeof reportNames;
type Row = { id: string; cells: (string | number)[]; href: string };
type Result = { request: string; vouchers: Voucher[]; error?: string };

export function InventoryReports({ items, branches, currency }: {
  items: Product[];
  branches: { code: string; name: string }[];
  currency: string;
}) {
  const [report, setReport] = useState<Report>("stock");
  const [branch, setBranch] = useState("");
  const [category, setCategory] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState(() => {
    const start = new Date();
    start.setDate(start.getDate() - 29);
    return toDateInput(start);
  });
  const [to, setTo] = useState(() => toDateInput(new Date()));
  const [threshold, setThreshold] = useState(0);
  const [result, setResult] = useState<Result>();
  const transactionReport = report === "trade" || report === "changes";
  const hasPeriod = transactionReport || report === "slow";
  const request = hasPeriod && from && to ? new URLSearchParams({ view: "reports", from, to, branch }).toString() : "";

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/inventory?" + request, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load report.");
        if (!controller.signal.aborted) setResult({ request, vouchers: data.vouchers });
      } catch (cause) {
        if (!controller.signal.aborted) setResult({
          request,
          vouchers: [],
          error: cause instanceof Error ? cause.message : "Could not load report.",
        });
      }
    }
    void load();
    return () => controller.abort();
  }, [request]);

  const activeResult = result?.request === request ? result : undefined;
  const reportData = useMemo((): { headings: string[]; rows: Row[]; total?: number } => {
    const vouchers = activeResult?.vouchers || [];
    if (report === "trade" || report === "changes") {
      const selected = vouchers.filter(voucher => {
        const isStockChange = voucher.voucherType === "transfer" || voucher.voucherType === "adjustment";
        return (report === "changes") === isStockChange && (!type || voucher.voucherType === type);
      });
      return {
        headings: ["Voucher", "Date", "Type", "Branch", "Destination", "Party", "Item lines", "Net quantity", "Amount (" + currency + ")"],
        rows: selected.map(voucher => ({
          id: voucher._id,
          href: "/print/stock-voucher?id=" + encodeURIComponent(voucher._id),
          cells: [voucher.number, prettyDate(voucher.date), voucherLabels[voucher.voucherType], voucher.branchCode,
            voucher.toBranchCode || "", voucher.partyName || "", voucher.items.length,
            voucher.items.reduce((sum, line) => sum + line.quantity, 0), voucher.grandTotal],
        })),
      };
    }

    const movements = new Map<string, number>();
    if (report === "slow") {
      for (const voucher of vouchers) {
        for (const line of voucher.items) {
          movements.set(line.itemId, (movements.get(line.itemId) || 0) + Math.abs(line.quantity));
        }
      }
    }
    let total = 0;
    const rows = items.filter(item => !category || item.category === category).flatMap(item => {
      const balances = item.stock?.length ? item.stock : [{ branchCode: item.branchCode || branches[0]?.code || "MAIN", quantity: item.quantity }];
      const moved = movements.get(item._id) || 0;
      return balances.flatMap(balance => {
        if (branch && balance.branchCode !== branch) return [];
        if (report === "reorder" && balance.quantity > item.reorderLevel) return [];
        if (report === "slow" && (balance.quantity <= 0 || moved > threshold)) return [];
        const params = new URLSearchParams({ tab: "vouchers", node: "stock-ledger", item: item._id, branch: balance.branchCode });
        const value = Math.round(balance.quantity * item.unitCost * 100) / 100;
        total += value;
        const extra = report === "valuation" ? [item.unitCost, value]
          : report === "reorder" ? [item.reorderLevel, Math.max(0, item.reorderLevel - balance.quantity)]
          : report === "slow" ? [moved] : [item.location || ""];
        return [{
          id: item._id + ":" + balance.branchCode,
          href: "/inventory?" + params,
          cells: [item.sku, item.name, item.category, balance.branchCode, item.unit, balance.quantity, ...extra],
        }];
      });
    });

    const extraHeadings = report === "valuation" ? ["Unit cost", "Value (" + currency + ")"]
      : report === "reorder" ? ["Reorder level", "Shortfall"]
      : report === "slow" ? ["Quantity moved"] : ["Location"];
    return {
      headings: ["SKU", "Product", "Category", "Branch", "Unit", "On hand", ...extraHeadings],
      rows,
      total: report === "valuation" ? total : undefined,
    };
  }, [activeResult, branch, branches, category, currency, items, report, threshold, type]);

  const pending = hasPeriod && Boolean(request) && !activeResult;
  const error = hasPeriod ? activeResult?.error : undefined;
  const ready = !hasPeriod || (Boolean(activeResult) && !error);
  const rows = ready ? reportData.rows : [];
  const pagination = usePaginatedList(rows);
  const categoryOptions = [...new Set(items.map(item => item.category))].sort();
  const title = reportNames[report];
  const transactionTypes = Object.entries(voucherLabels).filter(([key]) =>
    (report === "changes") === (key === "transfer" || key === "adjustment")
  );

  return (
    <Panel title="Inventory Reports">
      <div className="form-grid">
        <Field label="Report">
          <select className={inputClass} value={report} onChange={event => {
            setReport(event.target.value as Report);
            setType("");
            pagination.setPage(1);
          }}>
            {Object.entries(reportNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </Field>
        <Field label="Branch">
          <select className={inputClass} value={branch} onChange={event => { setBranch(event.target.value); pagination.setPage(1); }}>
            <option value="">All branches</option>
            {branches.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
        </Field>
        {transactionReport ? (
          <Field label="Voucher type">
            <select className={inputClass} value={type} onChange={event => { setType(event.target.value); pagination.setPage(1); }}>
              <option value="">All types</option>
              {transactionTypes.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </Field>
        ) : (
          <Field label="Category">
            <select className={inputClass} value={category} onChange={event => { setCategory(event.target.value); pagination.setPage(1); }}>
              <option value="">All categories</option>
              {categoryOptions.map(value => <option key={value}>{value}</option>)}
            </select>
          </Field>
        )}
        {hasPeriod ? <>
          <Field label="From"><input className={inputClass} type="date" value={from} onChange={event => { setFrom(event.target.value); pagination.setPage(1); }} /></Field>
          <Field label="To"><input className={inputClass} type="date" value={to} onChange={event => { setTo(event.target.value); pagination.setPage(1); }} /></Field>
        </> : null}
        {report === "slow" ? (
          <Field label="Maximum quantity moved">
            <input className={inputClass} type="number" min="0" value={threshold} onChange={event => {
              setThreshold(Math.max(0, Number(event.target.value) || 0));
              pagination.setPage(1);
            }} />
          </Field>
        ) : null}
      </div>

      {report === "slow" && !branch ? <p>All branches selected. Movement is calculated across the school.</p> : null}
      {pending ? <p role="status">Loading posted vouchers…</p> : null}
      {error ? <p className="alert err" role="alert">{error}</p> : null}
      {hasPeriod && !request ? <EmptyState message="Choose both dates to run the report." /> : null}
      {ready && !rows.length ? <EmptyState message="No records match this report." /> : null}
      {rows.length ? <>
        <div className="form-actions no-print">
          <button type="button" className="btn-ghost" onClick={() => printSection("#inventory-report-table", { title })}>Print page</button>
          <button type="button" className="btn-ghost" onClick={() => downloadCsv(
            "inventory-" + report + ".csv", reportData.headings, rows.map(row => row.cells)
          )}>Export all CSV</button>
        </div>
        <div id="inventory-report-table" className="table-scroll">
          {reportData.total !== undefined ? <p>Total stock value: {currency} {formatNumber(reportData.total)}</p> : null}
          <table className="reg">
            <thead><tr>{reportData.headings.map(heading => <th key={heading}>{heading}</th>)}</tr></thead>
            <tbody>{pagination.pageItems.map(row => (
              <tr key={row.id}>{row.cells.map((value, index) => (
                <td key={index}>
                  {index === 0 ? <Link href={row.href}>{value}</Link> : typeof value === "number" ? formatNumber(value) : value || "—"}
                </td>
              ))}</tr>
            ))}</tbody>
          </table>
        </div>
        <PaginationControls page={pagination.page} pageSize={pagination.pageSize} pageCount={pagination.pageCount}
          total={rows.length} onPageChange={pagination.setPage} onPageSizeChange={pagination.setPageSize} />
      </> : null}
    </Panel>
  );
}
