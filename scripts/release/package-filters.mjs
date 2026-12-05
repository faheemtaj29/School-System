import path from "node:path";

const isEnvFile = (src) => /^\.env/.test(path.basename(src));

export function includeStandaloneEntry(src, standaloneRoot) {
  if (isEnvFile(src)) return false;
  const relative = path.relative(standaloneRoot, src).split(path.sep);
  return relative[0] !== "uploads" && !(relative[0] === "public" && relative[1] === "uploads");
}

export function includePublicEntry(src, publicRoot) {
  if (isEnvFile(src)) return false;
  return path.relative(publicRoot, src).split(path.sep)[0] !== "uploads";
}
