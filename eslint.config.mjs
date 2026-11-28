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
    // Не наш код: сборки Android, серверные функции под Deno (проверяются через deno check), служебные файлы
    "android/**",
    "supabase/functions/**",
    "capacitor-www/**",
    "public/sw.js",
  ]),
]);

export default eslintConfig;
