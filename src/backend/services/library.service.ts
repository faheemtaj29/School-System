/**
 * Library service — book catalogue + issue/return/overdue management.
 */
import { Types } from "mongoose";
import { dbConnect } from "@/backend/config/database";
import { LibraryBook, LibraryLoan } from "@/backend/models/CampusModules";
import type { ILibraryBook, ILibraryLoan } from "@/backend/models/CampusModules";
import { Student } from "@/backend/models/Student";
import { Teacher } from "@/backend/models/Teacher";
import { Staff } from "@/backend/models/Staff";
import { ServiceError } from "@/backend/types";

export type BookView = {
  _id: string;
  isbn?: string;
  title: string;
  author?: string;
  publisher?: string;
  category: string;
  copies: number;
  available: number;
  barcode?: string;
  location?: string;
  status: ILibraryBook["status"];
};

export type LoanView = {
  _id: string;
  bookId: string;
  bookTitle?: string;
  borrowerType: ILibraryLoan["borrowerType"];
  borrowerId?: string;
  borrowerName: string;
  issuedAt: string;
  dueAt: string;
  returnedAt?: string;
  fine: number;
  status: ILibraryLoan["status"];
  notes?: string;
  overdueDays?: number;
};

export type LibraryStats = {
  totalBooks: number;
  totalCopies: number;
  availableCopies: number;
  activeLoans: number;
  overdueLoans: number;
  totalFines: number;
};

const FINE_PER_DAY = 5; // Rs 5 per overdue day

function bookStatus(available: number, copies: number): ILibraryBook["status"] {
  if (available <= 0) return "unavailable";
  if (copies > 1 && available <= Math.max(1, Math.floor(copies * 0.25))) return "low";
  return "available";
}

function toBookView(doc: Record<string, unknown>): BookView {
  return {
    _id: String(doc._id),
    isbn: doc.isbn as string | undefined,
    title: doc.title as string,
    author: doc.author as string | undefined,
    publisher: doc.publisher as string | undefined,
    category: (doc.category as string) || "General",
    copies: doc.copies as number,
    available: doc.available as number,
    barcode: doc.barcode as string | undefined,
    location: doc.location as string | undefined,
    status: bookStatus(doc.available as number, doc.copies as number),
  };
}

function toLoanView(doc: Record<string, unknown>): LoanView {
  const book = doc.bookId as { _id?: unknown; title?: string } | null;
  const dueAt = new Date(doc.dueAt as string | Date);
  const now = new Date();
  const overdueDays =
    (doc.status === "issued" || doc.status === "overdue") && dueAt < now
      ? Math.floor((now.getTime() - dueAt.getTime()) / 86400000)
      : undefined;
  return {
    _id: String(doc._id),
    bookId: book ? String(book._id || doc.bookId) : String(doc.bookId),
    bookTitle: book?.title,
    borrowerType: doc.borrowerType as ILibraryLoan["borrowerType"],
    borrowerId: doc.borrowerId ? String(doc.borrowerId) : undefined,
    borrowerName: doc.borrowerName as string,
    issuedAt: new Date(doc.issuedAt as string | Date).toISOString(),
    dueAt: dueAt.toISOString(),
    returnedAt: doc.returnedAt ? new Date(doc.returnedAt as string | Date).toISOString() : undefined,
    fine: doc.fine as number,
    status: doc.status as ILibraryLoan["status"],
    notes: doc.notes as string | undefined,
    overdueDays,
  };
}

export const libraryService = {
  // ── Books ──────────────────────────────────────────────────
  async listBooks(q?: string, category?: string): Promise<BookView[]> {
    await dbConnect();
    const filter: Record<string, unknown> = {};
    if (q) filter.$or = [{ title: { $regex: q, $options: "i" } }, { author: { $regex: q, $options: "i" } }, { isbn: { $regex: q, $options: "i" } }];
    if (category) filter.category = category;
    const docs = await LibraryBook.find(filter).sort({ title: 1 }).lean();
    return docs.map(toBookView);
  },

  async getBook(id: string): Promise<BookView | null> {
    await dbConnect();
    const doc = await LibraryBook.findById(id).lean();
    return doc ? toBookView(doc) : null;
  },

  async createBook(data: Partial<ILibraryBook>): Promise<BookView> {
    await dbConnect();
    const copies = data.copies ?? 1;
    if (!Number.isInteger(copies) || copies < 1) throw new ServiceError("VALIDATION", "Copies must be at least 1", 400);
    const doc = await LibraryBook.create({ ...data, copies, available: copies, status: bookStatus(copies, copies) });
    return toBookView(doc.toObject());
  },

  async updateBook(id: string, data: Partial<ILibraryBook>): Promise<BookView> {
    await dbConnect();
    const book = await LibraryBook.findById(id);
    if (!book) throw new ServiceError("NOT_FOUND", "Book not found", 404);
    const copies = data.copies ?? book.copies;
    if (!Number.isInteger(copies) || copies < 1) throw new ServiceError("VALIDATION", "Copies must be at least 1", 400);
    const onLoan = book.copies - book.available;
    if (copies < onLoan) throw new ServiceError("VALIDATION", `${onLoan} copies are on loan — copies cannot be fewer than that`, 400);
    Object.assign(book, data, { copies, available: copies - onLoan, status: bookStatus(copies - onLoan, copies) });
    await book.save();
    return toBookView(book.toObject());
  },

  async deleteBook(id: string): Promise<void> {
    await dbConnect();
    const active = await LibraryLoan.countDocuments({ bookId: id, status: { $in: ["issued", "overdue"] } });
    if (active > 0) throw new ServiceError("CONFLICT", "Book has active loans — return them first", 409);
    await LibraryBook.findByIdAndDelete(id);
  },

  async categories(): Promise<string[]> {
    await dbConnect();
    return LibraryBook.distinct("category");
  },

  // ── Loans ──────────────────────────────────────────────────
  async listLoans(filter?: { status?: string; bookId?: string }): Promise<LoanView[]> {
    await dbConnect();
    const q: Record<string, unknown> = {};
    if (filter?.status) q.status = filter.status;
    if (filter?.bookId) q.bookId = new Types.ObjectId(filter.bookId);
    const docs = await LibraryLoan.find(q)
      .populate("bookId", "title")
      .sort({ issuedAt: -1 })
      .limit(200)
      .lean();
    return docs.map(toLoanView);
  },

  async issue(bookId: string, input: { borrowerType: ILibraryLoan["borrowerType"]; borrowerId: string; borrowerName?: string; dueAt: string; notes?: string }): Promise<LoanView> {
    await dbConnect();
    if (!Types.ObjectId.isValid(input.borrowerId)) {
      throw new ServiceError("VALIDATION", "Select a valid active borrower", 400);
    }
    const borrowerId = new Types.ObjectId(input.borrowerId);
    const borrower = input.borrowerType === "student"
      ? await Student.findOne({ _id: borrowerId, status: "active" }).select("firstName lastName").lean()
      : input.borrowerType === "teacher"
        ? await Teacher.findOne({ _id: borrowerId, status: "active" }).select("firstName lastName").lean()
        : input.borrowerType === "staff"
          ? await Staff.findOne({ _id: borrowerId, status: "active" }).select("firstName lastName").lean()
          : null;
    if (!borrower) throw new ServiceError("VALIDATION", "Selected borrower is missing, inactive, or does not match the selected type", 400);
    const borrowerName = `${borrower.firstName} ${borrower.lastName}`.trim();
    if (!borrowerName) throw new ServiceError("VALIDATION", "Selected borrower has no name", 400);
    const dueAt = new Date(input.dueAt);
    if (!input.dueAt || Number.isNaN(dueAt.getTime())) {
      throw new ServiceError("VALIDATION", "A valid due date is required", 400);
    }
    if (!Types.ObjectId.isValid(bookId)) throw new ServiceError("VALIDATION", "Select a valid book", 400);
    const bookObjectId = new Types.ObjectId(bookId);
    const exists = await LibraryBook.exists({ _id: bookObjectId });
    if (!exists) throw new ServiceError("NOT_FOUND", "Book not found", 404);
    const reservedBook = await LibraryBook.findOneAndUpdate(
      { _id: bookObjectId, available: { $gte: 1 } },
      { $inc: { available: -1 } },
      { returnDocument: "after" }
    ).lean();
    if (!reservedBook) throw new ServiceError("CONFLICT", "No copies available", 409);
    await LibraryBook.updateOne(
      { _id: bookObjectId, available: reservedBook.available, copies: reservedBook.copies },
      { $set: { status: bookStatus(reservedBook.available, reservedBook.copies) } }
    );
    let loan;
    try {
      loan = await LibraryLoan.create({
        bookId: bookObjectId,
        borrowerType: input.borrowerType,
        borrowerId,
        borrowerName,
        issuedAt: new Date(),
        dueAt,
        fine: 0,
        status: "issued",
        notes: input.notes,
      });
    } catch (error) {
      const restored = await LibraryBook.findOneAndUpdate(
        { _id: bookObjectId, available: { $lt: reservedBook.copies } },
        { $inc: { available: 1 } },
        { returnDocument: "after" }
      ).lean();
      if (restored) {
        await LibraryBook.updateOne(
          { _id: bookObjectId, available: restored.available, copies: restored.copies },
          { $set: { status: bookStatus(restored.available, restored.copies) } }
        );
      }
      throw error;
    }
    const populated = await LibraryLoan.findById(loan._id).populate("bookId", "title").lean();
    return toLoanView(populated!);
  },

  async returnBook(loanId: string, fine?: number): Promise<LoanView> {
    await dbConnect();
    if (fine !== undefined && (!Number.isFinite(fine) || fine < 0)) {
      throw new ServiceError("VALIDATION", "Fine must be zero or a positive amount", 400);
    }
    const currentLoan = await LibraryLoan.findById(loanId).select("bookId dueAt").lean();
    if (!currentLoan) throw new ServiceError("NOT_FOUND", "Loan not found", 404);
    const book = await LibraryBook.findById(currentLoan.bookId).select("copies available").lean();
    if (!book) throw new ServiceError("NOT_FOUND", "The loan's book record no longer exists", 404);
    const overdueDays = currentLoan.dueAt < new Date() ? Math.floor((Date.now() - currentLoan.dueAt.getTime()) / 86400000) : 0;
    const calculatedFine = fine ?? overdueDays * FINE_PER_DAY;
    const loan = await LibraryLoan.findOneAndUpdate(
      { _id: loanId, status: { $in: ["issued", "overdue"] } },
      { $set: { returnedAt: new Date(), fine: calculatedFine, status: "returned" } },
      { returnDocument: "after" }
    );
    if (!loan) throw new ServiceError("CONFLICT", "This loan has already been returned or closed", 409);
    const returnedBook = await LibraryBook.findOneAndUpdate(
      { _id: currentLoan.bookId, available: { $lt: book.copies } },
      { $inc: { available: 1 } },
      { returnDocument: "after" }
    ).lean();
    if (returnedBook) {
      await LibraryBook.updateOne(
        { _id: currentLoan.bookId, available: returnedBook.available, copies: returnedBook.copies },
        { $set: { status: bookStatus(returnedBook.available, returnedBook.copies) } }
      );
    }

    const populated = await LibraryLoan.findById(loanId).populate("bookId", "title").lean();
    return toLoanView(populated!);
  },

  async markLost(loanId: string, fine?: number): Promise<LoanView> {
    await dbConnect();
    if (fine !== undefined && (!Number.isFinite(fine) || fine < 0)) {
      throw new ServiceError("VALIDATION", "Fine must be zero or a positive amount", 400);
    }
    const loan = await LibraryLoan.findOneAndUpdate(
      { _id: loanId, status: { $in: ["issued", "overdue"] } },
      { $set: { status: "lost", ...(fine !== undefined ? { fine } : {}) } },
      { returnDocument: "after" }
    );
    if (!loan) {
      if (!(await LibraryLoan.exists({ _id: loanId }))) throw new ServiceError("NOT_FOUND", "Loan not found", 404);
      throw new ServiceError("CONFLICT", "This loan has already been returned or closed", 409);
    }
    const populated = await LibraryLoan.findById(loanId).populate("bookId", "title").lean();
    return toLoanView(populated!);
  },

  async syncOverdue(): Promise<number> {
    await dbConnect();
    const res = await LibraryLoan.updateMany(
      { status: "issued", dueAt: { $lt: new Date() } },
      { $set: { status: "overdue" } }
    );
    return res.modifiedCount;
  },

  async stats(): Promise<LibraryStats> {
    await dbConnect();
    const [books, loans] = await Promise.all([
      LibraryBook.aggregate([{ $group: { _id: null, total: { $sum: 1 }, copies: { $sum: "$copies" }, available: { $sum: "$available" } } }]),
      LibraryLoan.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 }, fines: { $sum: "$fine" } } },
      ]),
    ]);
    const b = books[0] || { total: 0, copies: 0, available: 0 };
    const loanMap = Object.fromEntries(loans.map((l: { _id: string; count: number; fines: number }) => [l._id, l]));
    return {
      totalBooks: b.total,
      totalCopies: b.copies,
      availableCopies: b.available,
      activeLoans: (loanMap["issued"]?.count || 0) + (loanMap["overdue"]?.count || 0),
      overdueLoans: loanMap["overdue"]?.count || 0,
      totalFines: Object.values(loanMap).reduce((s, l) => s + (l as { fines: number }).fines, 0),
    };
  },
};
