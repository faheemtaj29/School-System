/* eslint-disable @typescript-eslint/no-require-imports */
// Read-only: no model registration, index creation, database writes or PII output.
const { MongoClient } = require('mongodb');
const path = require('node:path');

function cents(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error('Invalid monetary value');
  const result = Math.round(value * 100);
  if (!Number.isSafeInteger(result)) throw new Error('Monetary value exceeds safe range');
  return result;
}

function inspectFee(fee) {
  const issues = [];
  const money = (value, field) => {
    try { return cents(value); } catch { issues.push(`invalid_${field}`); return 0; }
  };
  const amount = money(fee.amount, 'amount');
  const paid = money(fee.paidAmount ?? 0, 'paidAmount');
  const discount = money(fee.discountAmount ?? 0, 'discountAmount');
  const late = money(fee.lateFeeAmount ?? 0, 'lateFeeAmount');
  if (paid > amount) issues.push('overpayment');
  // Existing fee.amount already includes late fees. Never add them twice.
  const lines = Array.isArray(fee.lines) ? fee.lines : [];
  if (!lines.length) issues.push('missing_line_breakdown');
  const lineTotal = lines.reduce((sum, line) => sum + money(line.amount, 'lineAmount'), 0);
  if (lines.some(line => typeof line.head !== 'string' || !line.head.trim())) issues.push('missing_line_head');
  if (lines.length && lineTotal - discount !== amount) issues.push('line_total_mismatch');
  if (fee.originalAmount != null && money(fee.originalAmount, 'originalAmount') - discount + late !== amount) issues.push('gross_total_mismatch');
  const payments = Array.isArray(fee.payments) ? fee.payments : [];
  const paymentTotal = payments.reduce((sum, p) => sum + money(p.amount, 'paymentAmount'), 0);
  if (paymentTotal !== paid) issues.push('payment_history_mismatch');
  if (payments.some(p => !p.receiptNo || !['cash', 'card', 'bank', 'online'].includes(p.method) || !p.date || !Number.isFinite(new Date(p.date).getTime()))) issues.push('incomplete_payment');
  if (!fee.dueDate || !Number.isFinite(new Date(fee.dueDate).getTime())) issues.push('invalid_due_date');
  if (!['pending', 'paid', 'overdue', 'partial'].includes(fee.status)) issues.push('invalid_status');
  if (fee.status === 'paid' && paid !== amount) issues.push('paid_status_mismatch');
  return { issues, amount, paid, balance: amount - paid, payments };
}

async function inspectDatabase(db) {
  const report = { mode: 'read-only', students: 0, fees: 0, issues: {}, totalsInMinorUnits: { billed: 0, paid: 0, balance: 0 }, readyForBackfill: false };
  const issue = name => { report.issues[name] = (report.issues[name] || 0) + 1; };
  const studentIds = new Set();
  const classIds = new Set((await db.collection('classes').find({}, { projection: { _id: 1 } }).toArray()).map(c => String(c._id)));
  for await (const student of db.collection('students').find({}, { projection: { _id: 1, classId: 1 } })) {
    report.students++;
    studentIds.add(String(student._id));
    if (!classIds.has(String(student.classId))) issue('student_missing_class');
  }
  const receipts = new Set();
  for await (const fee of db.collection('fees').find({}, { projection: { studentId: 1, amount: 1, paidAmount: 1, discountAmount: 1, lateFeeAmount: 1, originalAmount: 1, lines: 1, payments: 1, status: 1, dueDate: 1 } })) {
    report.fees++;
    if (!studentIds.has(String(fee.studentId))) issue('fee_missing_student');
    const result = inspectFee(fee);
    for (const name of result.issues) issue(name);
    report.totalsInMinorUnits.billed += result.amount;
    report.totalsInMinorUnits.paid += result.paid;
    report.totalsInMinorUnits.balance += result.balance;
    for (const p of result.payments) {
      if (!p.receiptNo) continue;
      if (receipts.has(p.receiptNo)) issue('duplicate_receipt_requires_review');
      receipts.add(p.receiptNo);
    }
  }
  if (Object.values(report.totalsInMinorUnits).some(v => !Number.isSafeInteger(v))) issue('aggregate_money_overflow');
  // Source validity alone cannot certify backup, migration or reconciliation.
  report.sourceChecksPassed = Object.keys(report.issues).length === 0;
  return report;
}

async function main() {
  require('@next/env').loadEnvConfig(path.resolve(__dirname, '../..'));
  if (!process.env.MONGODB_URI) throw new Error('MISSING_DATABASE_CONFIGURATION');
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000, connectTimeoutMS: 5000, socketTimeoutMS: 10000 });
  try {
    await client.connect();
    const report = await inspectDatabase(client.db());
    console.log(JSON.stringify(report, null, 2));
    if (!report.sourceChecksPassed) process.exitCode = 2;
  } finally { await client.close(); }
}

module.exports = { cents, inspectFee, inspectDatabase };
if (require.main === module) main().catch(error => {
  // Driver messages may include hosts or credentials. Print only error class.
  console.error(`Read-only preflight failed (${error.name || 'Error'}). No migration applied.`);
  process.exitCode = 1;
});
