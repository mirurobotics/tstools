import type { Rule } from "eslint";

const FUNCTION_NODE_TYPES = [
  "ArrowFunctionExpression",
  "FunctionDeclaration",
  "FunctionExpression",
] as const;

type FunctionType = (typeof FUNCTION_NODE_TYPES)[number];
export type FunctionNode = Extract<Rule.Node, { type: FunctionType }>;
type KeyedType = "MethodDefinition" | "Property" | "PropertyDefinition";
type KeyedNode = Extract<Rule.Node, { type: KeyedType }>;

export const FUNCTION_TYPES: ReadonlySet<string> = new Set(FUNCTION_NODE_TYPES);

export function functionLabel(node: FunctionNode): string {
  const name = functionName(node);
  return name === undefined ? "function" : `function \`${name}\``;
}

<<<<<<< HEAD
export function functionName(node: FunctionNode): string | undefined {
=======
function functionName(node: FunctionNode): string | undefined {
>>>>>>> origin/main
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
