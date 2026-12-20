import type { Rule, Scope, SourceCode } from "eslint";

type Identifier = Scope.Definition["name"];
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

const MODULE_BLOCKS = new Set<string>(["Program", "TSModuleDeclaration"]);
const FIELD_TYPES = new Set<string>(["AccessorProperty", "PropertyDefinition"]);
const TYPE_WRAPPERS: ReadonlySet<string> = new Set(WRAPPER_TYPES);
const DECLARATION_FILE = /\.d\.[cm]?ts$/;

export function isDeclarationFile(filename: string): boolean {
  return DECLARATION_FILE.test(filename);
}

export function isAmbient(sourceCode: SourceCode, node: Node): boolean {
  return [...sourceCode.getAncestors(node), node].some(isDeclared);
}

export function isInAmbientContext(
  sourceCode: SourceCode,
  node: Node,
): boolean {
  return [...sourceCode.getAncestors(node), node].some(
    (ancestor) => isDeclared(ancestor) && !FIELD_TYPES.has(ancestor.type),
  );
}

function isDeclared(node: Node): boolean {
  return "declare" in node && node.declare === true;
}

export function isRuleNode(node: object | null): node is Rule.Node {
  return node !== null && "parent" in node;
}

export function isModuleScope(scope: Scope.Scope): boolean {
  return MODULE_BLOCKS.has(scope.block.type);
}

export function isTypeWrapper<T extends { type: string }>(
  node: T | null | undefined,
): node is Extract<T, { type: TypeWrapperType }> {
  return TYPE_WRAPPERS.has(node?.type ?? "");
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

export function isBuiltin(sourceCode: SourceCode, name: Identifier): boolean {
  return definitions(sourceCode, name).length === 0;
}

export function isImportedOrGlobal(
  sourceCode: SourceCode,
  name: Identifier,
): boolean {
  return definitions(sourceCode, name).every(
    (definition) => definition.type === "ImportBinding",
  );
}

export function importSource(
  sourceCode: SourceCode,
  name: Identifier,
): string | undefined {
  const binding = definitions(sourceCode, name).find(
    (definition) => definition.type === "ImportBinding",
  );
  const parent = binding?.parent;
  return parent?.type === "ImportDeclaration"
    ? String(parent.source.value)
    : undefined;
}

export function isShorthandField(
  sourceCode: SourceCode,
  identifier: Identifier,
): boolean {
  const field = bindingParent(sourceCode, identifier);
  return field?.type === "Property" && field.shorthand;
}

export function parameterProperty(
  sourceCode: SourceCode,
  identifier: Identifier,
): { type: string } | undefined {
  const parent: { type: string } | undefined = bindingParent(
    sourceCode,
    identifier,
  );
  return parent?.type === "TSParameterProperty" ? parent : undefined;
}

function bindingParent(
  sourceCode: SourceCode,
  identifier: Identifier,
): Node | undefined {
  const ancestors = sourceCode.getAncestors(identifier);
  const parent = ancestors.at(-1);
  return parent?.type === "AssignmentPattern" ? ancestors.at(-2) : parent;
}

function definitions(
  sourceCode: SourceCode,
  name: Identifier,
): Scope.Definition[] {
  const reference = sourceCode
    .getScope(name)
    .references.find((candidate) => candidate.identifier === name);
  return reference?.resolved?.defs ?? [];
}
