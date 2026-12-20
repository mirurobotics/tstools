import type { Linter } from "eslint";

import { funccomment } from "./funccomment.js";
import { funclen } from "./funclen.js";
import { funcorder } from "./funcorder.js";
import { todoissue } from "./todoissue.js";

const rules = { funccomment, funclen, funcorder, todoissue };

export const miruConfig: Linter.Config = {
  plugins: { miru: { rules } },
  rules: Object.fromEntries(
    Object.keys(rules).map((name) => [`miru/${name}`, "error"] as const),
  ),
};
