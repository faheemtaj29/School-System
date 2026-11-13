/** Download the currently visible register. Escape spreadsheet formulas as plain text. */
export function downloadCsv(filename: string, headings: string[], rows: (string | number | undefined | null)[][]) {
  const cell = (value: string | number | undefined | null) => {
    const text = String(value ?? "");
    const safe = /^[\s]*[=+@-]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const csv = "\uFEFF" + [headings, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
