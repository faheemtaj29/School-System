import { NextResponse } from "next/server";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { dbConnect } from "@/backend/config/database";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

async function pendingMigrations(db: NonNullable<typeof mongoose.connection.db>) {
  // The updater counts this before accepting a release. The id of every
  // migration file is its filename, which the release gate also enforces.
  let files: string[] = [];
  try {
    files = await readdir(path.join(process.cwd(), "migrations"));
  } catch {
    return 0;
  }
  const ids = files
    .filter((name) => /\.(cjs|js)$/.test(name) && name !== "run.js")
    .map((name) => name.replace(/\.(cjs|js)$/, ""));
  if (!ids.length) return 0;
  const applied = await db.collection("_migrations").countDocuments({ id: { $in: ids } });
  return Math.max(0, ids.length - applied);
}

/**
 * Health check used by the Windows updater to confirm a release started, can
 * reach its database, and has no pending schema migrations. Requires the
 * per-installation SCHOOL_HEALTH_KEY header.
 */
export async function GET(req: Request) {
  const key = process.env.SCHOOL_HEALTH_KEY;
  if (!key || req.headers.get("x-school-health") !== key) {
    return new Response(null, { status: 404 });
  }
  try {
    await dbConnect();
    const db = mongoose.connection.db;
    if (!db) return new Response(null, { status: 503 });
    await db.command({ ping: 1 });
    return NextResponse.json({
      version: process.env.SCHOOL_RELEASE_VERSION || "development",
      migrationsPending: await pendingMigrations(db),
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
