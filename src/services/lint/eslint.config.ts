import { builtinModules } from "node:module";

import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import globals from "globals";
import tseslint from "typescript-eslint";

import { miruConfig } from "../../rules/plugin.js";
import { CODE_FILES, TEST_FILES } from "../../sourcefiles.js";

const IMPORT_GROUPS = [
  ["^\\u0000"],
  ["^node:", `^(${builtinModules.join("|")})(/|\\u0000|$)`],
  ["^@?\\w"],
  ["^@mirurobotics/"],
  ["^", "^\\."],
];

const PROGRAM_EXITS = ["exit", "abort"];
const PROGRAM_EXIT_MESSAGE =
  "Set process.exitCode and let the program finish, or throw.";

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
      "no-restricted-properties": [
        "error",
        ...PROGRAM_EXITS.map((property) => ({
          object: "process",
          property,
          message: PROGRAM_EXIT_MESSAGE,
        })),
      ],
      "no-restricted-imports": [
        "error",
        ...["node:process", "process"].map((name) => ({
          name,
          importNames: PROGRAM_EXITS,
          message: `Import process as the default. ${PROGRAM_EXIT_MESSAGE}`,
        })),
      ],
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
      "no-restricted-imports": "off",
      "no-restricted-properties": "off",
      "react-hooks/rules-of-hooks": "off",
    },
  },
  {
    files: ["**/bin/**", "**/scripts/**", ["**/{main,cli}.*", CODE_FILES]],
    rules: { "no-console": "off" },
  },
);
