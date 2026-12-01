import { NextResponse } from "next/server";
import { dbConnect } from "@/backend/config/database";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

/**
 * Health check used by the Windows updater to confirm a release started and can
 * reach its database. Requires the per-installation SCHOOL_HEALTH_KEY header; the
 * version returned is the one the server is currently running.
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
    return NextResponse.json({ version: process.env.SCHOOL_RELEASE_VERSION || "development" });
  } catch {
    return new Response(null, { status: 503 });
  }
}
