import type { Rule } from "eslint";

import type { TypeWrapperType } from "./binding.js";
import { isTypeWrapper } from "./binding.js";

type Call = Extract<Rule.Node, { type: "CallExpression" }>;
type Member = Extract<Rule.Node, { type: "MemberExpression" }>;
type Operand = Call["arguments"][number] | Call["callee"] | TypeWrapper;

interface TypeWrapper {
  type: TypeWrapperType;
  expression: Operand;
}

interface Tally {
  first: Call;
  count: number;
}

const MAX_FIELD_ASSERTS = 3;
const EQUALITY_MATCHERS = new Set(["toBe", "toEqual", "toStrictEqual"]);
const EQUALITY_ASSERTS = new Set([
  "deepEqual",
  "deepStrictEqual",
  "equal",
  "strictEqual",
]);

export const fieldassert: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: `Limit equality asserts on fields of one value to ${MAX_FIELD_ASSERTS} per function`,
    },
    schema: [],
    messages: {
      tooMany:
        "{{count}} equality asserts on fields of `{{receiver}}` (limit {{max}}); compare one expected object instead",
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
  const value = assertedValue(node);
  return value === undefined ? undefined : rootReceiver(value, false);
}

function assertedValue(node: Call): Operand | undefined {
  const { callee } = node;
  if (callee.type !== "MemberExpression" || callee.computed) {
    return undefined;
  }
  if (callee.property.type !== "Identifier") {
    return undefined;
  }
  const method = callee.property.name;
  if (isIdentifier(callee.object, "assert")) {
    return EQUALITY_ASSERTS.has(method) ? node.arguments[0] : undefined;
  }
  const subject = callee.object;
  if (subject.type !== "CallExpression" || !isExpect(subject.callee)) {
    return undefined;
  }
  return EQUALITY_MATCHERS.has(method) ? subject.arguments[0] : undefined;
}

function isExpect(node: Operand): boolean {
  if (isIdentifier(node, "expect")) {
    return true;
  }
  if (node.type !== "MemberExpression" || node.computed) {
    return false;
  }
  const { object, property } = node;
  return isIdentifier(property, "soft") && isIdentifier(object, "expect");
}

function isIdentifier(
  node: Operand | Member["property"],
  name: string,
): boolean {
  return node.type === "Identifier" && node.name === name;
}

function rootReceiver(node: Operand, hasField: boolean): string | undefined {
  if (isTypeWrapper(node)) {
    return rootReceiver(node.expression, hasField);
  }
  switch (node.type) {
    case "MemberExpression":
      return rootReceiver(node.object, hasField || !node.computed);
    case "CallExpression":
      return !hasField && node.callee.type === "MemberExpression"
        ? rootReceiver(node.callee.object, hasField)
        : undefined;
    case "ChainExpression":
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
