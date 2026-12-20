import type { Rule } from "eslint";

import { isExpect } from "./expect.js";

type Call = Extract<Rule.Node, { type: "CallExpression" }>;
type Callee = Call["callee"];
type Argument = Call["arguments"][number];
type Key = Extract<Rule.Node, { type: "MemberExpression" }>["property"];

const THROW_MATCHERS = new Set(["toThrow", "toThrowError"]);
const SNAPSHOT_MATCHERS = new Set([
  "toThrowErrorMatchingInlineSnapshot",
  "toThrowErrorMatchingSnapshot",
]);
const THROW_ASSERTS = new Set(["rejects", "throws"]);
const ASSERT_OPERANDS = new Map([
  ["fail", 0],
  ["ifError", 1],
  ["ok", 1],
]);

export const errmsgassert: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow asserting on error message text in tests" },
    schema: [],
    messages: {
      messageText:
        "error message text is not allowed in tests; assert the error type or code instead",
    },
  },
  create(context) {
    return {
      CallExpression: (node: Call): void => {
        for (const text of messageTexts(node)) {
          context.report({ node: text, messageId: "messageText" });
        }
      },
    };
  },
};

function messageTexts(node: Call): (Argument | Call)[] {
  const { callee } = node;
  if (isExpect(callee)) {
    return node.arguments.slice(0, 1).filter(isMessageRead);
  }
  if (
    callee.type !== "MemberExpression" ||
    callee.computed ||
    callee.property.type !== "Identifier"
  ) {
    return [];
  }
  const method = callee.property.name;
  if (isExpectChain(callee.object)) {
    return matcherTexts(node, method);
  }
  const isAssert =
    callee.object.type === "Identifier" && callee.object.name === "assert";
  return isAssert ? assertTexts(node, method) : [];
}

function isExpectChain(node: Callee): boolean {
  if (node.type === "MemberExpression") {
    return isExpectChain(node.object);
  }
  return node.type === "CallExpression" && isExpect(node.callee);
}

function matcherTexts(node: Call, method: string): (Argument | Call)[] {
  if (SNAPSHOT_MATCHERS.has(method)) {
    return [node];
  }
  return THROW_MATCHERS.has(method)
    ? node.arguments.slice(0, 1).filter(isTextMatcher)
    : [];
}

function assertTexts(node: Call, method: string): Argument[] {
  if (THROW_ASSERTS.has(method)) {
    return node.arguments.slice(1, 2).filter(isMessageMatcher);
  }
  const operands = ASSERT_OPERANDS.get(method) ?? 2;
  return node.arguments.slice(0, operands).filter(isMessageRead);
}

function isMessageRead(node: Argument): boolean {
  const value = node.type === "ChainExpression" ? node.expression : node;
  return (
    value.type === "MemberExpression" &&
    isMessageKey(value.property, value.computed)
  );
}

function isTextMatcher(node: Argument): boolean {
  return (
    (node.type === "Literal" && typeof node.value === "string") ||
    node.type === "TemplateLiteral" ||
    isMessageMatcher(node)
  );
}

function isMessageMatcher(node: Argument): boolean {
  if (node.type === "Literal") {
    return "regex" in node;
  }
  if (node.type === "NewExpression") {
    return node.arguments.length > 0;
  }
  return (
    node.type === "ObjectExpression" &&
    node.properties.some(
      (property) =>
        property.type === "Property" &&
        isMessageKey(property.key, property.computed),
    )
  );
}

function isMessageKey(key: Key, computed: boolean): boolean {
  return (
    (!computed && key.type === "Identifier" && key.name === "message") ||
    (key.type === "Literal" && key.value === "message")
  );
}
