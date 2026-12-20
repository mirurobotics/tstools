import type { Linter } from "eslint";

import { funccomment } from "./funccomment.js";
import { funclen } from "./funclen.js";

const rules = { funccomment, funclen };

export const miruConfig: Linter.Config = {
  plugins: { miru: { rules } },
  rules: Object.fromEntries(
    Object.keys(rules).map((name) => [`miru/${name}`, "error"] as const),
  ),
};
