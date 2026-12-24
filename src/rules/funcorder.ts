import type { Rule, Scope, SourceCode } from "eslint";

import type {
  ClassMember,
  Definition,
  FreeFunction,
  Method,
} from "./callgraph.js";
import { misplaced } from "./callgraph.js";
import type { FunctionNode } from "./functionnode.js";
import { isTypeWrapper, propertyKey } from "./nodeshape.js";

type MemberNode = Extract<Rule.Node, { type: "MemberExpression" }>;

type NodeIndex = Map<Scope.Scope["block"], Definition>;

const DEFAULT_EXPORT = "default";
export const EXPORTS = new Set([
  "ExportDefaultDeclaration",
  "ExportNamedDeclaration",
]);
const THIS_MEMBER = "MemberExpression[object.type='ThisExpression']";
const WRITE_PARENTS = new Set(["ArrayPattern", "RestElement"]);
const WRITE_LEFTS = new Set([
  "AssignmentExpression",
  "AssignmentPattern",
  "ForInStatement",
  "ForOfStatement",
]);
const RECEIVERS = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "PropertyDefinition",
  "StaticBlock",
]);

export const funcorder: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Place each function below its last caller" },
    schema: [],
    messages: {
      misplaced:
        "function `{{callee}}` should be below its last caller `{{caller}}`",
    },
  },
  create(context) {
    const definitions: Definition[] = [];
    const members: MemberNode[] = [];
    const collect = (node: FunctionNode): void => {
      const definition = toDefinition(node);
      if (definition !== undefined) {
        definitions.push(definition);
      }
    };
    return {
      ArrowFunctionExpression: collect,
      FunctionDeclaration: collect,
      FunctionExpression: collect,
      [THIS_MEMBER]: (node: MemberNode): void => {
        members.push(node);
      },
      "Program:exit": (): void => {
        addCallees(context.sourceCode, definitions, members);
        for (const { callee, caller } of misplaced(definitions)) {
          context.report({
            node: callee.node,
            messageId: "misplaced",
            data: { callee: callee.name, caller: caller.name },
          });
        }
      },
    };
  },
};

function toDefinition(node: FunctionNode): Definition | undefined {
  const { parent } = unwrapType(node);
  switch (parent?.type) {
    case "MethodDefinition":
    case "PropertyDefinition":
      return methodDefinition(node, parent);
    default:
      return freeFunction(node, parent);
  }
}

function methodDefinition(
  node: FunctionNode,
  member: ClassMember,
): Method | undefined {
  const owner = member.parent.parent;
  const key = memberName(member);
  if (owner?.type !== "ClassDeclaration" || !owner.id || key === undefined) {
    return undefined;
  }
  const name = `${owner.id.name}.${key}`;
  return { kind: "method", key, name, owner, member, node, callees: new Set() };
}

function freeFunction(
  node: FunctionNode,
  parent: Rule.Node | null,
): FreeFunction | undefined {
  const declaration = node.type === "FunctionDeclaration" ? node : parent;
  const name = topLevelName(declaration);
  if (declaration === null || name === undefined) {
    return undefined;
  }
  return { kind: "function", name, declaration, node, callees: new Set() };
}

function topLevelName(declaration: Rule.Node | null): string | undefined {
  if (declaration?.type === "ExportDefaultDeclaration") {
    return DEFAULT_EXPORT;
  }
  if (declaration?.type === "FunctionDeclaration") {
    return isTopLevel(declaration.parent)
      ? (declaration.id?.name ?? DEFAULT_EXPORT)
      : undefined;
  }
  if (declaration?.type !== "VariableDeclarator") {
    return undefined;
  }
  if (declaration.id.type !== "Identifier") {
    return undefined;
  }
  return isTopLevel(declaration.parent.parent)
    ? declaration.id.name
    : undefined;
}

function isTopLevel(node: Rule.Node | null): boolean {
  if (node !== null && EXPORTS.has(node.type)) {
    return isTopLevel(node.parent);
  }
  return node?.type === "Program";
}

function addCallees(
  sourceCode: SourceCode,
  definitions: Definition[],
  members: MemberNode[],
): void {
  const byNode: NodeIndex = new Map(
    definitions.map((definition) => [definition.node, definition] as const),
  );
  addReferenceCallees(sourceCode, definitions, byNode);
  addMemberCallees(definitions, byNode, members);
}

function addReferenceCallees(
  sourceCode: SourceCode,
  definitions: Definition[],
  byNode: NodeIndex,
): void {
  for (const callee of definitions) {
    for (const reference of readReferences(sourceCode, callee)) {
      callerOf(byNode, reference.from)?.callees.add(callee);
    }
  }
}

function readReferences(
  sourceCode: SourceCode,
  definition: Definition,
): Scope.Reference[] {
  if (definition.kind === "method") {
    return [];
  }
  const { declaration, name } = definition;
  return sourceCode
    .getDeclaredVariables(declaration)
    .filter((variable) => variable.name === name)
    .flatMap((variable) => variable.references)
    .filter((reference) => isValueRead(sourceCode, reference));
}

function isValueRead(
  sourceCode: SourceCode,
  reference: Scope.Reference,
): boolean {
  const { identifier } = reference;
  if (identifier.type !== "Identifier") {
    return reference.isRead();
  }
  const ancestors: { type: string }[] = sourceCode.getAncestors(identifier);
  const user = ancestors.findLast(({ type }) => type !== "TSQualifiedName");
  return reference.isRead() && user?.type !== "TSTypeQuery";
}

function callerOf(
  byNode: NodeIndex,
  scope: Scope.Scope | null,
): Definition | undefined {
  for (let current = scope; current !== null; current = current.upper) {
    const caller = byNode.get(current.block);
    if (caller !== undefined) {
      return caller;
    }
  }
  return undefined;
}

function addMemberCallees(
  definitions: Definition[],
  byNode: NodeIndex,
  members: MemberNode[],
): void {
  for (const member of members) {
    const caller = memberCaller(byNode, member);
    if (caller === undefined) {
      continue;
    }
    for (const callee of methodsNamed(definitions, caller, member)) {
      caller.callees.add(callee);
    }
  }
}

function memberCaller(
  byNode: NodeIndex,
  member: MemberNode,
): Method | undefined {
  const receiver = receiverOf(member.parent);
  const caller = receiver === null ? undefined : byNode.get(receiver);
  return caller?.kind === "method" ? caller : undefined;
}

function receiverOf(node: Rule.Node | null): Rule.Node | null {
  return node === null || isReceiver(node) ? node : receiverOf(node.parent);
}

function isReceiver(node: Rule.Node): boolean {
  if (node.type === "ArrowFunctionExpression") {
    return unwrapType(node).parent?.type === "PropertyDefinition";
  }
  return RECEIVERS.has(node.type);
}

function methodsNamed(
  definitions: Definition[],
  caller: Method,
  member: MemberNode,
): Definition[] {
  const key = memberName(member);
  if (key === undefined || isWritten(member)) {
    return [];
  }
  return definitions.filter((definition) =>
    isNamedSibling(definition, caller, key),
  );
}

function isNamedSibling(
  definition: Definition,
  caller: Method,
  key: string,
): boolean {
  if (definition.kind !== "method" || definition.key !== key) {
    return false;
  }
  const { member, owner } = definition;
  if (owner !== caller.owner || member.static !== caller.member.static) {
    return false;
  }
  return isPlainMethod(member);
}

function memberName(node: ClassMember | MemberNode): string | undefined {
  const key = propertyKey(node);
  if (node.computed) {
    return undefined;
  }
  if (key.type === "PrivateIdentifier") {
    return `#${key.name}`;
  }
  if (key.type === "Literal") {
    return typeof key.value === "string" ? key.value : undefined;
  }
  return key.type === "Identifier" ? key.name : undefined;
}

function isWritten(member: MemberNode): boolean {
  const target = unwrapType(member);
  const { parent } = target;
  if (parent?.type === "UnaryExpression") {
    return parent.operator === "delete";
  }
  if (parent?.type === "Property") {
    return parent.parent.type === "ObjectPattern" && parent.value === target;
  }
  if (parent?.type === "AssignmentExpression" && parent.operator !== "=") {
    return false;
  }
  if (parent !== null && WRITE_LEFTS.has(parent.type)) {
    return "left" in parent && parent.left === target;
  }
  return parent !== null && WRITE_PARENTS.has(parent.type);
}

function unwrapType(node: Rule.Node): Rule.Node {
  const { parent } = node;
  return isTypeWrapper(parent) ? unwrapType(parent) : node;
}

function isPlainMethod(member: ClassMember): boolean {
  return member.type === "PropertyDefinition" || member.kind === "method";
}
