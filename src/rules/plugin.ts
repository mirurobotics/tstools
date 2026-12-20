import type { Linter } from "eslint";

import { funclen } from "./funclen.js";
import { mutableglobal } from "./mutableglobal.js";

const rules = { funclen, mutableglobal };

export const miruConfig: Linter.Config = {
  plugins: { miru: { rules } },
  rules: Object.fromEntries(
    Object.keys(rules).map((name) => [`miru/${name}`, "error"] as const),
  ),
};
