/**
 * Shared HTTP helpers for API controllers.
 */
import { NextResponse } from "next/server";
import { getSession } from "@/backend/lib/cookies";
import { ServiceError, statusForCode, type SessionUser } from "@/backend/types";
import { liveAccess } from "@/backend/services/accessRole.service";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function fromServiceError(error: unknown) {
  if (error instanceof ServiceError) {
    return jsonError(error.message, error.status || statusForCode(error.code));
  }
  console.error(error);
  const message = error instanceof Error ? error.message : "";
  if (message.includes("duplicate") || message.includes("E11000")) {
    return jsonError("Record already exists", 409);
  }
  return jsonError("An unexpected server error occurred.", 500);
}

export async function requireAuth(roles?: SessionUser["role"][], permission?: string) {
  const cookieSession = await getSession();
  const session = cookieSession ? await liveAccess(cookieSession) : null;
  if (!session) {
    return { session: null as SessionUser | null, error: jsonError("Unauthorized", 401) };
  }
  if (session.accessRoleKey) {
    if (!permission || !session.permissions?.includes(permission)) {
      return { session: null as SessionUser | null, error: jsonError("Forbidden", 403) };
    }
  } else if (roles && !roles.includes(session.role)) {
    return { session: null as SessionUser | null, error: jsonError("Forbidden", 403) };
  }
  return { session, error: null };
}

/** Parse Zod result or return first error message. */
export function firstZodError(issues: { message: string; path?: PropertyKey[] }[]) {
  const issue = issues[0];
  if (!issue) return "Invalid input";
  const path = issue.path?.map(String).join(".");
  if (path && /^(Invalid|Too (small|big))/.test(issue.message)) {
    return `${path}: ${issue.message}`;
  }
  return issue.message;
}

export function parseOptionalDate(value?: string | null) {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}
