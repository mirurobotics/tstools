import type { Rule, Scope, SourceCode } from "eslint";

type FunctionType =
  "ArrowFunctionExpression" | "FunctionDeclaration" | "FunctionExpression";
type FunctionNode = Extract<Rule.Node, { type: FunctionType }>;
type MemberType = "MethodDefinition" | "PropertyDefinition";
type ClassMember = Extract<Rule.Node, { type: MemberType }>;
type MemberNode = Extract<Rule.Node, { type: "MemberExpression" }>;

interface Definition {
  name: string;
  owner: string | undefined;
  node: FunctionNode;
  callees: Set<string>;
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
            data: { callee: callee.name, caller: caller.name },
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
  const name = topLevelName(node);
  if (name === undefined) {
    return undefined;
  }
  return { name, owner: undefined, node, callees: new Set<string>() };
}

function methodDefinition(
  node: FunctionNode,
  member: ClassMember,
): Definition | undefined {
  const owner = className(member.parent.parent);
  const name = memberName(member);
  if (owner === undefined || name === undefined) {
    return undefined;
  }
  return { name: `${owner}.${name}`, owner, node, callees: new Set<string>() };
}

function className(node: Rule.Node | null): string | undefined {
  return node?.type === "ClassDeclaration" ? node.id?.name : undefined;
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
        callerOf(definitions, reference.from)?.callees.add(callee.name);
      }
    }
  }
}

function declaredVariables(
  sourceCode: SourceCode,
  definition: Definition,
): Scope.Variable[] {
  const { node, name, owner } = definition;
  if (owner !== undefined) {
    return [];
  }
  const declaration = node.type === "FunctionDeclaration" ? node : node.parent;
  const variables = sourceCode.getDeclaredVariables(declaration);
  return variables.filter((variable) => variable.name === name);
}

function addMemberCallees(
  sourceCode: SourceCode,
  definitions: Definition[],
  members: MemberNode[],
): void {
  for (const member of members) {
    const caller = callerOf(definitions, sourceCode.getScope(member));
    const name = memberName(member);
    if (caller?.owner !== undefined && name !== undefined) {
      caller.callees.add(`${caller.owner}.${name}`);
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
    if (isCaller(definitions, caller, callee)) {
      last = caller;
    }
  }
  return last;
}

function isCaller(
  definitions: Definition[],
  caller: Definition,
  callee: Definition,
): boolean {
  return (
    caller.callees.has(callee.name) &&
    !reaches(definitions, callee.name, caller.name, new Set<string>())
  );
}

function reaches(
  definitions: Definition[],
  from: string,
  target: string,
  seen: Set<string>,
): boolean {
  if (from === target) {
    return true;
  }
  const definition = definitions.find(({ name }) => name === from);
  if (definition === undefined || seen.has(from)) {
    return false;
  }
  seen.add(from);
  for (const next of definition.callees) {
    if (reaches(definitions, next, target, seen)) {
      return true;
    }
  }
  return false;
}
