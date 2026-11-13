/**
 * Code 128 (subset B) barcode as an SVG string — no dependency, prints sharp at any size.
 * Handles printable ASCII (letters, digits, - / . and so on), which covers SKUs, voucher and roll numbers.
 */
const PATTERNS = (
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 " +
  "123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 " +
  "232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 " +
  "313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 " +
  "111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 " +
  "111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 " +
  "114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112"
).split(" ");

const START_B = 104;
const STOP = 106;

/** Keeps only characters Code 128-B can draw, so a stray symbol never breaks a label. */
export function barcodeSafe(text: string) {
  return text.replace(/[^\x20-\x7e]/g, "").trim();
}

export function code128Svg(text: string, options: { height?: number; module?: number; color?: string } = {}) {
  const value = barcodeSafe(text);
  if (!value) return "";
  const height = options.height ?? 40;
  const mod = options.module ?? 1.4;
  const color = options.color ?? "#000";
  const codes = [START_B, ...Array.from(value).map((c) => c.charCodeAt(0) - 32)];
  const checksum = codes.reduce((sum, code, i) => sum + code * (i === 0 ? 1 : i), 0) % 103;
  codes.push(checksum, STOP);
  let x = 10 * mod; // quiet zone
  let bars = "";
  for (const code of codes) {
    const widths = PATTERNS[code];
    for (let i = 0; i < widths.length; i++) {
      const w = Number(widths[i]) * mod;
      if (i % 2 === 0) bars += `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="${height}"/>`;
      x += w;
    }
  }
  const width = x + 10 * mod;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width.toFixed(2)} ${height}" preserveAspectRatio="none" fill="${color}" role="img" aria-label="Barcode ${value.replace(/[<>&"]/g, "")}">${bars}</svg>`;
}
