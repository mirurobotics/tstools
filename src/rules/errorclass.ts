import type { Rule } from "eslint";

const ERROR_SUFFIX = "Error";
const CAPITAL_START = /^\p{Uppercase}/u;

type Reference = Extract<Rule.Node, { type: "NewExpression" }>["callee"];

export function isErrorClass(reference: Reference): boolean {
  switch (reference.type) {
    case "Identifier":
      return isErrorClassName(reference.name);
    case "MemberExpression":
      if (reference.computed || reference.property.type !== "Identifier") {
        return false;
      }
      return isErrorClassName(reference.property.name);
    default:
      return false;
  }
}

function isErrorClassName(name: string): boolean {
  return CAPITAL_START.test(name) && name.endsWith(ERROR_SUFFIX);
}
