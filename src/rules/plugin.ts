import type { Linter } from "eslint";

import { errfmt } from "./errfmt.js";
import { fieldassert } from "./fieldassert.js";
import { funccomment } from "./funccomment.js";
import { funclen } from "./funclen.js";
import { mutableglobal } from "./mutableglobal.js";
import { todoissue } from "./todoissue.js";

const rules = {
  errfmt,
  fieldassert,
  funccomment,
  funclen,
  mutableglobal,
  todoissue,
};

export const miruConfig: Linter.Config = {
  plugins: { miru: { rules } },
  rules: Object.fromEntries(
    Object.keys(rules).map((name) => [`miru/${name}`, "error"] as const),
  ),
};
