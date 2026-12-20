import type { Rule } from "eslint";

type Call = Extract<Rule.Node, { type: "CallExpression" }>;
type Operand = Call["arguments"][number] | Call["callee"] | TypeWrapper;

interface TypeWrapper {
  type: "TSAsExpression" | "TSNonNullExpression" | "TSSatisfiesExpression";
  expression: Operand;
}

const MAX_FIELD_ASSERTS = 3;
const EQUALITY_MATCHERS = new Set(["toBe", "toEqual", "toStrictEqual"]);
const SCOPE_TYPES = new Set([
  "ArrowFunctionExpression",
  "FunctionDeclaration",
  "FunctionExpression",
]);

export const fieldassert: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Limit expect calls on fields of one value per function",
    },
    schema: [],
    messages: {
      tooMany:
        "{{count}} expect calls assert fields of `{{receiver}}` (limit {{max}}); compare one expected object instead",
    },
  },
  create(context) {
    const scopes = new Map<Rule.Node, Map<string, Call[]>>();
    return {
      CallExpression: (node: Call): void => {
        const receiver = assertedReceiver(node);
        if (receiver === undefined) {
          return;
        }
        const scope = enclosingScope(node.parent);
        const receivers = scopes.get(scope) ?? new Map<string, Call[]>();
        receivers.set(receiver, [...(receivers.get(receiver) ?? []), node]);
        scopes.set(scope, receivers);
      },
      "Program:exit": (): void => {
        for (const receivers of scopes.values()) {
          reportReceivers(context, receivers);
        }
      },
    };
  },
};

function assertedReceiver(node: Call): string | undefined {
  const { callee } = node;
  if (
    callee.type !== "MemberExpression" ||
    callee.computed ||
    callee.property.type !== "Identifier" ||
    !EQUALITY_MATCHERS.has(callee.property.name) ||
    callee.object.type !== "CallExpression"
  ) {
    return undefined;
  }
  const { callee: subject, arguments: [value] } = callee.object;
  const isExpect = subject.type === "Identifier" && subject.name === "expect";
  return isExpect && value !== undefined
    ? rootReceiver(value, false)
    : undefined;
}

function rootReceiver(node: Operand, hasField: boolean): string | undefined {
  switch (node.type) {
    case "MemberExpression":
      return rootReceiver(node.object, hasField || !node.computed);
    case "CallExpression":
      return !hasField && node.callee.type === "MemberExpression"
        ? rootReceiver(node.callee.object, hasField)
        : undefined;
    case "ChainExpression":
    case "TSAsExpression":
    case "TSNonNullExpression":
    case "TSSatisfiesExpression":
      return rootReceiver(node.expression, hasField);
    case "AwaitExpression":
    case "UnaryExpression":
      return rootReceiver(node.argument, hasField);
    case "Identifier":
      return hasField ? node.name : undefined;
    case "ThisExpression":
      return hasField ? "this" : undefined;
    default:
      return undefined;
  }
}

function enclosingScope(node: Rule.Node): Rule.Node {
  const { parent } = node;
  return parent === null || SCOPE_TYPES.has(node.type)
    ? node
    : enclosingScope(parent);
}

function reportReceivers(
  context: Rule.RuleContext,
  receivers: Map<string, Call[]>,
): void {
  for (const [receiver, calls] of receivers) {
    const [first] = calls;
    if (first !== undefined && calls.length > MAX_FIELD_ASSERTS) {
      context.report({
        node: first,
        messageId: "tooMany",
        data: { receiver, count: calls.length, max: MAX_FIELD_ASSERTS },
      });
    }
  }
}
