import { NextRequest } from "next/server";
import { libraryService } from "@/backend/services/library.service";
import { jsonOk, jsonError, fromServiceError, requireAuth } from "@/backend/lib/http";
import { Types } from "mongoose";

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || undefined;
    const bookId = searchParams.get("bookId") || undefined;
    if (searchParams.get("action") === "syncOverdue") {
      const count = await libraryService.syncOverdue();
      return jsonOk({ updated: count });
    }
    return jsonOk(await libraryService.listLoans({ status, bookId }));
  } catch (e) { return fromServiceError(e); }
}

export async function POST(req: NextRequest) {
  const { error } = await requireAuth(["admin", "staff", "teacher"]);
  if (error) return error;
  try {
    const body = await req.json();
    const { bookId, borrowerType, borrowerId, dueAt, notes } = body;
    if (typeof bookId !== "string" || !Types.ObjectId.isValid(bookId)) return jsonError("A valid book is required", 400);
    if (typeof borrowerId !== "string" || !borrowerId) return jsonError("Select a borrower", 400);
    const type = borrowerType || "student";
    if (type !== "student" && type !== "teacher" && type !== "staff") return jsonError("Invalid borrower type", 400);
    if (typeof dueAt !== "string" || !dueAt) return jsonError("Due date required", 400);
    return jsonOk(await libraryService.issue(bookId, { borrowerType: type, borrowerId, dueAt, notes }), 201);
  } catch (e) { return fromServiceError(e); }
}
