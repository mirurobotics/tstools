import type { Rule } from "eslint";

type FunctionType =
  "ArrowFunctionExpression" | "FunctionDeclaration" | "FunctionExpression";
export type FunctionNode = Extract<Rule.Node, { type: FunctionType }>;
type KeyedType = "MethodDefinition" | "Property" | "PropertyDefinition";
type KeyedNode = Extract<Rule.Node, { type: KeyedType }>;

export const FUNCTION_TYPES = new Set([
  "ArrowFunctionExpression",
  "FunctionDeclaration",
  "FunctionExpression",
]);

export function functionLabel(node: FunctionNode): string {
  const name = functionName(node);
  return name === undefined ? "function" : `function \`${name}\``;
}

export function functionName(node: FunctionNode): string | undefined {
  if (node.type !== "ArrowFunctionExpression" && node.id) {
    return node.id.name;
  }
  const { parent } = node;
  if (parent.type === "VariableDeclarator") {
    return "name" in parent.id ? parent.id.name : undefined;
  }
  switch (parent.type) {
    case "MethodDefinition":
    case "Property":
    case "PropertyDefinition":
      return keyName(parent);
    default:
      return undefined;
  }
}

function keyName(node: KeyedNode): string | undefined {
  if (node.computed || !("name" in node.key)) {
    return undefined;
  }
  const prefix = node.key.type === "PrivateIdentifier" ? "#" : "";
  return `${prefix}${node.key.name}`;
}
