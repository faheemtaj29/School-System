/**
 * window.print() that tells the user when the viewer ignored it. Embedded viewers (the VS Code
 * preview, some webviews) swallow print() without any error; a real print dialog always fires
 * "beforeprint", so no event means printing is unavailable here.
 */
export function safePrint(onDone?: () => void) {
  let fired = false;
  const mark = () => {
    fired = true;
  };
  window.addEventListener("beforeprint", mark, { once: true });
  try {
    window.print();
  } catch {
    fired = false;
  }
  window.setTimeout(() => {
    window.removeEventListener("beforeprint", mark);
    onDone?.();
    if (!fired) {
      alert(`Printing is blocked in this viewer.\n\nOpen this page in Chrome or Edge to print or save as PDF:\n${window.location.href}`);
    }
  }, 1500);
}

export type PrintSectionOptions = {
  /** Heading shown in the document header, e.g. "Trial Balance". */
  title?: string;
  /** Second line of the document header, e.g. the period or class. */
  subtitle?: string;
  /** Add the school header (logo, name, title, printed date). Off for sections that carry their own. */
  header?: boolean;
  landscape?: boolean;
  /** Extra selectors, inside the section, to leave off the paper. */
  hide?: string[];
};

function resolveTarget(target: Element | string | null | undefined): HTMLElement | null {
  if (!target) return null;
  return typeof target === "string" ? document.querySelector<HTMLElement>(target) : (target as HTMLElement);
}

/**
 * Prints one part of the page — the report or card on screen — not the whole app. Everything
 * outside the section (sidebar, banner, filters, other reports) is hidden for the print and
 * brought back afterwards; the section gets the school letterhead so it reads as a document.
 */
export function printSection(target: Element | string | null | undefined, options: PrintSectionOptions = {}) {
  const section = resolveTarget(target);
  if (!section) {
    safePrint();
    return;
  }
  const hidden: Element[] = [];
  const hide = (el: Element) => {
    if (el.classList.contains("print-hide")) return;
    el.classList.add("print-hide");
    hidden.push(el);
  };
  // Hide every sibling along the path from the section up to <body>.
  for (let node: HTMLElement = section; node.parentElement && node !== document.body; node = node.parentElement) {
    for (const sibling of Array.from(node.parentElement.children)) if (sibling !== node) hide(sibling);
  }
  for (const selector of [".hero", ...(options.hide || [])]) section.querySelectorAll(selector).forEach(hide);

  section.classList.add("print-scope");
  document.body.classList.add("print-scoped");

  let head: HTMLElement | null = null;
  if (options.header !== false) {
    const school = document.querySelector<HTMLMetaElement>('meta[name="application-name"]')?.content || "";
    const icon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')?.href || "";
    head = document.createElement("header");
    head.className = "doc-head print-doc-head";
    if (icon.includes("/api/settings/logo")) {
      const img = document.createElement("img");
      img.src = icon;
      img.alt = "";
      head.append(img);
    }
    const text = document.createElement("div");
    text.className = "doc-head-text";
    const h1 = document.createElement("h1");
    h1.textContent = school || options.title || "Report";
    text.append(h1);
    const meta = document.createElement("div");
    meta.className = "doc-head-title";
    const b = document.createElement("b");
    b.textContent = (options.title || "").toUpperCase();
    const sub = document.createElement("span");
    sub.textContent = [options.subtitle, `Printed ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`]
      .filter(Boolean)
      .join(" · ");
    meta.append(b, sub);
    head.append(text, meta);
    section.prepend(head);
  }

  const landscape = options.landscape ?? section.scrollWidth > 980;
  const page = document.createElement("style");
  page.textContent = `@page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 10mm; }`;
  document.head.append(page);

  const previousTitle = document.title;
  if (options.title) document.title = options.title;

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    hidden.forEach((el) => el.classList.remove("print-hide"));
    section.classList.remove("print-scope");
    document.body.classList.remove("print-scoped");
    head?.remove();
    page.remove();
    document.title = previousTitle;
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  safePrint(cleanup);
}

export type LabelInput = { title: string; code: string; caption?: string; copies?: number };

const escHtml = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] || c);

/**
 * Prints barcode labels (Code 128 + QR) in their own window. The window is opened first, before any
 * waiting, because browsers block pop-ups that open after an await. mode "label" is one label per
 * page (thermal roll, 60 x 40 mm); "sheet" packs them on A4, three across.
 */
export async function printLabels(labels: LabelInput[], mode: "label" | "sheet" = "label") {
  const w = window.open("", "_blank");
  if (!w) {
    alert("Please allow pop-ups for this site to print labels.");
    return;
  }
  w.document.write("<!doctype html><title>Preparing labels…</title><body style=\"font:14px Arial;padding:20px\">Preparing labels…</body>");
  const [{ default: QRCode }, { code128Svg }] = await Promise.all([import("qrcode"), import("./barcode")]);
  const cells: string[] = [];
  for (const label of labels) {
    const qr = await QRCode.toDataURL(label.code, { margin: 0, width: 200, errorCorrectionLevel: "M" });
    const cell = `<div class="l"><b>${escHtml(label.title)}</b><div class="row"><img src="${qr}" alt=""><div class="bc">${code128Svg(label.code, { height: 40 })}</div></div><code>${escHtml(label.code)}</code>${label.caption ? `<small>${escHtml(label.caption)}</small>` : ""}</div>`;
    for (let n = 0; n < Math.max(1, Math.min(label.copies ?? 1, 500)); n++) cells.push(cell);
  }
  const page = mode === "sheet" ? "@page{size:A4;margin:8mm}.sheet{display:grid;grid-template-columns:repeat(3,1fr);gap:2mm}.l{height:34mm;border:0.2mm dashed #bbb}" : "@page{size:60mm 40mm;margin:0}.l{width:60mm;height:40mm;page-break-after:always}";
  w.document.open();
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Barcode labels</title>
<style>${page}body{margin:0;font:11px Arial,sans-serif;color:#000}
.l{box-sizing:border-box;padding:2mm 3mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1mm;overflow:hidden;break-inside:avoid}
.l b{font-size:10.5px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row{display:flex;align-items:center;gap:2mm;width:100%}.row img{width:14mm;height:14mm;flex:none}
.bc{flex:1;height:14mm}.bc svg{width:100%;height:100%;display:block}
code{font:700 11px monospace;letter-spacing:1px}small{color:#444;font-size:8.5px}</style></head>
<body><div class="${mode === "sheet" ? "sheet" : ""}">${cells.join("")}</div>
<script>window.onload=()=>setTimeout(()=>window.print(),150);</script></body></html>`);
  w.document.close();
}

/** One label — stock barcode, shelf tag. */
export function printLabel(label: { title: string; code: string; caption?: string }) {
  return printLabels([label], "label");
}
