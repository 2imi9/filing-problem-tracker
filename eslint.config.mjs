import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // What a Playwright run leaves behind.
    "playwright-report/**",
    "test-results/**",
    ".review-shots/**",
    ".review-tmp/**",
    // The demo page: its js files are parts of one function, joined by scripts/build-space.sh.
    "demo/**",
    "space-build/**",
  ]),
]);

export default eslintConfig;
