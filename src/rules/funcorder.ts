import type { Rule, Scope, SourceCode } from "eslint";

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
  node: FunctionNode;
  callees: Set<Definition>;
}

interface Misplacement {
  callee: Definition;
  caller: Definition;
}

const EXPORTS = new Set(["ExportDefaultDeclaration", "ExportNamedDeclaration"]);
const THIS_MEMBER = "MemberExpression[object.type='ThisExpression']";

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
        const { sourceCode } = context;
        addReferenceCallees(sourceCode, definitions);
        addMemberCallees(sourceCode, definitions, members);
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
  return { key, owner: undefined, node, callees: new Set<Definition>() };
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
  return { key, owner, node, callees: new Set<Definition>() };
}

function classOwner(node: Rule.Node | null): Owner | undefined {
  if (node?.type !== "ClassDeclaration" || !node.id) {
    return undefined;
  }
  return { node, name: node.id.name };
}

function topLevelName(node: FunctionNode): string | undefined {
  const { parent } = node;
  if (node.type === "FunctionDeclaration") {
    return isTopLevel(parent) ? node.id?.name : undefined;
  }
  if (parent.type !== "VariableDeclarator") {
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

function addReferenceCallees(
  sourceCode: SourceCode,
  definitions: Definition[],
): void {
  for (const callee of definitions) {
    for (const variable of declaredVariables(sourceCode, callee)) {
      for (const reference of variable.references) {
        callerOf(definitions, reference.from)?.callees.add(callee);
      }
    }
  }
}

function declaredVariables(
  sourceCode: SourceCode,
  definition: Definition,
): Scope.Variable[] {
  const { node, key, owner } = definition;
  if (owner !== undefined) {
    return [];
  }
  const declaration = node.type === "FunctionDeclaration" ? node : node.parent;
  const variables = sourceCode.getDeclaredVariables(declaration);
  return variables.filter((variable) => variable.name === key);
}

function addMemberCallees(
  sourceCode: SourceCode,
  definitions: Definition[],
  members: MemberNode[],
): void {
  for (const member of members) {
    const caller = callerOf(definitions, sourceCode.getScope(member));
    const callee = methodNamed(definitions, caller?.owner, memberName(member));
    if (caller !== undefined && callee !== undefined) {
      caller.callees.add(callee);
    }
  }
}

function callerOf(
  definitions: Definition[],
  scope: Scope.Scope | null,
): Definition | undefined {
  for (let current = scope; current !== null; current = current.upper) {
    const { block } = current;
    const caller = definitions.find(({ node }) => node === block);
    if (caller !== undefined) {
      return caller;
    }
  }
  return undefined;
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

function methodNamed(
  definitions: Definition[],
  owner: Owner | undefined,
  key: string | undefined,
): Definition | undefined {
  if (owner === undefined || key === undefined) {
    return undefined;
  }
  for (const definition of definitions) {
    if (definition.owner?.node === owner.node && definition.key === key) {
      return definition;
    }
  }
  return undefined;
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
  let last: Definition | undefined;
  for (const caller of definitions) {
    if (isCaller(caller, callee)) {
      last = caller;
    }
  }
  return last;
}

function isCaller(caller: Definition, callee: Definition): boolean {
  return (
    caller.callees.has(callee) &&
    !reaches(callee, caller, new Set<Definition>())
  );
}

function reaches(
  from: Definition,
  target: Definition,
  seen: Set<Definition>,
): boolean {
  if (from === target) {
    return true;
  }
  if (seen.has(from)) {
    return false;
  }
  seen.add(from);
  for (const next of from.callees) {
    if (reaches(next, target, seen)) {
      return true;
    }
  }
  return false;
}

function label(definition: Definition): string {
  const { key, owner } = definition;
  return owner === undefined ? key : `${owner.name}.${key}`;
}
