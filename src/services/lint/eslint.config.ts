import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

import { funcorder } from "../../rules/funcorder.js";

export default defineConfig(
  globalIgnores(["dist/", "coverage/"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    plugins: { miru: { rules: { funcorder } } },
    rules: { "miru/funcorder": "error" },
  },
);
