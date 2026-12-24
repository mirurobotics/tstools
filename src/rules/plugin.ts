import type { Linter } from "eslint";

import { CODE_EXTENSIONS } from "../extensions.js";
import { commentedcode } from "./commentedcode.js";
import { doclen } from "./doclen.js";
import { docrestate } from "./docrestate.js";
import { errfmt } from "./errfmt.js";
import { errmsgassert } from "./errmsgassert.js";
import { exprwrap } from "./exprwrap.js";
import { fieldassert } from "./fieldassert.js";
import { funccomment } from "./funccomment.js";
import { funclen } from "./funclen.js";
import { funcorder } from "./funcorder.js";
import { genericname } from "./genericname.js";
import { mutableglobal } from "./mutableglobal.js";
import { namelen } from "./namelen.js";
import { privdoc } from "./privdoc.js";
import { retvals } from "./retvals.js";
import { straycomment } from "./straycomment.js";
import { testskip } from "./testskip.js";
import { todoissue } from "./todoissue.js";
import { varname } from "./varname.js";

const rules = {
  commentedcode,
  doclen,
  docrestate,
  errfmt,
  errmsgassert,
  exprwrap,
  fieldassert,
  funccomment,
  funclen,
  funcorder,
  genericname,
  mutableglobal,
  namelen,
  privdoc,
  retvals,
  straycomment,
  testskip,
  todoissue,
  varname,
};
export const TEST_FILES = [
  `**/*.{test,spec}.${CODE_EXTENSIONS}`,
  "**/test/**",
  "**/tests/**",
  "**/__tests__/**",
];

export const miruConfig: Linter.Config[] = [
  {
    plugins: { miru: { rules } },
    rules: Object.fromEntries(
      Object.keys(rules).map((name) => [`miru/${name}`, "error"] as const),
    ),
  },
  {
    files: TEST_FILES,
    rules: { "miru/varname": ["error", { allow: ["tc"] }] },
  },
  {
    ignores: TEST_FILES,
    rules: { "miru/errmsgassert": "off", "miru/fieldassert": "off" },
  },
];
