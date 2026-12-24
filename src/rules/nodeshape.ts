import type { Rule, SourceCode } from "eslint";

type Node = Parameters<SourceCode["getAncestors"]>[0];
type Member = Extract<Node, { type: "MemberExpression" }>;
type KeyType = "MethodDefinition" | "Property" | "PropertyDefinition";
type Keyed = Member | Extract<Node, { type: KeyType }>;

const WRAPPER_TYPES = [
  "TSAsExpression",
  "TSNonNullExpression",
  "TSSatisfiesExpression",
  "TSTypeAssertion",
] as const;

type TypeWrapperType = (typeof WRAPPER_TYPES)[number];

export interface TypeWrapper<T> {
  type: TypeWrapperType;
  expression: T;
}

export interface TypeNode {
  type: string;
  elementTypes?: TypeNode[];
  operator?: string;
  typeAnnotation?: TypeNode;
  typeArguments?: { params: TypeNode[] };
  typeName?: { name?: string };
  types?: TypeNode[];
}

const TYPE_WRAPPERS: ReadonlySet<string> = new Set(WRAPPER_TYPES);

export function isRuleNode(node: object | null): node is Rule.Node {
  return node !== null && "parent" in node;
}

export function isTypeWrapper<T extends { type: string }>(
  node: T | null | undefined,
): node is Extract<T, { type: TypeWrapperType }> {
  return TYPE_WRAPPERS.has(node?.type ?? "");
}

export function isOverride(node: { type: string }): boolean {
  return "override" in node && node.override === true;
}

export function identifierKeyName(node: Keyed): string | undefined {
  const key = propertyKey(node);
  if (node.computed || key.type !== "Identifier") {
    return undefined;
  }
  return key.name;
}

export function propertyKey(node: Keyed): Member["property"] {
  return node.type === "MemberExpression" ? node.property : node.key;
}
