const test = require('node:test');
const assert = require('node:assert/strict');
const { inspectFee, inspectDatabase, cents } = require('./normalization-preflight');
const fee = () => ({ studentId: 's1', amount: 950, originalAmount: 1000, discountAmount: 100, lateFeeAmount: 50, paidAmount: 200, status: 'partial', dueDate: new Date('2026-01-01'), lines: [{ head: 'Tuition', amount: 1000 }, { head: 'Late Fee', amount: 50 }], payments: [{ amount: 200, receiptNo: 'R1', method: 'cash', date: new Date('2026-01-01') }] });
test('discount and late fee preserve exact outstanding balance', () => {
  const result = inspectFee(fee());
  assert.deepEqual(result.issues, []);
  assert.equal(result.balance, 75000);
});
test('missing payment detail blocks conversion instead of inventing receipts', () => {
  assert.ok(inspectFee({ ...fee(), payments: [] }).issues.includes('payment_history_mismatch'));
});
test('invalid numbers and overpayment are surfaced', () => {
  assert.throws(() => cents(NaN));
  assert.throws(() => cents(-1));
  assert.ok(inspectFee({ ...fee(), paidAmount: 1200 }).issues.includes('overpayment'));
});
test('legacy summary-only fees require review', () => {
  assert.ok(inspectFee({ ...fee(), lines: [] }).issues.includes('missing_line_breakdown'));
});
test('preflight only reads and identifies broken links and repeated receipts', async () => {
  const data = { classes: [{ _id: 'c1' }], students: [{ _id: 's1', classId: 'missing' }], fees: [fee(), { ...fee(), studentId: 'missing' }] };
  const db = { collection(name) { return { find() { return { toArray: async () => data[name], async *[Symbol.asyncIterator]() { yield* data[name]; } }; } }; } };
  const report = await inspectDatabase(db);
  assert.equal(report.issues.student_missing_class, 1);
  assert.equal(report.issues.fee_missing_student, 1);
  assert.equal(report.issues.duplicate_receipt_requires_review, 1);
  assert.equal(report.readyForBackfill, false);
});
test('general migration runner cannot execute unverified backfill', async () => {
  const migration = require('../migrations/20261129_003_student_foundation_backfill');
  await assert.rejects(migration.up({}), /staged only/);
});
