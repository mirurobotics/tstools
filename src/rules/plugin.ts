import type { Linter } from "eslint";

import { fieldassert } from "./fieldassert.js";
import { funccomment } from "./funccomment.js";
import { funclen } from "./funclen.js";
import { todoissue } from "./todoissue.js";

const rules = { fieldassert, funccomment, funclen, todoissue };

export const miruConfig: Linter.Config = {
  plugins: { miru: { rules } },
  rules: Object.fromEntries(
    Object.keys(rules).map((name) => [`miru/${name}`, "error"] as const),
  ),
};
