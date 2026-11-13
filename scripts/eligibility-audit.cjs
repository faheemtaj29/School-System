// Run against the isolated local audit app, never production.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const fs = require('node:fs');
const path = require('node:path');
let cookie = '';
const results = [];
async function api(route, method = 'GET', body, expected = 200) {
  const response = await fetch('http://127.0.0.1:3127/api/' + route, {
    method, headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(120000),
  });
  if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
  const result = await response.json();
  assert.equal(response.status, expected, JSON.stringify(result));
  return result;
}
async function check(name, fn) {
  try { await fn(); results.push({ name, result: 'PASS' }); }
  catch (error) { results.push({ name, result: 'FAIL', evidence: error.message }); throw error; }
  console.log('PASS: ' + name);
}
async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27018/school_system_audit_20261110?replicaSet=schoolAudit');
  const credentials = { email: 'audit@example.test', password: 'Audit-Only-2026!' };
  await api('auth/login', 'POST', credentials);
  const cls = (await api('classes', 'POST', { name: `Eligibility ${Date.now()}`, section: 'A', academicYear: '2026' }, 201)).class;
  const create = async firstName => (await api('students', 'POST', { firstName, lastName: 'Eligibility', classId: cls._id }, 201)).student;
  const student = await create('Lifecycle');
  const active = await create('Active');
  const row = { studentId: student._id, status: 'absent', note: 'Original history' };
  const activeRow = { studentId: active._id, status: 'present' };
  const sheet = { classId: cls._id, date: '2026-11-01', records: [row, activeRow] };
  const bulk = { kind: 'bulk', classId: cls._id, billingMonth: '2026-12', dueDate: '2026-12-15', lines: [{ head: 'Tuition', amount: 100 }] };
  const lifecycle = async (action, classId) => api(`students/${student._id}`, 'PUT', {
    kind: 'lifecycle', action, classId, reason: 'Eligibility integration test', effectiveDate: '2026-11-11', requestId: randomUUID(),
  });
  await api('attendance', 'POST', sheet, 201);
  const fee = (await api('fees', 'POST', { studentId: student._id, dueDate: '2026-11-15', lines: bulk.lines }, 201)).fee;
  await lifecycle('strike-off');
  await check('Inactive student rejected on new attendance sheet', async () => {
    await api('attendance', 'POST', { ...sheet, date: '2026-11-02' }, 400);
  });
  await check('Inactive historical status and note cannot be overwritten', async () => {
    await api('attendance', 'POST', { ...sheet, records: [{ ...row, status: 'present' }] }, 409);
    await api('attendance', 'POST', { ...sheet, records: [{ ...row, note: 'changed' }] }, 409);
  });
  await check('Saving active roster preserves omitted inactive history in MongoDB', async () => {
    await api('attendance', 'POST', { ...sheet, records: [activeRow] }, 201);
    const stored = await mongoose.connection.db.collection('attendances').findOne({ classId: new mongoose.Types.ObjectId(cls._id), date: new Date('2026-11-01') });
    assert.equal(stored.records.length, 2);
    assert.equal(stored.records.find(r => String(r.studentId) === student._id).note, row.note);
  });
  await check('Monthly bulk fee excludes inactive student and retains old dues', async () => {
    assert.equal((await api('fees', 'POST', bulk, 201)).created, 1);
    const fees = (await api(`fees?studentId=${student._id}`)).fees;
    assert.ok(fees.some(f => f._id === fee._id));
    assert.ok(!fees.some(f => f.billingMonth === bulk.billingMonth));
  });
  await lifecycle('readmit');
  await check('Readmitted same student becomes eligible without repeat monthly bills', async () => {
    await api('attendance', 'POST', { ...sheet, date: '2026-11-02' }, 201);
    assert.equal((await api('fees', 'POST', bulk, 201)).created, 1);
    assert.equal((await api('fees', 'POST', bulk, 201)).created, 0);
    assert.equal(await mongoose.connection.db.collection('fees').countDocuments({ studentId: new mongoose.Types.ObjectId(student._id), billingMonth: bulk.billingMonth }), 1);
  });
  await check('Duplicate attendance row rejected', async () => {
    await api('attendance', 'POST', { ...sheet, records: [row, row] }, 400);
  });
  const nextClass = (await api('classes', 'POST', { name: `Transferred ${Date.now()}`, section: 'A', academicYear: '2026' }, 201)).class;
  await lifecycle('strike-off'); await lifecycle('readmit', nextClass._id);
  await check('Transferred student historical rows preserved; new old-class rows rejected', async () => {
    await api('attendance', 'POST', { ...sheet, records: [activeRow] }, 201);
    await api('attendance', 'POST', { ...sheet, date: '2026-11-03' }, 400);
    await api('attendance', 'POST', { classId: nextClass._id, date: '2026-11-03', records: [row] }, 201);
  });
  await check('History and fees survive logout and fresh login', async () => {
    await api('auth/logout', 'POST'); cookie = '';
    await api('auth/login', 'POST', credentials);
    const saved = (await api(`attendance?classId=${cls._id}&date=${sheet.date}`)).attendance[0];
    assert.equal(saved.records.find(r => r.studentId._id === student._id).note, row.note);
    assert.ok((await api(`fees?studentId=${student._id}`)).fees.some(f => f._id === fee._id));
  });
  console.log(JSON.stringify({ classId: cls._id, studentId: student._id, nextClassId: nextClass._id }));
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  fs.writeFileSync(process.argv[2] || path.resolve(process.cwd(), 'eligibility-test-results.json'), JSON.stringify(results, null, 2));
  await mongoose.disconnect();
});
