import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const absolute = (name) => fileURLToPath(new URL(name, root));
const read = (name) => readFileSync(absolute(name), "utf8");
const fileLink = (file, label = file) => `[${label}](<${file}>)`;
const sorted = (values) => [...new Set(values)].sort((a, b) => a.localeCompare(b, "en"));

function files(directory, excluded = new Set()) {
  return readdirSync(absolute(directory), { withFileTypes: true })
    .filter((entry) => !entry.isSymbolicLink())
    .flatMap((entry) => {
      const name = `${directory}/${entry.name}`;
      if (excluded.has(name)) return [];
      return entry.isDirectory() ? files(name, excluded) : entry.isFile() ? [name] : [];
    })
    .sort((a, b) => a.localeCompare(b, "en"));
}

function appPath(file) {
  const segments = file.slice("src/app/".length).split("/").slice(0, -1)
    .filter((segment) => !(segment.startsWith("(") && segment.endsWith(")")) && !segment.startsWith("@"));
  return "/" + segments.join("/");
}

function methods(source) {
  const direct = [...source.matchAll(/\bexport\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)].map((match) => match[1]);
  const reexports = [...source.matchAll(/\bexport\s*\{([^}]+)\}/g)].flatMap((match) =>
    match[1].split(",").map((entry) => entry.trim().split(/\s+as\s+/).at(-1)).filter((verb) => /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/.test(verb)),
  );
  return sorted([...direct, ...reexports]);
}

function controllerTargets(source) {
  return sorted([...source.matchAll(/\bexport\s+const\s+(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s*=\s*([\w]+Controller\.[\w]+)/g)].map((match) => match[1]));
}

function modelNames(source) {
  return sorted([...source.matchAll(/\bmodel(?:<[^;\n>]+>)?\s*\(\s*["']([\w]+)["']/g)].map((match) => match[1]));
}

function modelReferences(source) {
  return sorted([...source.matchAll(/\bref\s*:\s*["']([\w]+)["']/g)].map((match) => match[1]));
}

const sourceFiles = files("src");
const app = sourceFiles.filter((name) => name.startsWith("src/app/"));
const pages = app.filter((name) => /(?:^|\/)page\.[jt]sx?$/.test(name));
const handlers = app.filter((name) => /(?:^|\/)route\.[jt]sx?$/.test(name));
const layouts = app.filter((name) => /(?:^|\/)(?:layout|loading|error|not-found|template|default|global-error)\.[jt]sx?$/.test(name));
const models = files("src/backend/models").filter((name) => /\.[jt]s$/.test(name));
const services = files("src/backend/services").filter((name) => /\.[jt]s$/.test(name));
const controllers = files("src/backend/controllers").filter((name) => /\.[jt]s$/.test(name));
const validators = files("src/backend/validators").filter((name) => /\.[jt]s$/.test(name));
const components = files("src/components").filter((name) => /\.[jt]sx?$/.test(name));
const backendLib = files("src/backend/lib").filter((name) => /\.[cm]?[jt]sx?$/.test(name));
const sharedLib = files("src/lib").filter((name) => /\.[cm]?[jt]sx?$/.test(name));
const migrations = files("migrations").filter((name) => /\.[cm]?js$/.test(name));
const deployment = files("deploy", new Set(["deploy/windows/stage", "deploy/windows/dist"]));
const windowsRuntime = files("release/runtime");
const supportScripts = files("scripts");
const automation = files(".github/workflows");
const publicFiles = files("public");
const listedSource = new Set([
  ...pages, ...handlers, ...layouts, ...models, ...services, ...controllers,
  ...validators, ...components, ...backendLib, ...sharedLib,
]);
const otherSource = sourceFiles.filter((name) => !listedSource.has(name));

const modelByName = new Map();
for (const file of models) {
  for (const model of modelNames(read(file))) {
    if (!modelByName.has(model)) modelByName.set(model, file);
  }
}

const lines = [
  "# Sabaq source inventory",
  "",
  "Generated from the local checkout, including current work. Production status and business relationships are in the [system graph](SYSTEM-MAP.md).",
  "",
  "Regenerate with `node scripts/update-system-map.mjs`. Check for additions, removals or changed route mappings with `node scripts/update-system-map.mjs --check`.",
  "",
  `**Coverage:** ${pages.length} page entry files · ${handlers.length} HTTP handler files · ${layouts.length} route scaffolding files · ${services.length} services · ${controllers.length} controllers · ${models.length} model/schema files · ${modelByName.size} literal model registrations · ${validators.length} validators · ${components.length} UI components.`,
  "",
  `Every file under src is listed (${sourceFiles.length} total). Deployment scripts, runtime, migrations, tests, workflows and public assets also have their own lists below.`,
  "",
  "Routes below are derived from App Router filenames. A handler marked “inspect source” uses an export shape the index does not infer. Model references are literal schema refs; dynamic references and app-side joins are explained in the system graph. The index includes source paths for both.",
  "",
  "## Page routes",
  "",
  "| URL | Source |",
  "| --- | --- |",
  ...pages.map((file) => `| \`${appPath(file)}\` | ${fileLink(file)} |`),
  "",
  "## HTTP routes",
  "",
  "| URL | Methods | Delegated handlers, where statically visible | Source |",
  "| --- | --- | --- | --- |",
  ...handlers.map((file) => {
    const source = read(file);
    return `| \`${appPath(file)}\` | ${methods(source).join(", ") || "Inspect source"} | ${controllerTargets(source).join(", ") || "Inline or re-export"} | ${fileLink(file)} |`;
  }),
  "",
  "## Route layouts and scaffolding",
  "",
  ...layouts.map((file) => `- ${fileLink(file)}`),
  "",
  "## Data models and direct references",
  "",
  "| Schema file | Literal model registrations | References used in the file |",
  "| --- | --- | --- |",
  ...models.map((file) => {
    const source = read(file);
    const refs = modelReferences(source).map((name) => modelByName.has(name) ? fileLink(modelByName.get(name), name) : name);
    return `| ${fileLink(file)} | ${modelNames(source).join(", ") || "Schema or helpers"} | ${refs.join(", ") || "—"} |`;
  }),
];

for (const [heading, entries] of [
  ["Business services", services], ["HTTP controllers", controllers], ["Input validators", validators],
  ["Backend shared logic", backendLib], ["Shared application logic", sharedLib], ["UI components", components],
  ["Other application source and assets", otherSource], ["Database migrations", migrations],
  ["Deployment source", deployment], ["Windows runtime source", windowsRuntime],
  ["Development scripts and tests", supportScripts], ["GitHub workflows", automation], ["Public assets", publicFiles],
]) {
  lines.push("", "## " + heading, "", ...entries.map((file) => `- ${fileLink(file)}`));
}

const output = lines.join("\n") + "\n";
const destination = "SYSTEM-INDEX.md";
if (process.argv.includes("--check")) {
  if (read(destination).replaceAll("\r\n", "\n") !== output) {
    console.error("SYSTEM-INDEX.md is out of date. Run node scripts/update-system-map.mjs");
    process.exitCode = 1;
  } else {
    console.log(`System index covers ${pages.length} pages, ${handlers.length} HTTP handler files, ${models.length} schema files and ${services.length} services.`);
  }
} else {
  writeFileSync(absolute(destination), output);
  console.log("Generated " + destination);
}
