import type { Rule } from "eslint";

type Callee = Extract<Rule.Node, { type: "CallExpression" }>["callee"];

export function isExpect(node: Callee): boolean {
  return (
    isIdentifier(node, "expect") ||
    (node.type === "MemberExpression" &&
      !node.computed &&
      isIdentifier(node.property, "soft") &&
      isIdentifier(node.object, "expect"))
  );
}

export function isIdentifier(node: { type: string }, name: string): boolean {
  return node.type === "Identifier" && "name" in node && node.name === name;
}
