import type { Rule, Scope, SourceCode } from "eslint";

import { outermostAssertion } from "./funclen.js";

type FunctionType =
  "ArrowFunctionExpression" | "FunctionDeclaration" | "FunctionExpression";
type FunctionNode = Extract<Rule.Node, { type: FunctionType }>;
type MemberType = "MethodDefinition" | "PropertyDefinition";
type ClassMember = Extract<Rule.Node, { type: MemberType }>;
type MemberNode = Extract<Rule.Node, { type: "MemberExpression" }>;

interface Owner {
  node: Rule.Node;
  name: string;
}

interface Definition {
  key: string;
  owner: Owner | undefined;
  isStatic: boolean;
  node: FunctionNode;
  callees: Set<Definition>;
}

type NodeIndex = Map<Scope.Scope["block"], Definition>;

interface Misplacement {
  callee: Definition;
  caller: Definition;
}

const EXPORTS = new Set(["ExportDefaultDeclaration", "ExportNamedDeclaration"]);
const THIS_MEMBER = "MemberExpression[object.type='ThisExpression']";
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
            data: { callee: label(callee), caller: label(caller) },
          });
        }
      },
    };
  },
};

function toDefinition(node: FunctionNode): Definition | undefined {
  const { parent } = node;
  if (
    parent.type === "MethodDefinition" ||
    parent.type === "PropertyDefinition"
  ) {
    return methodDefinition(node, parent);
  }
  const key = topLevelName(node);
  if (key === undefined) {
    return undefined;
  }
  return {
    key,
    owner: undefined,
    isStatic: false,
    node,
    callees: new Set<Definition>(),
  };
}

function methodDefinition(
  node: FunctionNode,
  member: ClassMember,
): Definition | undefined {
  const owner = classOwner(member.parent.parent);
  const key = memberName(member);
  if (owner === undefined || key === undefined) {
    return undefined;
  }
  return {
    key,
    owner,
    isStatic: member.static,
    node,
    callees: new Set<Definition>(),
  };
}

function classOwner(node: Rule.Node | null): Owner | undefined {
  if (node?.type !== "ClassDeclaration" || !node.id) {
    return undefined;
  }
  return { node, name: node.id.name };
}

function topLevelName(node: FunctionNode): string | undefined {
  if (node.type === "FunctionDeclaration") {
    return isTopLevel(node.parent) ? node.id?.name : undefined;
  }
  const { parent } = outermostAssertion(node);
  if (parent?.type !== "VariableDeclarator") {
    return undefined;
  }
  const { id } = parent;
  if (id.type !== "Identifier" || !isTopLevel(parent.parent.parent)) {
    return undefined;
  }
  return id.name;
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
  const { node, key, owner } = definition;
  const declaration =
    node.type === "FunctionDeclaration"
      ? node
      : outermostAssertion(node).parent;
  if (owner !== undefined || declaration === null) {
    return [];
  }
  return sourceCode
    .getDeclaredVariables(declaration)
    .filter((variable) => variable.name === key)
    .flatMap((variable) => variable.references)
    .filter((reference) => reference.isRead());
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
    for (const callee of methodsNamed(definitions, caller, member)) {
      caller?.callees.add(callee);
    }
  }
}

function memberCaller(
  byNode: NodeIndex,
  member: MemberNode,
): Definition | undefined {
  let current: Rule.Node | null = member.parent;
  while (current !== null && !isReceiver(current)) {
    current = current.parent;
  }
  return current === null ? undefined : byNode.get(current);
}

function isReceiver(node: Rule.Node): boolean {
  if (node.type === "ArrowFunctionExpression") {
    return node.parent.type === "PropertyDefinition";
  }
  return RECEIVERS.has(node.type);
}

function methodsNamed(
  definitions: Definition[],
  caller: Definition | undefined,
  member: MemberNode,
): Definition[] {
  const owner = caller?.owner;
  const key = memberName(member);
  if (owner === undefined || key === undefined) {
    return [];
  }
  return definitions.filter(
    (definition) =>
      definition.owner?.node === owner.node &&
      definition.key === key &&
      definition.isStatic === caller?.isStatic,
  );
}

function memberName(node: ClassMember | MemberNode): string | undefined {
  const key = node.type === "MemberExpression" ? node.property : node.key;
  if (node.computed) {
    return undefined;
  }
  if (key.type === "PrivateIdentifier") {
    return `#${key.name}`;
  }
  return key.type === "Identifier" ? key.name : undefined;
}

function misplaced(definitions: Definition[]): Misplacement[] {
  const misplacements: Misplacement[] = [];
  for (const [index, callee] of definitions.entries()) {
    const caller = lastCaller(definitions, callee);
    if (caller !== undefined && definitions.indexOf(caller) > index) {
      misplacements.push({ callee, caller });
    }
  }
  return misplacements;
}

function lastCaller(
  definitions: Definition[],
  callee: Definition,
): Definition | undefined {
  const reached = reachableFrom(callee);
  let last: Definition | undefined;
  for (const caller of definitions) {
    if (isCaller(caller, callee, reached)) {
      last = caller;
    }
  }
  return last;
}

function reachableFrom(start: Definition): Set<Definition> {
  const reached = new Set<Definition>();
  const pending = [start];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const unseen = [...next.callees].filter((callee) => !reached.has(callee));
    for (const callee of unseen) {
      reached.add(callee);
      pending.push(callee);
    }
  }
  return reached;
}

function isCaller(
  caller: Definition,
  callee: Definition,
  reached: Set<Definition>,
): boolean {
  return (
    caller.callees.has(callee) &&
    !reached.has(caller) &&
    !isInside(caller.node, callee.node)
  );
}

function isInside(node: Rule.Node, outer: Rule.Node): boolean {
  let current: Rule.Node | null = node.parent;
  while (current !== null && current !== outer) {
    current = current.parent;
  }
  return current === outer;
}

function label(definition: Definition): string {
  const { key, owner } = definition;
  return owner === undefined ? key : `${owner.name}.${key}`;
}
