import { builtinModules } from "node:module";

import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import globals from "globals";
import tseslint from "typescript-eslint";

import { CODE_EXTENSIONS } from "../../extensions.js";
import { miruConfig, TEST_FILES } from "../../rules/plugin.js";

const IMPORT_GROUPS = [
  ["^\\u0000"],
  ["^node:", `^(${builtinModules.join("|")})(/|\\u0000|$)`],
  ["^@?\\w"],
  ["^@mirurobotics/"],
  ["^", "^\\."],
];

export default defineConfig(
  globalIgnores(["dist/", "coverage/"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  miruConfig,
  {
    files: ["**/*.{cjs,js}"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.mjs"],
    languageOptions: { globals: globals.nodeBuiltin },
  },
  {
    files: ["**/*.jsx"],
    languageOptions: { globals: globals.browser },
  },
  {
    plugins: { "simple-import-sort": simpleImportSort },
    rules: {
      "simple-import-sort/imports": ["error", { groups: IMPORT_GROUPS }],
      "simple-import-sort/exports": "error",
      "max-lines": [
        "error",
        { max: 300, skipBlankLines: true, skipComments: true },
      ],
      "max-depth": ["error", { max: 2 }],
      "no-throw-literal": "error",
      "@typescript-eslint/max-params": ["error", { max: 6 }],
      "no-console": "error",
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      "@typescript-eslint/no-non-null-assertion": "error",
    },
  },
  {
    files: TEST_FILES,
    rules: {
      "@typescript-eslint/consistent-type-assertions": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
      "react-hooks/rules-of-hooks": "off",
    },
  },
  {
    files: [
      "**/bin/**",
      "**/scripts/**",
      ["**/{main,cli}.*", `**/*.${CODE_EXTENSIONS}`],
    ],
    rules: { "no-console": "off" },
  },
);
