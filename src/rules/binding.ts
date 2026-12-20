import type { Scope, SourceCode } from "eslint";

type Identifier = Scope.Definition["name"];
type Node = Parameters<SourceCode["getAncestors"]>[0];

const MODULE_BLOCKS = new Set<string>(["Program", "TSModuleDeclaration"]);
const DECLARATION_FILE = /\.d\.[cm]?ts$/;

export function isDeclarationFile(filename: string): boolean {
  return DECLARATION_FILE.test(filename);
}

export function isAmbient(sourceCode: SourceCode, node: Node): boolean {
  return [...sourceCode.getAncestors(node), node].some(
    (ancestor) => "declare" in ancestor && ancestor.declare === true,
  );
}

export function isModuleScope(scope: Scope.Scope): boolean {
  return MODULE_BLOCKS.has(scope.block.type);
}

export function isBuiltin(sourceCode: SourceCode, name: Identifier): boolean {
  const reference = sourceCode
    .getScope(name)
    .references.find((candidate) => candidate.identifier === name);
  return (reference?.resolved?.defs.length ?? 0) === 0;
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
