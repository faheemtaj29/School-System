"use client";

import { askText } from "@/lib/dialog";
import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { PlusIcon } from "@/components/Icons";
import { TableExport, type TablePrintProfile } from "@/components/TableExport";
import { LoginAccess } from "@/components/LoginAccess";

export const inputClass = "inp";

export function usePaginatedList<T>(items: T[], initialPageSize = 50) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageItems = useMemo(
    () => items.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [items, currentPage, pageSize],
  );
  return {
    page: currentPage,
    pageSize,
    setPage,
    setPageSize: (size: number) => {
      setPageSize(size);
      setPage(1);
    },
    pageCount,
    pageItems,
  };
}

export function PaginationControls({
  page,
  pageSize,
  total,
  pageCount,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const first = total ? (page - 1) * pageSize + 1 : 0;
  const last = Math.min(page * pageSize, total);
  return (
    <div className="list-pagination">
      <span>{first}–{last} of {total}</span>
      <label>
        Rows
        <select className="inp" value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))}>
          {[25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
      </label>
      <button type="button" className="btn-ghost" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>Previous</button>
      <span>Page {page} of {pageCount}</span>
      <button type="button" className="btn-ghost" onClick={() => onPageChange(page + 1)} disabled={page >= pageCount}>Next</button>
    </div>
  );
}

export type OptionListKey =
  | "ledgerCategories"
  | "inventoryCategories"
  | "inventoryUnits"
  | "inventoryLocations"
  | "suppliers"
  | "feeHeads";

/**
 * Admin-managed dropdown. The + button persists a new value in Settings,
 * then immediately selects it for the current form.
 */
export function OptionSelect({
  listKey,
  value,
  onChange,
  placeholder = "Select",
  addLabel = "Add new",
  required,
}: {
  listKey: OptionListKey;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  addLabel?: string;
  required?: boolean;
}) {
  const [options, setOptions] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let live = true;
    const load = () => {
      fetch("/api/settings")
        .then((r) => r.json())
        .then((d) => {
          if (live) setOptions(d.settings?.optionLists?.[listKey] || []);
        })
        .catch(() => undefined);
    };
    load();
    const sync = () => load();
    window.addEventListener("sabaq-options-updated", sync);
    return () => {
      live = false;
      window.removeEventListener("sabaq-options-updated", sync);
    };
  }, [listKey]);

  async function addOption() {
    const entered = await askText(`${addLabel}:`, { title: addLabel });
    const clean = entered?.trim();
    if (!clean) return;
    const existing = options.find((item) => item.toLowerCase() === clean.toLowerCase());
    if (existing) {
      onChange(existing);
      return;
    }

    setAdding(true);
    try {
      const res = await fetch("/api/settings/options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: listKey, value: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        window.alert(data.error || "Could not add option");
        return;
      }
      setOptions((current) => [...current, data.value]);
      onChange(data.value);
      window.dispatchEvent(new Event("sabaq-options-updated"));
    } finally {
      setAdding(false);
    }
  }

  const visible = value && !options.includes(value) ? [...options, value] : options;

  return (
    <div className="select-add-row">
      <select
        className={inputClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
      >
        <option value="">{placeholder}</option>
        {visible.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="select-add-btn"
        onClick={addOption}
        disabled={adding}
        title={addLabel}
        aria-label={addLabel}
      >
        {adding ? "…" : "+"}
      </button>
    </div>
  );
}

export function Hero({
  kicker,
  title,
  subtitle,
  live,
  actionLabel,
  onAction,
  actionIcon,
  extra,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  live?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: ReactNode;
  /** More buttons beside the main action (e.g. Import from Excel). */
  extra?: ReactNode;
}) {
  return (
    <div className="hero page-hero">
      <div className="hero-text">
        {kicker ? <div className="hero-kicker">{kicker}</div> : null}
        <h1>{title}</h1>
        {subtitle || live ? (
          <div className="sub">
            {subtitle}
            {live ? <span className="live">{live}</span> : null}
          </div>
        ) : null}
      </div>
      {extra || (actionLabel && onAction) ? (
        <div className="hero-actions">
          {extra}
          {actionLabel && onAction ? (
            <button type="button" className="btn-primary" onClick={onAction}>
              {actionIcon ?? <PlusIcon />}
              {actionLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** A titled card. When it holds a table, its header gets Export (Excel, CSV, Print / PDF). */
export function Panel({
  title,
  meta,
  children,
  style,
  exportable = true,
  exportScope,
}: {
  title?: string;
  meta?: string;
  children: ReactNode;
  style?: React.CSSProperties;
  exportable?: boolean;
  exportScope?: { label: string; profile: TablePrintProfile };
}) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="panel" style={style} ref={ref}>
      {title ? (
        <div className="panel-head">
          <h2>{title}</h2>
          <div className="panel-head-side">
            {meta ? <div className="meta">{meta}</div> : null}
            {exportable ? <TableExport root={ref} title={exportScope ? title + " - " + exportScope.label : title} profile={exportScope?.profile} /> : null}
          </div>
        </div>
      ) : null}
      {children}
    </div>
  );
}

export function Field({
  label,
  children,
  required,
}: {
  label: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <div className="field">
      <label>
        {label}
        {required ? <span className="req"> *</span> : null}
      </label>
      {children}
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <div className="empty">{message}</div>;
}

const badgeTone: Record<string, string> = {
  active: "present",
  present: "present",
  paid: "present",
  graduated: "info",
  excused: "info",
  inactive: "",
  absent: "absent",
  overdue: "absent",
  late: "leave",
  leave: "leave",
  pending: "leave",
  partial: "leave",
  draft: "leave",
  posted: "present",
  void: "absent",
  open: "present",
  ongoing: "info",
  closed: "",
  completed: "present",
  dropped: "absent",
  approved: "present",
  rejected: "absent",
  scheduled: "leave",
  live: "present",
  foundation: "info",
  planned: "leave",
  available: "present",
  unavailable: "absent",
  low: "leave",
  issued: "present",
  returned: "info",
  lost: "absent",
  maintenance: "leave",
  full: "leave",
  vacated: "info",
  emergency: "absent",
  in_use: "present",
  repair: "leave",
  disposed: "absent",
  idle: "leave",
  done: "present",
  queued: "leave",
  failed: "absent",
  urgent: "absent",
  high: "leave",
  normal: "info",
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${badgeTone[status] ?? ""}`}>{status}</span>;
}

/** Creates or resets the portal login for a teacher/student record. */
/**
 * "Portal Login" on a person's row: one window to manage their login — create it (by sending a
 * set-your-password link, or setting one now) and send password reset links, Facebook style.
 */
export function PortalAccessButton({
  kind,
  id,
  email,
  name,
  onDone,
}: {
  kind: "teacher" | "student" | "staff" | "parent";
  id: string;
  email?: string;
  name: string;
  onDone?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="link-btn" onClick={() => setOpen(true)}>
        {kind === "parent" ? "Parent Login" : "Portal Login"}
      </button>
      {open
        ? createPortal(
            <PortalAccessDialog kind={kind} id={id} email={email} name={name} onClose={() => setOpen(false)} onDone={onDone} />,
            document.body
          )
        : null}
    </>
  );
}

function PortalAccessDialog({
  kind,
  id,
  email,
  name,
  onClose,
  onDone,
}: {
  kind: "teacher" | "student" | "staff" | "parent";
  id: string;
  email?: string;
  name: string;
  onClose: () => void;
  onDone?: () => void;
}) {
  const who = kind === "parent" ? `the parent of ${name}` : name;
  const role = kind === "parent" ? "parent" : kind;
  const [mode, setMode] = useState<"link" | "password">("link");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [created, setCreated] = useState("");

  async function create() {
    setError("");
    if (!email) {
      setError(kind === "parent" ? `Add the parent's email to ${name} first.` : `Add an email address to ${name} first.`);
      return;
    }
    if (mode === "password" && (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))) {
      setError("Use at least 8 characters with letters and numbers.");
      return;
    }
    setBusy(true);
    try {
      // With a link, the login starts with a random password nobody knows; the person sets their own.
      const pw = mode === "password" ? password : `${crypto.randomUUID()}Aa1`;
      const res = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, recordId: id, email, password: pw }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create the login");
      setCreated(mode === "link" ? data.email || email : "");
      setVersion((v) => v + 1);
      onDone?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Backdrop onClose={onClose}>
      <div className="modal" role="dialog" aria-label={`Login for ${who}`}>
        <div className="modal-head">
          <div>
            <h2>Login &amp; password</h2>
            <div className="sub">{who}{email ? ` · ${email}` : ""}</div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-body">
          <LoginAccess
            key={version}
            kind={kind === "parent" ? "student" : kind}
            id={id}
            roles={[role]}
            autoSendTo={created}
            empty={
              <div className="stack">
                <div className="auth-help" style={{ margin: 0 }}>
                  No {role} login yet. Create one with {email || "an email address"}:
                </div>
                <label className="check-row">
                  <input type="radio" checked={mode === "link"} onChange={() => setMode("link")} />
                  Send a link so they set their own password (recommended)
                </label>
                <label className="check-row">
                  <input type="radio" checked={mode === "password"} onChange={() => setMode("password")} />
                  Set a password now and tell them
                </label>
                {mode === "password" ? (
                  <input className={inputClass} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters, letters and numbers" />
                ) : null}
                {error ? <div className="alert err">{error}</div> : null}
                <div>
                  <button type="button" className="btn-dark" disabled={busy} onClick={create}>
                    {busy ? "Creating…" : mode === "link" ? "Create login & send link" : "Create login"}
                  </button>
                </div>
              </div>
            }
          />
        </div>
      </div>
    </Backdrop>
  );
}

export function MiniAvatar({ name, photo }: { name: string; photo?: string | null }) {
  const text = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="mini-avatar photo" src={photo} alt="" loading="lazy" />;
  }
  return <div className="mini-avatar">{text || "?"}</div>;
}

export function NameCell({ name, sub, photo, href }: { name: string; sub?: string; photo?: string | null; href?: string }) {
  return (
    <div className="name-cell">
      <MiniAvatar name={name} photo={photo} />
      <div>
        {href ? (
          <a href={href} className="name-link">{name}</a>
        ) : (
          <div style={{ fontWeight: 600 }}>{name}</div>
        )}
        {sub ? (
          <div style={{ fontSize: 10.5, color: "var(--text-dim)" }}>{sub}</div>
        ) : null}
      </div>
    </div>
  );
}

/** "Accounting › Reports › Trial Balance" trail; repeated neighbours are shown once. */
export function Breadcrumb({ items }: { items: string[] }) {
  const trail = items.filter((x, i) => x && x !== items[i - 1]);
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {trail.map((x, i) => (
        <span key={i} className={i === trail.length - 1 ? "here" : ""}>
          {x}
        </span>
      ))}
    </nav>
  );
}

/** Secondary row actions folded into one "More" menu so table rows stay on one line. */
const subscribeToDocument = () => () => {};
const getDocumentBody = () => document.body;
const getServerDocumentBody = () => null;

export function RowMenu({ children }: { children: ReactNode }) {
  // Render at the document root: transformed panels make a nested fixed menu
  // position itself relative to the panel and clip it inside table wrappers.
  const portalHost = useSyncExternalStore(subscribeToDocument, getDocumentBody, getServerDocumentBody);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    // Defer so the click that opened the menu does not close it straight away.
    const t = setTimeout(() => document.addEventListener("click", close), 0);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      clearTimeout(t);
      document.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [pos]);
  return (
    <div className="row-menu">
      <button
        type="button"
        className="link-btn"
        aria-expanded={!!pos}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPos((p) => p ? null : {
            ...(window.innerHeight - r.bottom < 220
              ? { bottom: window.innerHeight - r.top + 4 }
              : { top: r.bottom + 4 }),
            right: Math.max(8, window.innerWidth - r.right),
          });
        }}
      >
        More ▾
      </button>
      {/* Keep children mounted so dialogs opened from the menu stay open. */}
      {portalHost ? createPortal(
        <div className="row-menu-pop" style={pos ? pos : { display: "none" }}>
          {children}
        </div>,
        portalHost,
      ) : null}
    </div>
  );
}

/**
 * The dark layer behind a modal. Drawn on <body> (so a parent card can never clip it) and
 * closes only on a real click on the empty area — not when the scrollbar is dragged or a
 * text selection ends outside the box.
 */
export function Backdrop({ onClose, children, style }: { onClose: () => void; children: ReactNode; style?: React.CSSProperties }) {
  const down = useRef(false);
  const node = (
    <div
      className="modal-backdrop"
      style={style}
      onMouseDown={(e) => {
        const el = e.currentTarget;
        const box = el.getBoundingClientRect();
        // Clicks on the scrollbar land outside clientWidth / clientHeight.
        down.current = e.target === el && e.clientX - box.left < el.clientWidth && e.clientY - box.top < el.clientHeight;
      }}
      onMouseUp={(e) => {
        if (down.current && e.target === e.currentTarget) onClose();
        down.current = false;
      }}
    >
      {children}
    </div>
  );
  return typeof document === "undefined" ? node : createPortal(node, document.body);
}

export function ModalForm({
  title,
  subtitle,
  open,
  onClose,
  children,
  onSubmit,
  submitLabel = "Save",
  submitDisabled = false,
  wide,
}: {
  title: string;
  subtitle?: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  onSubmit?: (e: FormEvent) => void | Promise<void>;
  submitLabel?: string;
  submitDisabled?: boolean;
  wide?: boolean;
}) {
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!onSubmit) return;
    setSaving(true);
    try {
      await onSubmit(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Backdrop onClose={onClose}>
      <div
        className={`modal${wide ? " wide" : ""}`}
      >
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <div className="sub">{subtitle}</div> : null}
          </div>
          <button type="button" className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit} className="modal-body">
          {children}
          <div className="form-actions">
            {onSubmit ? (
              <button type="submit" className="btn-dark" disabled={saving || submitDisabled}>
                {saving ? "Saving…" : submitLabel}
              </button>
            ) : null}
            <button type="button" className="btn-ghost" onClick={onClose}>
              {onSubmit ? "Cancel" : "Close"}
            </button>
          </div>
        </form>
      </div>
    </Backdrop>
  );
}
