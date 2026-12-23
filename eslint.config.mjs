import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

/**
 * Flat config. `next lint` was removed in Next.js 16, so linting runs through
 * the ESLint CLI — see the `lint` script in package.json.
 */
export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "data/**", "deploy/bundle/**"]),
]);
