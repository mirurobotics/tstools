import type { Rule } from "eslint";

type Call = Extract<Rule.Node, { type: "CallExpression" }>;
type Operand = Call["arguments"][number] | Call["callee"] | TypeWrapper;

interface TypeWrapper {
  type:
    | "TSAsExpression"
    | "TSNonNullExpression"
    | "TSSatisfiesExpression"
    | "TSTypeAssertion";
  expression: Operand;
}

interface Tally {
  first: Call;
  count: number;
}

const MAX_FIELD_ASSERTS = 3;
const EQUALITY_MATCHERS: ReadonlySet<string> = new Set([
  "toBe",
  "toEqual",
  "toStrictEqual",
]);

export const fieldassert: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: `Limit expect calls on fields of one value to ${MAX_FIELD_ASSERTS} per function`,
    },
    schema: [],
    messages: {
      tooMany:
        "{{count}} expect calls assert fields of `{{receiver}}` (limit {{max}}); compare one expected object instead",
    },
  },
  create(context) {
    const receiverStack: Map<string, Tally>[] = [];
    const enter = (): void => {
      receiverStack.push(new Map());
    };
    const exit = (): void => {
      reportReceivers(context, receiverStack.pop() ?? new Map<string, Tally>());
    };
    return {
      Program: enter,
      ":function": enter,
      CallExpression: (node: Call): void => {
        const receiver = assertedReceiver(node);
        const receivers = receiverStack.at(-1);
        if (receiver !== undefined && receivers !== undefined) {
          const tally = receivers.get(receiver);
          receivers.set(receiver, {
            first: tally?.first ?? node,
            count: (tally?.count ?? 0) + 1,
          });
        }
      },
      ":function:exit": exit,
      "Program:exit": exit,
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
  const subject = callee.object.callee;
  const [value] = callee.object.arguments;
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
    case "TSTypeAssertion":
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

function reportReceivers(
  context: Rule.RuleContext,
  receivers: Map<string, Tally>,
): void {
  for (const [receiver, { first, count }] of receivers) {
    if (count > MAX_FIELD_ASSERTS) {
      context.report({
        node: first,
        messageId: "tooMany",
        data: { receiver, count, max: MAX_FIELD_ASSERTS },
      });
    }
  }
}
