import type { Rule } from "eslint";

import { identifierKeyName } from "./nodeshape.js";

const ERROR_SUFFIX = "Error";
const CAPITAL_START = /^\p{Uppercase}/u;

type Reference = Extract<Rule.Node, { type: "NewExpression" }>["callee"];

export function isErrorClass(reference: Reference): boolean {
  switch (reference.type) {
    case "Identifier":
      return isErrorClassName(reference.name);
    case "MemberExpression": {
      const name = identifierKeyName(reference);
      return name !== undefined && isErrorClassName(name);
    }
    default:
      return false;
  }
}

function isErrorClassName(name: string): boolean {
  return CAPITAL_START.test(name) && name.endsWith(ERROR_SUFFIX);
}
