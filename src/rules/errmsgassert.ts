import type { Rule } from "eslint";

import type { TypeWrapperType } from "./binding.js";
import { isTypeWrapper } from "./binding.js";
import { isExpect } from "./expect.js";

type Call = Extract<Rule.Node, { type: "CallExpression" }>;
type Callee = Call["callee"];
type Argument = Call["arguments"][number];
type Key = Extract<Rule.Node, { type: "MemberExpression" }>["property"];
type ObjectLiteral = Extract<Rule.Node, { type: "ObjectExpression" }>;
type Entry = ObjectLiteral["properties"][number];
type Operand = Argument | Callee | Key | TypeWrapper;

interface TypeWrapper {
  type: TypeWrapperType;
  expression: Operand;
}

const THROW_MATCHERS = new Set(["toThrow", "toThrowError"]);
const SNAPSHOT_MATCHERS = new Set([
  "toThrowErrorMatchingInlineSnapshot",
  "toThrowErrorMatchingSnapshot",
]);
const THROW_ASSERTS = new Set(["rejects", "throws"]);
const ASSERT_OPERANDS = new Map([
  ["deepEqual", 2],
  ["deepStrictEqual", 2],
  ["doesNotMatch", 2],
  ["equal", 2],
  ["fail", 0],
  ["match", 2],
  ["notDeepEqual", 2],
  ["notDeepStrictEqual", 2],
  ["notEqual", 2],
  ["notStrictEqual", 2],
  ["strictEqual", 2],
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
  if (callee.type !== "MemberExpression" || callee.computed) {
    return [];
  }
  if (callee.property.type !== "Identifier") {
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
  const [expected] = node.arguments;
  if (SNAPSHOT_MATCHERS.has(method)) {
    return [node];
  }
  if (method === "toHaveProperty") {
    return isMessageProperty(node) ? [node] : [];
  }
  if (expected === undefined) {
    return [];
  }
  if (method === "toMatchObject") {
    return hasMessageKey(expected) ? [expected] : [];
  }
  return THROW_MATCHERS.has(method) && isTextMatcher(expected)
    ? [expected]
    : [];
}

function isMessageProperty(node: Call): boolean {
  const [name, value] = node.arguments;
  return name !== undefined && value !== undefined && isMessageString(name);
}

function assertTexts(node: Call, method: string): Argument[] {
  if (THROW_ASSERTS.has(method)) {
    return node.arguments.slice(1, 2).filter(isMessageMatcher);
  }
  const operands = ASSERT_OPERANDS.get(method) ?? 1;
  return node.arguments.slice(0, operands).filter(isMessageRead);
}

function isMessageRead(node: Operand): boolean {
  if (isTypeWrapper(node)) {
    return isMessageRead(node.expression);
  }
  switch (node.type) {
    case "ChainExpression":
      return isMessageRead(node.expression);
    case "BinaryExpression":
    case "LogicalExpression":
      return isMessageRead(node.left) || isMessageRead(node.right);
    case "CallExpression":
      return isMessageRead(node.callee);
    case "MemberExpression":
      return (
        isMessageKey(node.property, node.computed) || isMessageRead(node.object)
      );
    default:
      return false;
  }
}

function isTextMatcher(node: Argument): boolean {
  if (node.type === "Literal" && typeof node.value === "string") {
    return true;
  }
  return node.type === "TemplateLiteral" || isMessageMatcher(node);
}

function isMessageMatcher(node: Argument): boolean {
  if (node.type === "Literal") {
    return "regex" in node;
  }
  if (node.type === "NewExpression") {
    return node.arguments.length > 0;
  }
  return hasMessageKey(node);
}

function hasMessageKey(node: Argument): boolean {
  if (node.type !== "ObjectExpression") {
    return false;
  }
  return node.properties.some(isMessageEntry);
}

function isMessageEntry(entry: Entry): boolean {
  if (entry.type !== "Property") {
    return false;
  }
  return isMessageKey(entry.key, entry.computed);
}

function isMessageKey(key: Key, computed: boolean): boolean {
  if (!computed && key.type === "Identifier") {
    return key.name === "message";
  }
  return isMessageString(key);
}

function isMessageString(node: Argument | Key): boolean {
  return node.type === "Literal" && node.value === "message";
}
