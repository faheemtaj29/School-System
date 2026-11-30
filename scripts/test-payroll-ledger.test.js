const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const ts = require('typescript');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../src/backend/services/hr.service.ts'), 'utf8');
const start = source.indexOf('async function syncPayslipLedger(');
const end = source.indexOf('async function payFigures(', start);
assert.ok(start >= 0 && end > start);
const compiled = ts.transpileModule(source.slice(start, end), {
  compilerOptions: { target: ts.ScriptTarget.ES2020 },
}).outputText;

function harness(failPosting = false) {
  const calls = [];
  const context = vm.createContext({
    accountingService: {
      removeBySource: async (...args) => calls.push({ removed: args }),
      ensureAccount: async account => account,
      postLinkedJournal: async journal => {
        if (failPosting) throw new Error('Posting failed');
        calls.push({ journal });
      },
    },
    employeeOf: async () => ({ firstName: 'Test', lastName: 'Employee' }),
  });
  vm.runInContext(compiled, context);
  return { calls, sync: context.syncPayslipLedger };
}

const slip = { _id: 'test-id', teacherId: 'employee', month: '2026-11', basic: 1000,
  allowances: 100, deductions: 100, incomeTax: 0, net: 1000, status: 'paid' };

test('paid salary posts a balanced journal without first deleting its existing journal', async () => {
  const { calls, sync } = harness();
  await sync(slip);
  assert.equal(calls.length, 1);
  const lines = calls[0].journal.lines;
  assert.equal(lines.reduce((total, line) => total + line.debit - line.credit, 0), 0);
});

test('fully deducted salary still recognises expense and liability when net pay is zero', async () => {
  const { calls, sync } = harness();
  await sync({ ...slip, deductions: 1100, net: 0 });
  assert.equal(calls.length, 1);
  const lines = calls[0].journal.lines;
  assert.equal(lines[0].debit, 1100);
  assert.equal(lines[3].credit, 1100);
});

test('failed repost does not delete the previous journal before validation', async () => {
  const { calls, sync } = harness(true);
  await assert.rejects(sync(slip), /Posting failed/);
  assert.equal(calls.length, 0);
});

test('unpaid slips retain existing removal behavior', async () => {
  const { calls, sync } = harness();
  await sync({ ...slip, status: 'draft' });
  assert.equal(calls[0].removed[0], 'payslip');
});
