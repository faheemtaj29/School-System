#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/** Read-only reconciliation for the Student Foundation backfill. */
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

function loadEnvLocal(rootDir) {
  const envPath = path.join(rootDir, ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const at = line.indexOf("=");
    if (!line || line.trim().startsWith("#") || at <= 0) continue;
    const name = line.slice(0, at).trim();
    let value = line.slice(at + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (!(name in process.env)) process.env[name] = value;
  }
}

async function main() {
  const root = path.resolve(__dirname, "..", "..");
  loadEnvLocal(root);
  if (!process.env.MONGODB_URI) throw new Error("Missing MONGODB_URI.");
  await mongoose.connect(process.env.MONGODB_URI, { bufferCommands: false });
  const db = mongoose.connection.db;
  const students = await db.collection("students").countDocuments({});
  const studentsWithClass = await db.collection("students").countDocuments({ classId: { $exists: true, $ne: null } });
  const enrollments = await db.collection("studentenrollments").countDocuments({ isCurrent: true });
  const guardians = await db.collection("guardians").countDocuments({});
  const guardianLinks = await db.collection("studentguardians").countDocuments({});
  const orphanEnrollments = await db.collection("studentenrollments").aggregate([
    { $lookup: { from: "students", localField: "studentId", foreignField: "_id", as: "student" } },
    { $match: { student: { $eq: [] } } },
    { $count: "count" },
  ]).toArray();
  const result = {
    students,
    studentsWithClass,
    activeEnrollments: enrollments,
    guardianProfiles: guardians,
    guardianLinks,
    orphanEnrollments: orphanEnrollments[0]?.count || 0,
    enrollmentCoverageOk: enrollments === studentsWithClass,
  };
  console.log(JSON.stringify(result, null, 2));
  await mongoose.disconnect();
  if (!result.enrollmentCoverageOk || result.orphanEnrollments) process.exitCode = 2;
}

main().catch(async (error) => {
  console.error(error.message || error);
  try { await mongoose.disconnect(); } catch { /* ignore */ }
  process.exit(1);
});
