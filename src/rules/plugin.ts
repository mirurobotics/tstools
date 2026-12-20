import type { Linter } from "eslint";

import { funclen } from "./funclen.js";
import { funcorder } from "./funcorder.js";

const rules = { funclen, funcorder };

export const miruConfig: Linter.Config = {
  plugins: { miru: { rules } },
  rules: Object.fromEntries(
    Object.keys(rules).map((name) => [`miru/${name}`, "error"] as const),
  ),
};
