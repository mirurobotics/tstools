import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

import { funclen } from "../../rules/funclen.js";

export default defineConfig(
  globalIgnores(["dist/", "coverage/"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    plugins: { miru: { rules: { funclen } } },
    rules: { "miru/funclen": "error" },
  },
);
