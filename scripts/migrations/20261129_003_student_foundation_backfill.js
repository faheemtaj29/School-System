/*
 * Student normalization, Phase 1.
 *
 * Additive and idempotent: creates Campus, StudentEnrollment, Guardian and
 * StudentGuardian records without deleting or updating legacy Student data.
 */
const { ObjectId } = require("mongodb");

exports.id = "20261129_003_student_foundation_backfill";
exports.description = "Backfill Campus, StudentEnrollment, Guardian and StudentGuardian from legacy settings and students";
exports.enabled = false;

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

function upper(value, fallback = "") {
  return text(value).toUpperCase() || fallback;
}

async function ensureIndexes(db) {
  await Promise.all([
    db.collection("campuses").createIndex({ institutionCode: 1, code: 1 }, { unique: true }),
    db.collection("campuses").createIndex({ institutionCode: 1, legacyBranchCode: 1 }, { unique: true, partialFilterExpression: { legacyBranchCode: { $type: "string" } } }),
    db.collection("studentenrollments").createIndex(
      { studentId: 1, academicSessionId: 1 },
      { unique: true, partialFilterExpression: { isCurrent: true } }
    ),
    db.collection("studentenrollments").createIndex({ institutionCode: 1, campusId: 1, academicSessionId: 1, classId: 1, status: 1 }),
    db.collection("guardians").createIndex({ institutionCode: 1, cnic: 1 }, { unique: true, partialFilterExpression: { cnic: { $type: "string", $gt: "" } } }),
    db.collection("guardians").createIndex({ institutionCode: 1, legacyStudentId: 1 }, { unique: true, partialFilterExpression: { legacyStudentId: { $type: "objectId" } } }),
    db.collection("guardians").createIndex({ institutionCode: 1, phone: 1 }),
    db.collection("studentguardians").createIndex({ studentId: 1, guardianId: 1 }, { unique: true }),
    db.collection("studentguardians").createIndex({ studentId: 1, isPrimaryContact: 1 }),
    db.collection("studentdocuments").createIndex({ studentId: 1, documentType: 1, status: 1 }),
    db.collection("studentdocuments").createIndex({ institutionCode: 1, expiresOn: 1 }),
  ]);
}

async function findOrCreateSession(db, academicYear, institutionCode, now) {
  const requested = text(academicYear) || "Legacy Session";
  const existing = await db.collection("academicsessions").findOne({
    $or: [{ code: upper(requested) }, { name: requested }],
  });
  if (existing) return existing;

  const document = {
    _id: new ObjectId(),
    name: requested,
    code: upper(requested).replace(/\s+/g, "-").slice(0, 50) || "LEGACY",
    institutionCode,
    status: "draft",
    notes: "Created by Student Foundation backfill; legacy data remains unchanged.",
    createdAt: now,
    updatedAt: now,
  };
  await db.collection("academicsessions").insertOne(document);
  return document;
}

async function getCampus(db, campuses, branchCode, institutionCode, now) {
  const normalized = upper(branchCode, "MAIN");
  if (campuses.has(normalized)) return campuses.get(normalized);

  const result = await db.collection("campuses").findOneAndUpdate(
    { institutionCode, code: normalized },
    {
      $setOnInsert: {
        _id: new ObjectId(),
        institutionCode,
        code: normalized,
        name: normalized === "MAIN" ? "Main Campus" : normalized,
        legacyBranchCode: normalized,
        isActive: true,
        createdAt: now,
      },
      $set: { updatedAt: now },
    },
    { upsert: true, returnDocument: "after" }
  );
  campuses.set(normalized, result);
  return result;
}

async function findOrCreateGuardian(db, student, institutionCode, now) {
  const name = text(student.parentName);
  const phone = text(student.parentPhone);
  const email = text(student.parentEmail).toLowerCase();
  if (!name && !phone && !email) return null;

  // Contact details do not prove identity. Keep one source-linked profile per
  // student until a human has reviewed any proposed sibling/guardian merges.
  const lookup = { institutionCode, legacyStudentId: student._id };

  const existing = await db.collection("guardians").findOne(lookup);
  if (existing) return existing;

  const names = name.split(/\s+/).filter(Boolean);
  const document = {
    _id: new ObjectId(),
    legacyStudentId: student._id,
    institutionCode,
    firstName: names.shift() || "Guardian",
    lastName: names.join(" "),
    ...(phone ? { phone } : {}),
    ...(email ? { email } : {}),
    ...(text(student.address) ? { address: text(student.address) } : {}),
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection("guardians").insertOne(document);
  return document;
}

exports.up = async function up(db) {
  // The general runner has no verified-backup or maintenance-window support.
  // Keep this staged migration unavailable there until those gates exist.
  throw new Error("Student backfill is staged only: verified BSON backup, source preflight and reconciliation gates are required before enabling apply.");
};

// Internal implementation, deliberately not exported as an executable entry.
async function stagedBackfill(db) {
  const now = new Date();
  const settings = await db.collection("settings").findOne({});
  const institutionCode = upper(settings?.institutionCode, "MAIN");
  const defaultBranchCode = upper(settings?.defaultBranchCode, "MAIN");
  const campuses = new Map();
  const summary = {
    institutionCode,
    campusesInsertedOrVerified: 0,
    sessionsCreated: 0,
    enrollmentsUpserted: 0,
    guardiansLinked: 0,
    studentsWithoutClass: 0,
    studentsWithoutGuardianData: 0,
  };

  await ensureIndexes(db);

  const configuredBranches = Array.isArray(settings?.branches) ? settings.branches : [];
  const branches = configuredBranches.length ? configuredBranches : [{ code: defaultBranchCode, name: "Main Campus" }];
  for (const branch of branches) {
    const code = upper(branch?.code, defaultBranchCode);
    const campus = await db.collection("campuses").findOneAndUpdate(
      { institutionCode, code },
      {
        $setOnInsert: {
          _id: new ObjectId(),
          institutionCode,
          code,
          name: text(branch?.name) || (code === "MAIN" ? "Main Campus" : code),
          legacyBranchCode: code,
          address: text(branch?.address) || undefined,
          phone: text(branch?.phone) || undefined,
          email: text(branch?.email).toLowerCase() || undefined,
          isActive: true,
          createdAt: now,
        },
        $set: { updatedAt: now },
      },
      { upsert: true, returnDocument: "after" }
    );
    campuses.set(code, campus);
    summary.campusesInsertedOrVerified += 1;
  }

  const knownSessionIds = new Set((await db.collection("academicsessions").find({}).project({ _id: 1 }).toArray()).map((s) => String(s._id)));
  const sessionCache = new Map();
  const classes = await db.collection("classes").find({}).project({ _id: 1, academicYear: 1 }).toArray();
  const classYears = new Map(classes.map((item) => [String(item._id), text(item.academicYear)]));

  const students = db.collection("students").find({});
  for await (const student of students) {
    const branchCode = upper(student.branchCode, defaultBranchCode);
    const campus = await getCampus(db, campuses, branchCode, institutionCode, now);
    const classId = student.classId;

    if (!classId) {
      summary.studentsWithoutClass += 1;
    } else {
      const academicYear = classYears.get(String(classId)) || text(settings?.academicYear) || "Legacy Session";
      if (!sessionCache.has(academicYear)) {
        const before = await db.collection("academicsessions").countDocuments({
          $or: [{ code: upper(academicYear) }, { name: academicYear }],
        });
        const session = await findOrCreateSession(db, academicYear, institutionCode, now);
        if (!before) summary.sessionsCreated += 1;
        sessionCache.set(academicYear, session);
      }
      const session = sessionCache.get(academicYear);
      if (!knownSessionIds.has(String(session._id))) knownSessionIds.add(String(session._id));

      await db.collection("studentenrollments").updateOne(
        { studentId: student._id, academicSessionId: session._id, isCurrent: true },
        {
          $setOnInsert: {
            _id: new ObjectId(),
            studentId: student._id,
            institutionCode,
            campusId: campus._id,
            academicSessionId: session._id,
            classId,
            rollNumber: text(student.rollNumber) || undefined,
            startDate: student.admissionDate || student.createdAt || now,
            status: student.status === "graduated" ? "graduated" : student.status === "inactive" ? "withdrawn" : "active",
            isCurrent: true,
            legacyStudentClassId: String(classId),
            createdAt: now,
          },
          $set: { updatedAt: now },
        },
        { upsert: true }
      );
      summary.enrollmentsUpserted += 1;
    }

    const guardian = await findOrCreateGuardian(db, student, institutionCode, now);
    if (!guardian) {
      summary.studentsWithoutGuardianData += 1;
      continue;
    }

    await db.collection("studentguardians").updateOne(
      { studentId: student._id, guardianId: guardian._id },
      {
        $setOnInsert: {
          _id: new ObjectId(),
          studentId: student._id,
          guardianId: guardian._id,
          relation: "guardian",
          isPrimaryContact: true,
          isFeeResponsible: false,
          isPortalContact: false,
          canCollectStudent: false,
          createdAt: now,
        },
        $set: { updatedAt: now },
      },
      { upsert: true }
    );
    summary.guardiansLinked += 1;
  }

  await db.collection("datamigrationlogs").insertOne({
    migrationId: exports.id,
    module: "student-foundation",
    mode: "additive-backfill",
    summary,
    createdAt: now,
  });
  console.log(`Student foundation backfill complete: ${JSON.stringify(summary)}`);
};
