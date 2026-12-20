import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

import { miruConfig } from "../../rules/plugin.js";

export default defineConfig(
  globalIgnores(["dist/", "coverage/"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  miruConfig,
  {
    rules: {
      "max-lines": [
        "error",
        { max: 300, skipBlankLines: true, skipComments: true },
      ],
      "max-depth": ["error", { max: 2 }],
      "no-throw-literal": "error",
      "@typescript-eslint/max-params": ["error", { max: 6 }],
      "no-console": "error",
    },
  },
  {
    files: ["**/bin/**", "**/scripts/**", "**/main.*", "**/cli.*"],
    rules: { "no-console": "off" },
  },
);
