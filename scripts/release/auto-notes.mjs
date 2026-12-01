// Writes the next release entry into src/backend/data/releases.json from the commit messages
// since the last release, so nobody has to write version notes by hand.
//   node scripts/release/auto-notes.mjs --latest 0.2.4 --since v0.2.4      (prints the new version)
// Used by .github/workflows/release.yml. Anyone who pushes code (you, ChatGPT, another tool) gets a release.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i === -1 ? undefined : process.argv[i + 1]; };
const file = arg("file") ?? "src/backend/data/releases.json";

export const nextPatch = (v) => { const [a, b, c] = v.split(".").map(Number); return `${a}.${b}.${c + 1}`; };
const clean = (s) => {
  const t = s.replace(/\s+/g, " ").replace(/^(feat|fix|chore|docs|refactor)(\([^)]*\))?:\s*/i, "").trim().slice(0, 200);
  return t ? t[0].toUpperCase() + t.slice(1) : t;
};

export function buildEntry({ version, subjects, now = new Date() }) {
  const wanted = subjects.map(clean).filter((s) => s && !/^merge\b/i.test(s) && !/\[skip ci\]/i.test(s) && !/^release \d/i.test(s));
  const fixes = wanted.filter((s) => /\b(fix|fixed|fixes|bug|resolve|repair|correct|restore|restored)\b/i.test(s));
  const others = wanted.filter((s) => !fixes.includes(s));
  const feature = (others[0] || "Maintenance and reliability improvements.").padEnd(10, ".");
  const bugFixes = fixes.length ? fixes.slice(0, 5).map((s) => s.padEnd(10, ".")) : ["Stability and reliability improvements."];
  return { version, publishedAt: now.toISOString().replace(/\.\d+Z$/, "Z"), feature, bugFixes };
}

if (process.argv[1] && process.argv[1].endsWith("auto-notes.mjs")) {
  const latest = arg("latest");
  const since = arg("since");
  if (!/^\d+\.\d+\.\d+$/.test(latest ?? "")) throw new Error("Pass --latest MAJOR.MINOR.PATCH.");
  const subjects = execFileSync("git", ["log", ...(since ? [`${since}..HEAD`] : ["-20"]), "--no-merges", "--format=%s"], { encoding: "utf8" })
    .split("\n").filter(Boolean);
  const version = nextPatch(latest);
  const entry = buildEntry({ version, subjects });
  const text = readFileSync(file, "utf8");
  const nl = text.includes("\r\n") ? "\r\n" : "\n";
  const start = text.indexOf("[");
  const updated = "[" + nl + "  " + JSON.stringify(entry) + "," + nl + text.slice(start + 1).replace(/^\r?\n/, "");
  JSON.parse(updated);
  writeFileSync(file, updated);
  console.log(version);
}
