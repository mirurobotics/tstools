import type { Linter } from "eslint";

import { errfmt } from "./errfmt.js";
import { funccomment } from "./funccomment.js";
import { funclen } from "./funclen.js";
import { funcorder } from "./funcorder.js";
import { mutableglobal } from "./mutableglobal.js";
import { todoissue } from "./todoissue.js";

const rules = {
  errfmt,
  funccomment,
  funclen,
  funcorder,
  mutableglobal,
  todoissue,
};

export const miruConfig: Linter.Config = {
  plugins: { miru: { rules } },
  rules: Object.fromEntries(
    Object.keys(rules).map((name) => [`miru/${name}`, "error"] as const),
  ),
};
