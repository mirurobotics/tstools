import type { Rule } from "eslint";

import { identifierKeyName } from "./nodeshape.js";

type Callee = Extract<Rule.Node, { type: "CallExpression" }>["callee"];
type Identifier = Extract<Callee, { type: "Identifier" }>;

export const EQUALITY_MATCHERS = new Set(["toBe", "toEqual", "toStrictEqual"]);

export function isExpect(node: Callee): boolean {
  if (isIdentifier(node, "expect")) {
    return true;
  }
  if (node.type !== "MemberExpression") {
    return false;
  }
  return (
    identifierKeyName(node) === "soft" && isIdentifier(node.object, "expect")
  );
}

export function isAssert(node: Callee): node is Identifier {
  return isIdentifier(node, "assert");
}

function isIdentifier(node: Callee, name: string): boolean {
  return node.type === "Identifier" && node.name === name;
}
