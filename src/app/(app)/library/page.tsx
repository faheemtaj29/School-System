"use client";

import { useEffect, useState } from "react";
import type { BookView, LoanView, LibraryStats } from "@/backend/services/library.service";

type Tab = "books" | "loans" | "overdue";
type Borrower = { _id: string; code: string; name: string; label: string };
type BorrowerDirectory = { students: Borrower[]; teachers: Borrower[]; staff: Borrower[] };

const STATUS_LABEL: Record<string, string> = { issued: "Issued", overdue: "Overdue", returned: "Returned", lost: "Lost" };
const STATUS_CLASS: Record<string, string> = { issued: "badge info", overdue: "badge absent", returned: "badge present", lost: "" };
const BOOK_STATUS_CLASS: Record<string, string> = { available: "badge present", low: "badge info", unavailable: "badge absent" };

export default function LibraryPage() {
  const [tab, setTab] = useState<Tab>("books");
  const [books, setBooks] = useState<BookView[]>([]);
  const [loans, setLoans] = useState<LoanView[]>([]);
  const [stats, setStats] = useState<LibraryStats | null>(null);
  const [borrowers, setBorrowers] = useState<BorrowerDirectory>({ students: [], teachers: [], staff: [] });
  const [borrowerDirectoryState, setBorrowerDirectoryState] = useState<"loading" | "ready" | "error">("loading");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState("");

  // Book editor modal
  const [bookModal, setBookModal] = useState<Partial<BookView> | null>(null);
  const [bookSaving, setBookSaving] = useState(false);

  // Issue modal
  const [issueModal, setIssueModal] = useState<{ bookId: string; bookTitle: string } | null>(null);
  const [issueForm, setIssueForm] = useState({ borrowerId: "", borrowerName: "", borrowerType: "student", dueAt: "", notes: "" });
  const [issueSaving, setIssueSaving] = useState(false);

  // Return modal
  const [returnModal, setReturnModal] = useState<LoanView | null>(null);
  const [returnFine, setReturnFine] = useState(0);
  const [returnSaving, setReturnSaving] = useState(false);

  async function responseError(res: Response, fallback: string) {
    const data = await res.json().catch(() => null) as { error?: string } | null;
    return data?.error || fallback;
  }

  function defaultDueDate() {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  }

  async function loadStats() {
    fetch("/api/library/books?action=stats").then((r) => r.json()).then(setStats).catch(() => {});
  }

  async function loadBooks() {
    setLoading(true);
    const url = `/api/library/books${q ? `?q=${encodeURIComponent(q)}` : ""}`;
    const res = await fetch(url);
    if (res.ok) setBooks(await res.json());
    setLoading(false);
  }

  async function loadLoans(statusFilter?: string) {
    setLoading(true);
    const url = `/api/library/loans${statusFilter ? `?status=${statusFilter}` : ""}`;
    const res = await fetch(url);
    if (res.ok) setLoans(await res.json());
    setLoading(false);
  }

  async function loadBorrowers() {
    try {
      const res = await fetch("/api/campus?view=directory");
      if (!res.ok) throw new Error("Could not load borrower directory");
      setBorrowers(await res.json());
      setBorrowerDirectoryState("ready");
    } catch {
      setBorrowerDirectoryState("error");
    }
  }

  useEffect(() => {
    loadStats();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadBorrowers();
  }, []);

  const borrowerGroup = issueForm.borrowerType === "teacher"
    ? { label: "teacher", href: "/teachers", people: borrowers.teachers }
    : issueForm.borrowerType === "staff"
      ? { label: "staff member", href: "/staff", people: borrowers.staff }
      : { label: "student", href: "/students", people: borrowers.students };
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tab === "books") loadBooks();
    if (tab === "loans") loadLoans("issued");
    if (tab === "overdue") loadLoans("overdue");
    // loadBooks/loadLoans close over state that should not retrigger on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  async function saveBook() {
    if (!bookModal) return;
    setActionError("");
    setBookSaving(true);
    try {
      const isNew = !bookModal._id;
      const res = await fetch(isNew ? "/api/library/books" : `/api/library/books/${bookModal._id}`, {
        method: isNew ? "POST" : "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(bookModal),
      });
      if (!res.ok) { setActionError(await responseError(res, "Could not save the book.")); return; }
      await loadBooks(); loadStats(); setBookModal(null);
    } catch {
      setActionError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBookSaving(false);
    }
  }

  async function deleteBook(id: string) {
    if (!confirm("Delete this book?")) return;
    setActionError("");
    try {
      const res = await fetch(`/api/library/books/${id}`, { method: "DELETE" });
      if (!res.ok) { setActionError(await responseError(res, "Could not delete the book.")); return; }
      setBooks((prev) => prev.filter((b) => b._id !== id));
      loadStats();
    } catch {
      setActionError("Could not reach the server. Check your connection and try again.");
    }
  }

  async function issueBook() {
    if (!issueModal) return;
    setActionError("");
    setIssueSaving(true);
    try {
      const res = await fetch("/api/library/loans", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bookId: issueModal.bookId, ...issueForm }),
      });
      if (!res.ok) { setActionError(await responseError(res, "Could not issue the book.")); return; }
      setIssueModal(null); loadBooks(); loadStats(); if (tab === "loans") loadLoans("issued");
    } catch {
      setActionError("Could not reach the server. Check your connection and try again.");
    } finally {
      setIssueSaving(false);
    }
  }

  async function returnLoan(loanId: string, fine: number) {
    setActionError("");
    setReturnSaving(true);
    try {
      const res = await fetch(`/api/library/loans/${loanId}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "return", fine }),
      });
      if (!res.ok) { setActionError(await responseError(res, "Could not return this book.")); return; }
      setReturnModal(null);
      loadStats();
      if (tab === "loans") loadLoans("issued");
      if (tab === "overdue") loadLoans("overdue");
    } catch {
      setActionError("Could not reach the server. Check your connection and try again.");
    } finally {
      setReturnSaving(false);
    }
  }

  async function markLost(loanId: string) {
    if (!confirm("Mark as lost? This will close the loan.")) return;
    setActionError("");
    try {
      const res = await fetch(`/api/library/loans/${loanId}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "lost" }),
      });
      if (!res.ok) { setActionError(await responseError(res, "Could not mark this book as lost.")); return; }
      loadStats();
      if (tab === "loans") loadLoans("issued");
      if (tab === "overdue") loadLoans("overdue");
    } catch {
      setActionError("Could not reach the server. Check your connection and try again.");
    }
  }

  return (
    <div className="page-wrap">
      <div className="page-head">
        <h1 className="page-title">Library</h1>
        {tab === "books" && (
          <div style={{ display: "flex", gap: 8 }}>
            <input className="form-input" style={{ width: 200 }} placeholder="Search books…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && loadBooks()} />
            <button className="btn btn-primary" onClick={() => setBookModal({ copies: 1, category: "General", status: "available" })}>+ Add Book</button>
          </div>
        )}
        {tab === "overdue" && (
          <button className="btn btn-outline" onClick={async () => { const r = await fetch("/api/library/loans?action=syncOverdue"); if (r.ok) loadLoans("overdue"); }}>Sync Overdue</button>
        )}
      </div>

      {actionError && !issueModal && !returnModal && !bookModal && (
        <p role="alert" style={{ color: "var(--red, #d6483d)", margin: "12px 0" }}>{actionError}</p>
      )}

      {/* Stats row */}
      {stats && (
        <div className="lib-stats">
          <div className="lib-stat"><span>{stats.totalBooks}</span><small>Titles</small></div>
          <div className="lib-stat"><span>{stats.availableCopies}/{stats.totalCopies}</span><small>Available</small></div>
          <div className="lib-stat"><span>{stats.activeLoans}</span><small>On Loan</small></div>
          <div className="lib-stat lib-stat-warn"><span>{stats.overdueLoans}</span><small>Overdue</small></div>
          <div className="lib-stat"><span>Rs {stats.totalFines.toLocaleString()}</span><small>Total Fines</small></div>
        </div>
      )}

      {/* Tabs */}
      <div className="tabs" style={{ marginBottom: 16 }}>
        {(["books", "loans", "overdue"] as Tab[]).map((t) => (
          <button key={t} className={`tab-btn${tab === t ? " active" : ""}`} onClick={() => setTab(t)}>
            {t === "books" ? "Books" : t === "loans" ? "Active Loans" : "Overdue"}
          </button>
        ))}
      </div>

      {loading && <p className="mk-muted">Loading…</p>}

      {/* Books tab */}
      {tab === "books" && !loading && (
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Title</th><th>Author</th><th>Category</th><th>ISBN</th><th>Copies</th><th>Available</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {books.length === 0 && <tr><td colSpan={8} className="mk-muted" style={{ textAlign: "center", padding: 32 }}>No books yet. Add your first book.</td></tr>}
              {books.map((b) => (
                <tr key={b._id}>
                  <td><b>{b.title}</b>{b.location ? <small style={{ display: "block", color: "var(--text-dim)" }}>{b.location}</small> : null}</td>
                  <td>{b.author || "—"}</td>
                  <td>{b.category}</td>
                  <td className="mono" style={{ fontSize: 12 }}>{b.isbn || "—"}</td>
                  <td style={{ textAlign: "center" }}>{b.copies}</td>
                  <td style={{ textAlign: "center" }}>{b.available}</td>
                  <td><span className={BOOK_STATUS_CLASS[b.status]}>{b.status}</span></td>
                  <td>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button className="btn btn-sm btn-outline" disabled={b.available < 1} onClick={() => { setActionError(""); setIssueModal({ bookId: b._id, bookTitle: b.title }); setIssueForm({ borrowerId: "", borrowerName: "", borrowerType: "student", dueAt: defaultDueDate(), notes: "" }); }}>Issue</button>
                      <button className="btn btn-sm btn-outline" onClick={() => { setActionError(""); setBookModal(b); }}>Edit</button>
                      <button className="btn btn-sm btn-danger-outline" onClick={() => deleteBook(b._id)}>Del</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Loans / Overdue tab */}
      {(tab === "loans" || tab === "overdue") && !loading && (
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Book</th><th>Borrower</th><th>Type</th><th>Issued</th><th>Due</th>{tab === "overdue" && <th>Days Late</th>}<th>Fine</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {loans.length === 0 && <tr><td colSpan={9} className="mk-muted" style={{ textAlign: "center", padding: 32 }}>No {tab === "overdue" ? "overdue" : "active"} loans.</td></tr>}
              {loans.map((l) => (
                <tr key={l._id}>
                  <td>{l.bookTitle || l.bookId}</td>
                  <td>{l.borrowerName}</td>
                  <td>{l.borrowerType}</td>
                  <td>{new Date(l.issuedAt).toLocaleDateString()}</td>
                  <td style={{ color: l.overdueDays ? "var(--red, #d6483d)" : undefined }}>{new Date(l.dueAt).toLocaleDateString()}</td>
                  {tab === "overdue" && <td style={{ color: "var(--red, #d6483d)", fontWeight: 600 }}>{l.overdueDays ?? 0}d</td>}
                  <td>Rs {l.fine}</td>
                  <td><span className={STATUS_CLASS[l.status]}>{STATUS_LABEL[l.status]}</span></td>
                  <td>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button className="btn btn-sm btn-primary" onClick={() => { setActionError(""); setReturnModal(l); setReturnFine(l.overdueDays ? l.overdueDays * 5 : 0); }}>Return</button>
                      <button className="btn btn-sm btn-danger-outline" onClick={() => markLost(l._id)}>Lost</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Book editor modal */}
      {bookModal && (
        <div className="modal-backdrop" onClick={() => setBookModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head"><b>{bookModal._id ? "Edit Book" : "Add Book"}</b><button className="modal-close" onClick={() => setBookModal(null)}>✕</button></div>
            <div className="modal-body" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {actionError && <p role="alert" style={{ color: "var(--red, #d6483d)", gridColumn: "1/-1", margin: 0 }}>{actionError}</p>}
              <label className="form-label" style={{ gridColumn: "1/-1" }}>Title *
                <input className="form-input" value={bookModal.title || ""} onChange={(e) => setBookModal({ ...bookModal, title: e.target.value })} />
              </label>
              <label className="form-label">Author
                <input className="form-input" value={bookModal.author || ""} onChange={(e) => setBookModal({ ...bookModal, author: e.target.value })} />
              </label>
              <label className="form-label">Publisher
                <input className="form-input" value={bookModal.publisher || ""} onChange={(e) => setBookModal({ ...bookModal, publisher: e.target.value })} />
              </label>
              <label className="form-label">ISBN
                <input className="form-input" value={bookModal.isbn || ""} onChange={(e) => setBookModal({ ...bookModal, isbn: e.target.value })} />
              </label>
              <label className="form-label">Category
                <input className="form-input" value={bookModal.category || "General"} onChange={(e) => setBookModal({ ...bookModal, category: e.target.value })} />
              </label>
              <label className="form-label">Copies
                <input type="number" min={1} className="form-input" value={bookModal.copies ?? 1} onChange={(e) => setBookModal({ ...bookModal, copies: Number(e.target.value) })} />
              </label>
              <label className="form-label">Location / Shelf
                <input className="form-input" value={bookModal.location || ""} onChange={(e) => setBookModal({ ...bookModal, location: e.target.value })} />
              </label>
            </div>
            <div className="modal-foot">
              <button className="btn btn-primary" onClick={saveBook} disabled={bookSaving || !bookModal.title?.trim()}>{bookSaving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Issue modal */}
      {issueModal && (
        <div className="modal-backdrop" onClick={() => setIssueModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head"><b>Issue: {issueModal.bookTitle}</b><button className="modal-close" onClick={() => setIssueModal(null)}>✕</button></div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {actionError && <p role="alert" style={{ color: "var(--red, #d6483d)", margin: 0 }}>{actionError}</p>}
              <label className="form-label">Borrower Type
                <select className="form-select" value={issueForm.borrowerType} onChange={(e) => setIssueForm({ ...issueForm, borrowerType: e.target.value, borrowerId: "", borrowerName: "" })}>
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                  <option value="staff">Staff</option>
                </select>
              </label>
              <label className="form-label">Borrower *
                <select className="form-select" value={issueForm.borrowerId} disabled={borrowerDirectoryState !== "ready"} onChange={(e) => {
                  const person = borrowerGroup.people.find((candidate) => candidate._id === e.target.value);
                  setIssueForm({ ...issueForm, borrowerId: e.target.value, borrowerName: person?.name || "" });
                }}>
                  <option value="">Select {borrowerGroup.label}</option>
                  {borrowerGroup.people.map((person) => <option key={person._id} value={person._id}>{person.label}</option>)}
                </select>
              </label>
              {borrowerDirectoryState === "loading" && <p role="status" style={{ margin: 0 }}>Loading active borrowers…</p>}
              {borrowerDirectoryState === "error" && (
                <p role="alert" style={{ color: "var(--red, #d6483d)", margin: 0 }}>
                  Could not load the borrower list. <button type="button" className="btn btn-sm btn-outline" onClick={() => { setBorrowerDirectoryState("loading"); void loadBorrowers(); }}>Retry</button>
                </p>
              )}
              {borrowerDirectoryState === "ready" && borrowerGroup.people.length === 0 && (
                <p role="status" style={{ color: "var(--text-secondary, #667085)", margin: 0 }}>
                  No active {borrowerGroup.label} records are available. Add one under{" "}
                  <a href={borrowerGroup.href} style={{ fontWeight: 700, textDecoration: "underline" }}>
                    {borrowerGroup.label === "student" ? "Students" : borrowerGroup.label === "teacher" ? "Teachers" : "Campus Staff"}
                  </a>{" "}before issuing this book.
                </p>
              )}
              <label className="form-label">Due Date *
                <input type="date" className="form-input" value={issueForm.dueAt} onChange={(e) => setIssueForm({ ...issueForm, dueAt: e.target.value })} />
              </label>
              <label className="form-label">Notes
                <input className="form-input" value={issueForm.notes} onChange={(e) => setIssueForm({ ...issueForm, notes: e.target.value })} placeholder="Optional" />
              </label>
            </div>
            <div className="modal-foot">
              <button className="btn btn-primary" onClick={issueBook} disabled={issueSaving || borrowerDirectoryState !== "ready" || !issueForm.borrowerId || !issueForm.dueAt}>
                {issueSaving ? "Issuing…" : "Issue Book"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Return modal */}
      {returnModal && (
        <div className="modal-backdrop" onClick={() => setReturnModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head"><b>Return: {returnModal.bookTitle}</b><button className="modal-close" onClick={() => setReturnModal(null)}>✕</button></div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {actionError && <p role="alert" style={{ color: "var(--red, #d6483d)", margin: 0 }}>{actionError}</p>}
              <p><b>Borrower:</b> {returnModal.borrowerName}</p>
              <p><b>Due:</b> {new Date(returnModal.dueAt).toLocaleDateString()}</p>
              {returnModal.overdueDays && returnModal.overdueDays > 0 ? (
                <p style={{ color: "var(--red, #d6483d)" }}><b>Overdue by {returnModal.overdueDays} days</b></p>
              ) : null}
              <label className="form-label">Fine (Rs)
                <input type="number" min={0} className="form-input" value={returnFine} onChange={(e) => setReturnFine(Number(e.target.value))} />
              </label>
            </div>
            <div className="modal-foot">
              <button className="btn btn-primary" onClick={() => returnLoan(returnModal._id, returnFine)} disabled={returnSaving || returnFine < 0}>
                {returnSaving ? "Returning…" : "Confirm Return"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
