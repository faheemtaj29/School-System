/** Printable, colourful flashcards and matching cards for early-years lessons. Opens the browser's print dialog. */
export type PrintableLesson = {
  topic: string;
  unit?: string;
  language?: string;
  interactive?: {
    symbol?: string;
    flashcards?: { front: string; back: string }[];
    matching?: { left: string; right: string }[];
    rhyme?: { title?: string; lines?: string[] };
  };
};

const COLORS = ["#fde7f3", "#e3f4f7", "#fef0e0", "#e3f2ec", "#eceefc", "#f0eafc"];
const EDGES = ["#d6338a", "#0b8aa3", "#ea7a1c", "#157a5c", "#4c5fd5", "#7a4cd5"];
const esc = (value: unknown) => String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

export function printableHtml(lessons: PrintableLesson[], title: string): string {
  let n = 0;
  const card = (front: string, back: string, rtl: boolean) => {
    const i = n++ % COLORS.length;
    return `<div class="card" style="background:${COLORS[i]};border-color:${EDGES[i]}" ${rtl ? 'dir="rtl"' : ""}><b>${esc(front)}</b><span>${esc(back)}</span></div>`;
  };
  const sections = lessons.map((lesson) => {
    const rtl = lesson.language === "urdu";
    const data = lesson.interactive || {};
    const cards = (data.flashcards || []).map((c) => card(c.front, c.back, rtl)).join("");
    const pairs = (data.matching || []).flatMap((p) => [card(p.left, "", rtl), card(p.right, "", false)]).join("");
    const rhyme = data.rhyme?.lines?.length ? `<div class="rhyme"><h3>${esc(data.rhyme.title || "Rhyme")}</h3>${data.rhyme.lines.map((l) => `<p>${esc(l)}</p>`).join("")}</div>` : "";
    if (!cards && !pairs && !rhyme) return "";
    return `<section><h2>${esc(lesson.unit || lesson.topic)}${lesson.unit ? ` · ${esc(lesson.topic)}` : ""}</h2>${cards ? `<div class="grid">${cards}</div>` : ""}${pairs ? `<h4>Play cards: cut out and match</h4><div class="grid">${pairs}</div>` : ""}${rhyme}</section>`;
  }).filter(Boolean).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    *{box-sizing:border-box}body{font-family:Segoe UI,Arial,sans-serif;margin:16px;color:#1b2540}
    h1{font-size:20px;margin:0 0 8px}h2{font-size:16px;margin:16px 0 8px;page-break-after:avoid}h4{margin:12px 0 6px}
    .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
    .card{border:3px dashed;border-radius:14px;min-height:130px;padding:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;page-break-inside:avoid}
    .card b{font-size:34px;line-height:1.1}.card span{font-size:22px;margin-top:6px}
    .rhyme{margin-top:12px;font-size:18px;page-break-inside:avoid}.rhyme p{margin:2px 0}
    section{page-break-inside:auto}@media print{body{margin:8mm}-webkit-print-color-adjust:exact;print-color-adjust:exact}
    </style></head><body><h1>${esc(title)}</h1>${sections || "<p>No cards in these lessons yet.</p>"}</body></html>`;
}

export function printCards(lessons: PrintableLesson[], title: string): boolean {
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) return false;
  win.document.open();
  win.document.write(printableHtml(lessons, title));
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 400);
  return true;
}
