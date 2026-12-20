import type { Linter } from "eslint";

import { funclen } from "./funclen.js";
import { todoissue } from "./todoissue.js";
import { varname } from "./varname.js";

const rules = { funclen, todoissue, varname };

export const miruConfig: Linter.Config = {
  plugins: { miru: { rules } },
  rules: Object.fromEntries(
    Object.keys(rules).map((name) => [`miru/${name}`, "error"] as const),
  ),
};
