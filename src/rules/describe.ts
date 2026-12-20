import type { Rule } from "eslint";

type Callee = Extract<Rule.Node, { type: "CallExpression" }>["callee"];

export function isDescribeCallback(node: Rule.Node): boolean {
  const { parent } = node;
  if (parent?.type !== "CallExpression") {
    return false;
  }
  const callee = rootCallee(parent.callee);
  return callee.type === "Identifier" && callee.name === "describe";
}

export function rootCallee(callee: Callee): Callee {
  switch (callee.type) {
    case "CallExpression":
      return rootCallee(callee.callee);
    case "MemberExpression":
      return rootCallee(callee.object);
    case "TaggedTemplateExpression":
      return rootCallee(callee.tag);
    default:
      return callee;
  }
}
