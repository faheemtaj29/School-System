import { Account, Voucher } from "@/backend/models/Accounting";
import { Fee } from "@/backend/models/Fee";
import { Payslip } from "@/backend/models/HR";
import { InventoryItem } from "@/backend/models/Inventory";

const limit = 250;
type Allocation = { key: string; debit: number; credit: number };
type Expected = { id: string; label: string; amount: number; allocations?: Allocation[] };
const differs = (actual: number, expected: number) => Math.abs(actual - expected) >= 0.005;

async function checkPostings(sourceType: "fee" | "payslip", expected: Expected[]) {
  const keys = [...new Set(expected.flatMap((entry) => entry.allocations?.map((line) => line.key) ?? []))];
  const accounts = keys.length ? await Account.find({ systemKey: { $in: keys } })
    .select("systemKey code").lean<{ systemKey: string; code: string }[]>() : [];
  const codes = new Map(accounts.map((account) => [account.systemKey, account.code]));
  const postings = await Voucher.find({
    sourceType,
    sourceId: { $in: expected.map((entry) => entry.id) },
    status: "posted",
  }).select("sourceId number lines.accountCode lines.debit lines.credit").lean<{
    sourceId: string;
    number: string;
    lines: { accountCode: string; debit: number; credit: number }[];
  }[]>();
  const bySource = new Map(postings.map((posting) => [posting.sourceId, posting]));
  return expected.flatMap(({ id, label, amount, allocations }) => {
    const posting = bySource.get(id);
    if (!posting) return [[label, "Missing posted voucher", amount.toFixed(2), id]];
    const debit = posting.lines.reduce((total, line) => total + line.debit, 0);
    const credit = posting.lines.reduce((total, line) => total + line.credit, 0);
    if (differs(debit, amount) || differs(credit, amount)) {
      return [[label, "Posting amount differs", amount.toFixed(2), `${posting.number} (Dr ${debit.toFixed(2)}, Cr ${credit.toFixed(2)})`]];
    }
    return (allocations ?? []).flatMap((expected) => {
      const code = codes.get(expected.key);
      if (!code) return [[label, "Missing payroll account mapping", expected.key, posting.number]];
      const lines = posting.lines.filter((line) => line.accountCode === code);
      const debit = lines.reduce((total, line) => total + line.debit, 0);
      const credit = lines.reduce((total, line) => total + line.credit, 0);
      if (!differs(debit, expected.debit) && !differs(credit, expected.credit)) return [];
      return [[label, `Payroll allocation differs on ${code}`, `Dr ${expected.debit.toFixed(2)}, Cr ${expected.credit.toFixed(2)}`, `${posting.number} (Dr ${debit.toFixed(2)}, Cr ${credit.toFixed(2)})`]];
    });
  });
}

export async function reconcileOperations(from: Date, to: Date, label: string, payrollMonth: string) {
  const date = { $gte: from, $lt: to };
  const checks = await Promise.allSettled([
    (async () => {
      const fees = await Fee.find({
        $or: [{ "payments.date": date }, { "payments.0": { $exists: false }, paymentDate: date, paidAmount: { $gt: 0 } }],
      }).select("payments paidAmount").sort({ _id: 1 }).limit(limit + 1).lean<{
        _id: unknown; payments?: { date: Date; receiptNo: string; amount: number }[]; paidAmount?: number;
      }[]>();
      const expected = fees.slice(0, limit).flatMap((fee) => fee.payments?.length
        ? fee.payments.filter((payment) => payment.date >= from && payment.date < to).map((payment) => ({
            id: `${fee._id}:${payment.receiptNo}`, label: `Receipt ${payment.receiptNo}`, amount: payment.amount,
          }))
        : [{ id: String(fee._id), label: `Legacy fee ${fee._id}`, amount: fee.paidAmount ?? 0 }]);
      return { count: expected.length, capped: fees.length > limit, rows: await checkPostings("fee", expected) };
    })(),
    (async () => {
      const slips = await Payslip.find({ month: payrollMonth, status: "paid" })
        .select("basic allowances net incomeTax deductions paymentMethod").sort({ _id: 1 }).limit(limit + 1)
        .lean<{ _id: unknown; basic: number; allowances: number; net: number; incomeTax?: number; deductions?: number; paymentMethod?: string }[]>();
      const expected = slips.slice(0, limit).map((slip) => ({
        id: String(slip._id), label: `Payslip ${slip._id}`, amount: Math.round((slip.basic + slip.allowances) * 100) / 100,
        allocations: [
          { key: "payrollExpense", debit: Math.round((slip.basic + slip.allowances) * 100) / 100, credit: 0 },
          { key: slip.paymentMethod === "cash" ? "cash" : "bank", debit: 0, credit: slip.net },
          { key: "salaryTaxPayable", debit: 0, credit: slip.incomeTax ?? 0 },
          { key: "payrollDeductions", debit: 0, credit: slip.deductions ?? 0 },
        ].filter((line) => line.debit !== 0 || line.credit !== 0),
      }));
      return { count: expected.length, capped: slips.length > limit, rows: await checkPostings("payslip", expected) };
    })(),
    (async () => {
      const items = await InventoryItem.find({ "stock.0": { $exists: true } })
        .select("sku quantity stock.quantity").sort({ _id: 1 }).limit(limit + 1)
        .lean<{ sku: string; quantity: number; stock: { quantity: number }[] }[]>();
      const rows = items.slice(0, limit).flatMap((item) => {
        const sum = item.stock.reduce((total, branch) => total + branch.quantity, 0);
        return Math.abs(sum - item.quantity) < 0.005 ? [] : [[item.sku, "Product total differs from branch stock", sum.toFixed(2), item.quantity.toFixed(2)]];
      });
      return { count: Math.min(limit, items.length), capped: items.length > limit, rows };
    })(),
  ]);
  const names = [`Fee receipts (${label})`, `Paid payslips (${payrollMonth})`, "Current stock totals"];
  const rows = checks.flatMap((check) => check.status === "fulfilled" ? check.value.rows : []);
  return {
    text: checks.map((check, index) => {
      if (check.status === "rejected") return `${names[index]}: check failed.`;
      const { count, capped, rows } = check.value;
      return `${names[index]}: ${count} checked, ${rows.length} discrepancies${capped ? " (scan limit reached)" : ""}.`;
    }).join("\n") + (rows.length > 30 ? "\nShowing the first 30 discrepancies." : ""),
    table: rows.length ? { head: ["Record", "Finding", "Expected", "Actual / reference"], rows: rows.slice(0, 30) } : undefined,
    links: [
      { label: "Fees", href: "/fees" }, { label: "Payroll", href: "/hr" },
      { label: "Inventory", href: "/inventory" }, { label: "Accounting", href: "/accounting" },
    ],
  };
}
