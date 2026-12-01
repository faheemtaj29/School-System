import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import mongoose from "mongoose";

const { MongoClient, BSON } = mongoose.mongo;
const bsonOptions = { promoteValues: false, promoteLongs: false, promoteBuffers: false };
const decode = (bytes) => BSON.deserialize(bytes, bsonOptions);
const hash = (bytes) => bytes && createHash("sha256").update(bytes).digest("hex");
const equivalent = (left, right) => hash(left) === hash(right);

export function decide(base, local, online) {
  if (equivalent(local, online)) return "agree";
  if (!base) return local && online ? "conflict" : local ? "local" : "online";
  // A previously deleted ID can only be restored by explicit agreement.
  if (!base.body) return "conflict";
  if (equivalent(base.body, local)) return "online";
  if (equivalent(base.body, online)) return "local";
  return "conflict";
}

function documentId(bytes) {
  const { _id } = decode(bytes);
  if (typeof _id === "string") return `string:${_id}`;
  if (_id?._bsontype === "ObjectId") return `object:${_id.toHexString()}`;
  throw new Error("Only string and ObjectId document IDs can be synchronized.");
}

function nativeId(key) {
  return key.startsWith("string:") ? key.slice(7) : new BSON.ObjectId(key.slice(7));
}

function openState(path) {
  const state = new DatabaseSync(path);
  // A closed state file is self-contained for backup.
  state.exec(`
    PRAGMA journal_mode = DELETE;
    PRAGMA synchronous = FULL;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS collections (
      name TEXT PRIMARY KEY, local_identity TEXT NOT NULL, online_identity TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS baseline (
      name TEXT NOT NULL, id TEXT NOT NULL, body BLOB, before_delete BLOB,
      PRIMARY KEY (name, id)
    );
    CREATE TABLE IF NOT EXISTS conflicts (
      name TEXT NOT NULL, id TEXT NOT NULL, fingerprint TEXT NOT NULL, reason TEXT NOT NULL,
      base BLOB, local BLOB, online BLOB, detected TEXT NOT NULL, resolved TEXT,
      PRIMARY KEY (name, id, fingerprint)
    );
    CREATE TEMP TABLE IF NOT EXISTS scanned (
      id TEXT PRIMARY KEY, local BLOB, online BLOB
    );
  `);
  return state;
}

function scalarOrder(value) {
  if (Array.isArray(value)) return value.map(scalarOrder);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, scalarOrder(value[key])]));
}

async function checkCollections(state, name, local, online) {
  async function describe(db) {
    const [info] = await db.listCollections({ name }).toArray();
    if (info?.type !== "collection" || !info.info?.uuid || info.options?.capped || info.options?.encryptedFields) {
      throw new Error(`${name} must be an ordinary existing collection on both databases.`);
    }
    const indexes = await db.collection(name).indexes();
    const settings = (index) => {
      const options = Object.fromEntries(Object.entries(index).filter(([key]) => !["key", "name", "v", "ns"].includes(key)));
      return JSON.stringify([Object.entries(index.key), scalarOrder(options)]);
    };
    return {
      identity: `${db.databaseName}:${info.info.uuid.toString("hex")}`,
      rules: JSON.stringify([scalarOrder(info.options), indexes.map(settings).sort()]),
    };
  }
  const [left, right] = await Promise.all([describe(local), describe(online)]);
  if (left.identity === right.identity) throw new Error("The two sync endpoints point to the same collection.");
  if (left.rules !== right.rules) throw new Error(`${name} has different collection rules or indexes on the two endpoints.`);
  const previous = state.prepare("SELECT * FROM collections WHERE name = ?").get(name);
  if (!previous) {
    state.prepare("INSERT INTO collections VALUES (?, ?, ?)").run(name, left.identity, right.identity);
  } else if (previous.local_identity !== left.identity || previous.online_identity !== right.identity) {
    throw new Error(`${name} was replaced, dropped/restored, or points to a different database. Sync stopped for this collection.`);
  }
}

async function scan(state, collection, side) {
  const write = state.prepare(`INSERT INTO scanned (id, ${side}) VALUES (?, ?)
    ON CONFLICT(id) DO UPDATE SET ${side} = excluded.${side}`);
  const cursor = collection.find({}, { raw: true, readConcern: { level: "majority" }, batchSize: 100 });
  for await (const bytes of cursor) write.run(documentId(bytes), bytes);
}

const readDocument = (collection, id, session) => collection.findOne({ _id: id }, {
  raw: true,
  session,
  ...(session ? {} : { readConcern: { level: "majority" } }),
});

async function transfer(source, destination, client, id, desired, observed) {
  if (!equivalent(await readDocument(source, id), desired)) return false;
  const session = client.startSession();
  try {
    return await session.withTransaction(async () => {
      if (!equivalent(await readDocument(destination, id, session), observed)) return false;
      if (!desired) await destination.deleteOne({ _id: id }, { session });
      else if (observed) await destination.replaceOne({ _id: id }, decode(desired), { session });
      else await destination.insertOne(decode(desired), { session });
      return true;
    }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" }, timeoutMS: 15_000 });
  } finally {
    await session.endSession();
  }
}

async function synchronize(state, name, localDatabase, onlineDatabase, localClient, onlineClient, deleteLimit) {
  await checkCollections(state, name, localDatabase, onlineDatabase);
  const local = localDatabase.collection(name);
  const online = onlineDatabase.collection(name);
  state.exec("DELETE FROM scanned");
  await scan(state, local, "local");
  await scan(state, online, "online");

  const count = state.prepare(`SELECT count(*) AS total FROM baseline b LEFT JOIN scanned s ON b.id = s.id
    WHERE b.name = ? AND b.body IS NOT NULL AND (s.local IS NULL OR s.online IS NULL)`).get(name).total;
  if (count > deleteLimit) throw new Error(`${name}: ${count} missing records exceed the configured deletion limit (${deleteLimit}).`);

  const page = state.prepare(`SELECT k.id, s.local, s.online, b.body, b.before_delete, b.id AS known
    FROM (SELECT id FROM scanned UNION SELECT id FROM baseline WHERE name = ?) k
    LEFT JOIN scanned s ON k.id = s.id
    LEFT JOIN baseline b ON k.id = b.id AND b.name = ?
    WHERE k.id > ? ORDER BY k.id LIMIT 32`);
  const advance = state.prepare(`INSERT INTO baseline VALUES (?, ?, ?, ?)
    ON CONFLICT(name, id) DO UPDATE SET body = excluded.body, before_delete = excluded.before_delete`);
  const conflict = state.prepare(`INSERT INTO conflicts VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)
    ON CONFLICT(name, id, fingerprint) DO UPDATE SET resolved = NULL`);
  const resolve = state.prepare("UPDATE conflicts SET resolved = ? WHERE name = ? AND id = ? AND resolved IS NULL");
  const counts = { transferred: 0, conflicts: 0 };
  let after = "";
  while (true) {
    const rows = page.all(name, name, after);
    if (!rows.length) return counts;
    for (const row of rows) {
      after = row.id;
      const base = row.known ? row : null;
      const choice = decide(base, row.local, row.online);
      let body = row.local;
      if (choice !== "agree") {
        let reason = "both-sides-changed";
        if (choice !== "conflict") {
          const outward = choice === "local";
          body = outward ? row.local : row.online;
          try {
            const changed = await transfer(
              outward ? local : online, outward ? online : local, outward ? onlineClient : localClient,
              nativeId(row.id), body, outward ? row.online : row.local,
            );
            if (!changed) continue;
            counts.transferred++;
            reason = "";
          } catch (error) {
            if (![11000, 121, 66].includes(error.code)) throw error;
            reason = `destination-rejected-${error.code}`;
          }
        }
        if (reason) {
          const fingerprint = `${reason}:${hash(row.body)}:${hash(row.local)}:${hash(row.online)}`;
          conflict.run(name, row.id, fingerprint, reason, row.body, row.local, row.online, new Date().toISOString());
          counts.conflicts++;
          continue;
        }
      }
      if (!base || !equivalent(base.body, body)) advance.run(name, row.id, body, body ? null : row.body || row.before_delete);
      resolve.run(new Date().toISOString(), name, row.id);
    }
  }
}

export async function runSync(localUri, config, statePath) {
  const names = config.collections;
  if (!Array.isArray(names) || !names.length || new Set(names).size !== names.length ||
    names.some((name) => typeof name !== "string" || !/^[a-z][a-z0-9_]*$/i.test(name) || /^system|^_/.test(name))) {
    throw new Error("Configure an explicit list of ordinary application collections.");
  }
  const deleteLimit = config.deleteLimit ?? 20;
  if (!Number.isSafeInteger(deleteLimit) || deleteLimit < 1) throw new Error("Invalid deletion limit.");
  if (typeof config.onlineUri !== "string" || !/^mongodb(?:\+srv)?:\/\/[^/]+\/[^/?]+/i.test(config.onlineUri)) {
    throw new Error("Online URI must name a database.");
  }
  const query = new URLSearchParams(config.onlineUri.split("?")[1]);
  for (const [key, value] of query) {
    if (/^(tlsInsecure|tlsAllowInvalidCertificates|tlsAllowInvalidHostnames|tlsDisableCertificateRevocationCheck|tlsDisableOCSPEndpointCheck)$/i.test(key) ||
      (/^(tls|ssl)$/i.test(key) && value !== "true")) {
      throw new Error("Online MongoDB must use verified TLS.");
    }
  }
  const options = {
    serverSelectionTimeoutMS: 6000, connectTimeoutMS: 4000, socketTimeoutMS: 15000, maxPoolSize: 3,
  };
  const local = new MongoClient(localUri, options);
  const online = new MongoClient(config.onlineUri, { ...options, tls: true });
  const state = openState(statePath);
  try {
    await Promise.all([local.connect(), online.connect()]);
    const errors = [];
    for (const name of names) {
      try {
        const result = await synchronize(state, name, local.db(), online.db(), local, online, deleteLimit);
        if (result.transferred || result.conflicts) console.log(`${name}: ${result.transferred} transferred, ${result.conflicts} conflicts.`);
      } catch (error) {
        if (error.name !== "Error") throw error;
        errors.push(error.message);
      }
    }
    if (errors.length) throw new Error(errors.join(" "));
  } finally {
    state.close();
    await Promise.allSettled([local.close(), online.close()]);
  }
}

function showConflicts(statePath, includeDocuments) {
  const state = openState(statePath);
  try {
    for (const row of state.prepare("SELECT * FROM conflicts WHERE resolved IS NULL ORDER BY detected").iterate()) {
      const { base, local, online, ...record } = row;
      if (includeDocuments) {
        for (const [side, bytes] of Object.entries({ base, local, online })) {
          record[side] = bytes ? BSON.EJSON.serialize(decode(bytes), { relaxed: false }) : null;
        }
      }
      console.log(JSON.stringify(record));
    }
  } finally { state.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [configPath, statePath, action] = process.argv.slice(2);
  try {
    if (action === "conflicts" || action === "conflict-documents") showConflicts(statePath, action === "conflict-documents");
    else await runSync(process.env.MONGODB_URI, JSON.parse(readFileSync(configPath, "utf8").replace(/^\uFEFF/, "")), statePath);
  } catch (error) {
    // Driver exceptions can contain topology or document details; never log those or connection strings.
    console.error(`Sync deferred: ${error.name === "Error" ? error.message : `${error.name}${error.code ? ` (${error.code})` : ""}`}`);
    process.exitCode = 1;
  }
}
