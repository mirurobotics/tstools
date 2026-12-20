import type { Linter } from "eslint";

import { errfmt } from "./errfmt.js";
import { funclen } from "./funclen.js";

const rules = { errfmt, funclen };

export const miruConfig: Linter.Config = {
  plugins: { miru: { rules } },
  rules: Object.fromEntries(
    Object.keys(rules).map((name) => [`miru/${name}`, "error"] as const),
  ),
};
