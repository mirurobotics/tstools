import type { Rule } from "eslint";

type Callee = Extract<Rule.Node, { type: "CallExpression" }>["callee"];
type Member = Extract<Rule.Node, { type: "MemberExpression" }>;

export function isExpect(node: Callee): boolean {
  return (
    isIdentifier(node, "expect") ||
    (node.type === "MemberExpression" &&
      !node.computed &&
      isIdentifier(node.property, "soft") &&
      isIdentifier(node.object, "expect"))
  );
}

function isIdentifier(
  node: Callee | Member["property"],
  name: string,
): boolean {
  return node.type === "Identifier" && node.name === name;
}
