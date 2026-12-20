import type { Rule, SourceCode } from "eslint";

import type { TypeWrapperType } from "./binding.js";
import { importSource, isBuiltin, isTypeWrapper } from "./binding.js";
import { isExpect } from "./expect.js";

type Call = Extract<Rule.Node, { type: "CallExpression" }>;
type Callee = Call["callee"];
type Identifier = Extract<Callee, { type: "Identifier" }>;
type Argument = Call["arguments"][number];
type Key = Extract<Rule.Node, { type: "MemberExpression" }>["property"];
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
const EQUALITY_MATCHERS = new Set(["toBe", "toEqual", "toStrictEqual"]);
const THROW_ASSERTS = new Set(["rejects", "throws"]);
const CHAI_MODULES = new Set(["chai", "vitest"]);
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
        for (const text of messageTexts(node, context.sourceCode)) {
          context.report({ node: text, messageId: "messageText" });
        }
      },
    };
  },
};

function messageTexts(node: Call, sourceCode: SourceCode): (Argument | Call)[] {
  const { callee } = node;
  if (isExpect(callee) || isAssert(callee)) {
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
  if (!isAssert(callee.object)) {
    return [];
  }
  const isChai =
    isBuiltin(sourceCode, callee.object) ||
    CHAI_MODULES.has(importSource(sourceCode, callee.object) ?? "");
  return assertTexts(node, method, isChai);
}

function isAssert(node: Callee): node is Identifier {
  return node.type === "Identifier" && node.name === "assert";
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
  if (EQUALITY_MATCHERS.has(method)) {
    return isMessageRead(expected) || isErrorValue(expected) ? [expected] : [];
  }
  return THROW_MATCHERS.has(method) && isTextMatcher(expected)
    ? [expected]
    : [];
}

function isMessageProperty(node: Call): boolean {
  const [name, value] = node.arguments;
  return name !== undefined && value !== undefined && isMessageString(name);
}

function isErrorValue(node: Argument): boolean {
  return (
    hasMessageKey(node) ||
    (node.type === "NewExpression" &&
      node.arguments.length > 0 &&
      isErrorClass(node.callee))
  );
}

function assertTexts(node: Call, method: string, isChai: boolean): Argument[] {
  if (THROW_ASSERTS.has(method)) {
    return isChai
      ? chaiThrowTexts(node)
      : node.arguments.slice(1, 2).filter(isMessageMatcher);
  }
  const operands = ASSERT_OPERANDS.get(method) ?? 1;
  return node.arguments.slice(0, operands).filter(isMessageRead);
}

function chaiThrowTexts(node: Call): Argument[] {
  const [, expected, text] = node.arguments;
  if (expected !== undefined && isTextMatcher(expected)) {
    return [expected];
  }
  return text !== undefined && isText(text) ? [text] : [];
}

function isMessageRead(node: Operand): boolean {
  if (node.type === "MemberExpression") {
    return (
      isMessageKey(node.property, node.computed) || isMessageRead(node.object)
    );
  }
  return subexpressions(node).some(isMessageRead);
}

function subexpressions(node: Operand): Operand[] {
  if (isTypeWrapper(node)) {
    return [node.expression];
  }
  switch (node.type) {
    case "ChainExpression":
      return [node.expression];
    case "AwaitExpression":
      return [node.argument];
    case "UnaryExpression":
      return node.operator === "typeof" ? [] : [node.argument];
    case "BinaryExpression":
    case "LogicalExpression":
      return [node.left, node.right];
    case "ConditionalExpression":
      return [node.test, node.consequent, node.alternate];
    case "TemplateLiteral":
      return node.expressions;
    case "CallExpression":
      return [node.callee, ...node.arguments];
    default:
      return [];
  }
}

function isTextMatcher(node: Argument): boolean {
  return isText(node) || isMessageMatcher(node);
}

function isText(node: Argument): boolean {
  return (
    (node.type === "Literal" &&
      (typeof node.value === "string" || "regex" in node)) ||
    node.type === "TemplateLiteral"
  );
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
  return (
    node.type === "ObjectExpression" &&
    node.properties.some(
      (property) =>
        property.type === "Property" &&
        isMessageKey(property.key, property.computed),
    )
  );
}

function isErrorClass(node: Callee): boolean {
  const identifier =
    node.type === "MemberExpression" && !node.computed ? node.property : node;
  return identifier.type === "Identifier" && identifier.name.endsWith("Error");
}

function isMessageKey(key: Key, computed: boolean): boolean {
  return (
    (!computed && key.type === "Identifier" && key.name === "message") ||
    isMessageString(key)
  );
}

function isMessageString(node: Argument | Key): boolean {
  return node.type === "Literal" && node.value === "message";
}
