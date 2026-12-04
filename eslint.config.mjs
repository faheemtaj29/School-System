import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Node CommonJS maintenance scripts legitimately use require().
  {
    files: ["scripts/**/*.cjs", "scripts/**/*.js", "deploy/**/*.cjs", "deploy/**/*.js"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  // Data-loading effects (fetch on mount, then setState) are used throughout the
  // app; keep the React Compiler hint visible without failing `npm run check`.
  {
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    rules: { "react-hooks/set-state-in-effect": "warn" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next*/**",
    "out/**",
    "build/**",
    // Signed release build output (built JS, not source).
    "dist/**",
    "deploy/windows/dist/**",
    "deploy/windows/stage/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
