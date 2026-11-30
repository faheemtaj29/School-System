/**
 * Turns any print page of this app (/print/...) into a real PDF file, using the Chrome or Edge
 * that is already installed on the server — the same engine as "Print / Save PDF", so the PDF is
 * exactly what the school sees on paper. The page is opened as the person who asked for it, so
 * the usual permissions apply.
 */
import { existsSync } from "fs";

const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/snap/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];

export function findBrowser() {
  return CANDIDATES.find((p): p is string => !!p && existsSync(p)) || null;
}

/** Only this app's own print pages may be rendered. */
export function isPrintPath(path: string) {
  return /^\/print\/[a-z0-9-]+(\/[a-zA-Z0-9_-]+)*(\?[^#\s]*)?$/.test(path) && !path.includes("..");
}

export async function renderPdf(path: string, cookie: string, internalBase: string) {
  if (!isPrintPath(path)) throw new Error("This page cannot be turned into a PDF");
  const executablePath = findBrowser();
  if (!executablePath) throw new Error("No Chrome or Edge found on this computer. Install Google Chrome, or set CHROME_PATH in .env.local");
  const puppeteer = (await import("puppeteer-core")).default;
  // Chrome's sandbox is unavailable on many Windows school PCs, so it stays off there.
  // On Linux/cloud it is enabled by default; set PUPPETEER_SANDBOX=1 to force it on Windows.
  const useSandbox = process.platform !== "win32" || process.env.PUPPETEER_SANDBOX === "1";
  const args = ["--disable-gpu", ...(useSandbox ? [] : ["--no-sandbox"])];
  const browser = await puppeteer.launch({ executablePath, headless: true, args });
  try {
    const page = await browser.newPage();
    const url = new URL(path, internalBase);
    const session = /(?:^|;\s*)school_session=([^;]+)/.exec(cookie)?.[1];
    if (session) await page.setCookie({ name: "school_session", value: decodeURIComponent(session), url: url.origin, httpOnly: true });
    await page.emulateMediaType("print");
    await page.goto(url.toString(), { waitUntil: "networkidle0", timeout: 45000 });
    // The document is drawn after its data arrives; wait for the pages (or an error message).
    await page.waitForSelector(".doc-page, .alert.err", { timeout: 30000 });
    const failed = await page.$(".alert.err");
    if (failed) throw new Error((await page.evaluate((el) => el.textContent || "", failed)).trim() || "The document could not be prepared");
    await new Promise((r) => setTimeout(r, 400));
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
