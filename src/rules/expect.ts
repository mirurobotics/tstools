import type { Rule } from "eslint";

type Callee = Extract<Rule.Node, { type: "CallExpression" }>["callee"];
type Member = Extract<Rule.Node, { type: "MemberExpression" }>;
type Identifier = Extract<Callee, { type: "Identifier" }>;

export const EQUALITY_MATCHERS = new Set(["toBe", "toEqual", "toStrictEqual"]);

export function isExpect(node: Callee): boolean {
  return (
    isIdentifier(node, "expect") ||
    (node.type === "MemberExpression" &&
      !node.computed &&
      isIdentifier(node.property, "soft") &&
      isIdentifier(node.object, "expect"))
  );
}

export function isAssert(node: Callee): node is Identifier {
  return isIdentifier(node, "assert");
}

function isIdentifier(
  node: Callee | Member["property"],
  name: string,
): boolean {
  return node.type === "Identifier" && node.name === name;
}
