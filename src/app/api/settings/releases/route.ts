import { NextResponse } from "next/server";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { requireAuth } from "@/backend/lib/http";
import releases from "@/backend/data/releases.json";

export const dynamic = "force-dynamic";

function installedVersion() {
  const fromEnv = process.env.SCHOOL_VERSION?.trim();
  if (fromEnv) return fromEnv;
  try {
    const file = join(process.cwd(), "version.txt");
    return existsSync(file) ? String(readFileSync(file, "utf8")).trim() : "";
  } catch {
    return "";
  }
}

export async function GET() {
  const { error } = await requireAuth(["admin"]);
  if (error) return error;
  const version = installedVersion() || "development";
  return NextResponse.json({
    installedVersion: version,
    latestVersion: releases[0]?.version || null,
    releases,
  });
}
