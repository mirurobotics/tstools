import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

import { funccomment } from "../../rules/funccomment.js";

export default defineConfig(
  globalIgnores(["dist/", "coverage/"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    plugins: { miru: { rules: { funccomment } } },
    rules: { "miru/funccomment": "error" },
  },
);
