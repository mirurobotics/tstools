import type { Rule } from "eslint";

type FunctionType =
  "ArrowFunctionExpression" | "FunctionDeclaration" | "FunctionExpression";
export type FunctionNode = Extract<Rule.Node, { type: FunctionType }>;
type MemberType = "MethodDefinition" | "PropertyDefinition";
export type ClassMember = Extract<Rule.Node, { type: MemberType }>;
type ClassNode = Extract<Rule.Node, { type: "ClassDeclaration" }>;

export interface FreeFunction {
  kind: "function";
  name: string;
  declaration: Rule.Node;
  node: FunctionNode;
  callees: Set<Definition>;
}

export interface Method {
  kind: "method";
  key: string;
  name: string;
  owner: ClassNode;
  member: ClassMember;
  node: FunctionNode;
  callees: Set<Definition>;
}

export type Definition = FreeFunction | Method;

interface Misplacement {
  callee: Definition;
  caller: Definition;
}

export function misplaced(definitions: Definition[]): Misplacement[] {
  return definitions.flatMap((callee, index) => {
    const reached = reachableFrom(callee);
    const caller = definitions
      .slice(index + 1)
      .findLast((candidate) => isCaller(candidate, callee, reached));
    return caller === undefined ? [] : [{ callee, caller }];
  });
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
  if (!caller.callees.has(callee)) {
    return false;
  }
  return !reached.has(caller) && !isInside(caller.node, callee.node);
}

function isInside(node: Rule.Node | null, outer: Rule.Node): boolean {
  return (
    node !== null && (node.parent === outer || isInside(node.parent, outer))
  );
}
