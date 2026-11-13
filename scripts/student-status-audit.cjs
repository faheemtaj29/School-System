// Synthetic fixtures only: isolated audit app and database, never live records.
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
  const data = await response.json();
  assert.equal(response.status, expected, JSON.stringify(data));
  return data;
}
async function check(name, fn) {
  try { await fn(); results.push({ name, result: 'PASS' }); }
  catch (error) { results.push({ name, result: 'FAIL', evidence: error.message }); throw error; }
  console.log('PASS: ' + name);
}
async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27018/school_system_audit_20261110?replicaSet=schoolAudit', { serverSelectionTimeoutMS: 5000 });
  const credentials = { email: 'audit@example.test', password: 'Audit-Only-2026!' };
  await api('auth/login', 'POST', credentials);
  const cls = (await api('classes', 'POST', { name: `Status Guard ${Date.now()}`, section: 'A', academicYear: '2026' }, 201)).class;
  const details = { firstName: 'Status Guard', lastName: 'Test', classId: cls._id };
  const student = (await api('students', 'POST', details, 201)).student;
  const route = `students/${student._id}`;
  const oid = new mongoose.Types.ObjectId(student._id);
  const collection = mongoose.connection.db.collection('students');
  const action = kind => ({ kind: 'lifecycle', action: kind, reason: 'Status guard verification', effectiveDate: '2026-11-11', requestId: randomUUID() });
  await check('Generic edit cannot strike off or graduate active student', async () => {
    await api(route, 'PUT', { ...details, status: 'inactive' }, 409);
    await api(route, 'PUT', { ...details, status: 'graduated' }, 409);
    assert.equal((await collection.findOne({ _id: oid })).status, 'active');
  });
  await api(route, 'PUT', action('strike-off'));
  await check('Omitted status preserves inactive enrollment while updating details', async () => {
    const saved = (await api(route, 'PUT', { ...details, phone: '000-test' })).student;
    assert.equal(saved.status, 'inactive'); assert.equal(saved.phone, '000-test');
    assert.equal((await collection.findOne({ _id: oid })).status, 'inactive');
  });
  await check('Stale active form cannot readmit an inactive student', async () => {
    await api(route, 'PUT', { ...details, status: 'active', firstName: 'Must not save' }, 409);
    assert.equal((await api(route)).student.firstName, details.firstName);
  });
  await check('Unchanged explicit inactive status permits ordinary edit', async () => {
    assert.equal((await api(route, 'PUT', { ...details, status: 'inactive', phone: '001-test' })).student.status, 'inactive');
  });
  const teacherEmail = `status-teacher-${Date.now()}@example.test`;
  const user = await mongoose.connection.db.collection('users').insertOne({ name: 'Status Test Teacher', email: teacherEmail, password: await require('bcryptjs').hash(credentials.password, 12), role: 'teacher', isActive: true });
  await api('teachers', 'POST', { firstName: 'Status', lastName: 'Teacher', email: teacherEmail, classes: [cls._id] }, 201);
  await api('auth/login', 'POST', { email: teacherEmail, password: credentials.password });
  await check('Assigned teacher can edit details but cannot bypass lifecycle permission', async () => {
    assert.equal((await api(route, 'PUT', { ...details, phone: '002-test' })).student.status, 'inactive');
    await api(route, 'PUT', { ...details, status: 'active' }, 409);
    await api(route, 'PUT', action('readmit'), 403);
    assert.ok(user.insertedId);
  });
  await api('auth/login', 'POST', credentials);
  await check('Dedicated readmission preserves identity and records exactly one event', async () => {
    const restored = (await api(route, 'PUT', action('readmit'))).student;
    assert.equal(restored._id, student._id); assert.equal(restored.admissionNo, student.admissionNo);
    const history = (await api(route + '/history')).history;
    assert.equal(history.filter(h => h.snapshot?.reason === 'Status guard verification' && h.snapshot?.after?.status === 'active').length, 1);
  });
  await check('Old inactive form cannot undo readmission', async () => {
    await api(route, 'PUT', { ...details, status: 'inactive' }, 409);
    assert.equal((await api(route)).student.status, 'active');
  });
  const graduate = (await api('students', 'POST', { ...details, firstName: 'Legacy Graduate', status: 'graduated' }, 201)).student;
  await check('Legacy graduate details edit does not reactivate record', async () => {
    assert.equal((await api(`students/${graduate._id}`, 'PUT', { ...details, firstName: 'Legacy Graduate', phone: '003-test' })).student.status, 'graduated');
  });
  await check('Enrollment status and updated details survive new login', async () => {
    await api('auth/logout', 'POST'); cookie = '';
    await api('auth/login', 'POST', credentials);
    const saved = (await api(route)).student;
    assert.equal(saved.status, 'active'); assert.equal(saved.phone, '002-test');
  });
  console.log(JSON.stringify({ studentId: student._id, classId: cls._id }));
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  fs.writeFileSync(process.argv[2] || path.resolve(process.cwd(), 'student-status-test-results.json'), JSON.stringify(results, null, 2));
  await mongoose.disconnect();
});
