"use client";

import QRCode from "qrcode";
import { code128Svg } from "@/lib/barcode";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { DocumentSignatureUrls } from "@/lib/documentSignatures";

export type SchoolHeader = {
  name: string;
  /** Campus name, when the document belongs to one campus. */
  campus?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  logoUrl?: string | null;
  signatures?: DocumentSignatureUrls;
};

/** Loads JSON for a print page and shows a toolbar that is hidden on paper. */
export function usePrintData<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!url) return;
    fetch(url)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "Could not load");
        setData(d as T);
      })
      .catch((e: Error) => setError(e.message));
  }, [url]);
  return { data, error };
}

export function PrintShell({
  title,
  info,
  error,
  loading,
  landscape,
  closable = true,
  children,
}: {
  title: string;
  info?: string;
  error?: string;
  loading?: boolean;
  landscape?: boolean;
  /** False on pages opened from a link (no tab of ours to go back to). */
  closable?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    // The printed page header shows this title, so it carries the school's name too. The app
    // resets the title once after loading, so set it again then and right before printing.
    const school = document.querySelector<HTMLMetaElement>('meta[name="application-name"]')?.content;
    const full = school ? `${title} · ${school}` : title;
    const apply = () => {
      document.title = full;
    };
    apply();
    const later = window.setTimeout(apply, 800);
    window.addEventListener("beforeprint", apply);
    return () => {
      window.clearTimeout(later);
      window.removeEventListener("beforeprint", apply);
    };
  }, [title]);
  // Shown inside the app (e.g. a voucher just saved): the app's own buttons replace the toolbar.
  useEffect(() => {
    document.documentElement.classList.toggle("print-embedded", window.self !== window.top);
  }, []);
  // Some embedded viewers (VS Code preview, other webviews) silently ignore print(). A real print
  // dialog always fires "beforeprint", so if it did not, say so instead of doing nothing.
  const [printBlocked, setPrintBlocked] = useState(false);
  function startPrint() {
    setPrintBlocked(false);
    let fired = false;
    const mark = () => {
      fired = true;
    };
    window.addEventListener("beforeprint", mark, { once: true });
    try {
      window.print();
    } catch {
      setPrintBlocked(true);
      return;
    }
    window.setTimeout(() => {
      window.removeEventListener("beforeprint", mark);
      if (!fired) setPrintBlocked(true);
    }, 1500);
  }
  // On a phone the A4 page is shrunk to fit the screen; printing uses the real size.
  const pagesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = pagesRef.current;
    if (!el) return;
    const fit = () => {
      el.style.zoom = "";
      const page = el.querySelector<HTMLElement>(".doc-page");
      if (!page) return;
      const scale = Math.min(1, (document.documentElement.clientWidth - 16) / page.offsetWidth);
      if (scale < 1) el.style.zoom = String(scale);
    };
    fit();
    const obs = new MutationObserver(fit);
    obs.observe(el, { childList: true });
    window.addEventListener("resize", fit);
    return () => {
      obs.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);
  return (
    <>
      {landscape ? <style>{"@page { size: A4 landscape; margin: 10mm; }"}</style> : (
        <style>{"@page { size: A4; margin: 10mm; }"}</style>
      )}
      <div className="print-toolbar">
        <div>
          <b>{title}</b>
          {info ? <span>{info}</span> : null}
        </div>
        <div>
          <button type="button" className="btn-dark" disabled={loading || !!error} onClick={startPrint}>
            Print / Save PDF
          </button>
          {closable ? (
            <button type="button" className="btn-ghost" onClick={() => window.close()}>
              Close
            </button>
          ) : null}
        </div>
      </div>
      {printBlocked ? (
        <div className="alert err print-msg no-print">
          <b>Printing was blocked by this viewer.</b> Open this page in Chrome or Edge to print or save as PDF:
          <br />
          <code style={{ userSelect: "all", wordBreak: "break-all" }}>{typeof window !== "undefined" ? window.location.href : ""}</code>
        </div>
      ) : null}
      {error ? <div className="alert err print-msg">{error}</div> : null}
      {loading && !error ? <div className="print-msg">Preparing…</div> : null}
      <div ref={pagesRef} className={`print-pages${landscape ? " landscape" : ""}`}>{children}</div>
    </>
  );
}

export function SchoolHead({
  school,
  title,
  sub,
  className = "doc-head",
}: {
  school: SchoolHeader;
  title: string;
  sub?: string;
  className?: string;
}) {
  return (
    <header className={className}>
      {school.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={school.logoUrl} alt="" />
      ) : (
        <span className="doc-mark" aria-hidden="true">{school.name.trim().charAt(0).toUpperCase() || "S"}</span>
      )}
      <div className="doc-head-text">
        <h1>{school.name}</h1>
        {school.campus || school.address || school.phone || school.email || school.website ? (
          <p>
            {[school.campus, school.address, school.phone ? `Ph: ${school.phone}` : "", school.email, school.website]
              .filter(Boolean)
              .map((item) => <span key={item}>{item}</span>)}
          </p>
        ) : null}
      </div>
      <div className="doc-head-title">
        <b>{title}</b>
        {sub ? <span>{sub}</span> : null}
      </div>
    </header>
  );
}

export function fmtDate(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "13:30" → "1:30 PM" */
export function fmtTime(value?: string) {
  if (!value) return "—";
  const [h, m] = value.split(":").map(Number);
  if (Number.isNaN(h)) return value;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export function chunk<T>(list: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/**
 * Letterhead for the account-style documents (vouchers, ledgers, stock vouchers, certificates):
 * name, campus, contact lines and logo, all from the campus letterhead set in Settings.
 */
export function QbLetterhead({
  school,
  extra,
}: {
  school: SchoolHeader;
  /** An extra contact line, e.g. the employer's tax number. */
  extra?: string;
}) {
  return (
    <div className="qbp-top">
      {school.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="qbp-logo" src={school.logoUrl} alt="" />
      ) : (
        <span className="qbp-mark" aria-hidden="true">{school.name.trim().charAt(0).toUpperCase() || "S"}</span>
      )}
      <div className="qbp-co">
        <b>{school.name}</b>
        {school.campus ? <span>{school.campus}</span> : null}
        {school.address ? <span>{school.address}</span> : null}
        {school.phone || school.email || school.website ? (
          <span>{[school.phone ? `Ph: ${school.phone}` : "", school.email, school.website].filter(Boolean).join("  ·  ")}</span>
        ) : null}
        {extra ? <span>{extra}</span> : null}
      </div>
      <span className="qbp-spacer" aria-hidden="true" />
    </div>
  );
}

export function DocumentSigns({
  signatures,
  signers,
  className = "signs",
}: {
  signatures?: DocumentSignatureUrls;
  signers: { label: string; role?: keyof DocumentSignatureUrls }[];
  className?: string;
}) {
  return (
    <div className={className}>
      {signers.map(({ label, role }) => (
        <div className="signer" key={`${role || "blank"}-${label}`}>
          <div className="signer-mark">
            {role && signatures?.[role] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={signatures[role]} alt="" />
            ) : null}
          </div>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Footer for every printed document: school contact line, a "computer-generated" note and the
 * print date. Slips and challans that carry their own footer skip it.
 */
export function DocFoot({ school, note = "Computer-generated document", code }: { school: SchoolHeader; note?: string; code?: string }) {
  const contact = [school.address, school.phone ? `Ph: ${school.phone}` : "", school.email, school.website].filter(Boolean);
  // The document's own number when it has one, else a short code taken from its address; the QR
  // opens the document itself (for people who are signed in).
  const [href, setHref] = useState("");
  useEffect(() => setHref(window.location.href), []);
  const shown = code || (href ? "DOC-" + shortHash(href) : "");
  const qr = useQr(code ? `${code} · ${href}`.trim() : href);
  return (
    <footer className="doc-foot">
      <div className="doc-foot-codes" aria-label="Document codes">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="" />
        ) : null}
        {shown ? (
          <div className="doc-foot-bar">
            <span dangerouslySetInnerHTML={{ __html: code128Svg(shown, { height: 24, module: 1.1 }) }} />
            <b>{shown}</b>
          </div>
        ) : null}
      </div>
      <div className="doc-foot-text">
        <span>{[school.name, ...contact].join("  ·  ")}</span>
        <span>{note} · Printed {fmtDate(new Date().toISOString())}</span>
      </div>
    </footer>
  );
}

function shortHash(text: string) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36).toUpperCase().padStart(7, "0").slice(0, 8);
}

/** A QR code (as an image URL) for the given text — challan links, ID card details. */
export function useQr(text: string) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    if (!text) return;
    QRCode.toDataURL(text, { margin: 0, width: 160, errorCorrectionLevel: "M" })
      .then((url) => live && setSrc(url))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [text]);
  return src;
}
