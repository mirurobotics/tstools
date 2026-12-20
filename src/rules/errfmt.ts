import type { Rule } from "eslint";

const ERROR_SUFFIX = "Error";
const EXPRESSION_PLACEHOLDER = "${…}";
const CAPITAL_START = /^\p{Uppercase}/u;
const WORD_SEPARATOR = /[^\p{Alphabetic}\p{N}]/u;
const ACRONYM_CHARACTER = /[\p{Uppercase}0-9]/u;
const TRAILING_PUNCTUATION = /[.!]\s*$/u;

type CallType = "CallExpression" | "NewExpression";
type CallNode = Extract<Rule.Node, { type: CallType }>;
type ClassType = "ClassDeclaration" | "ClassExpression";
type ClassNode = Extract<Rule.Node, { type: ClassType }>;
type Callee = CallNode["callee"];
type Argument = CallNode["arguments"][number];

export const errfmt: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Lowercase error messages without trailing punctuation",
    },
    schema: [],
    messages: {
      capitalized: "error message is capitalized; start it lowercase",
      trailingPunctuation: "error message ends with punctuation; remove it",
    },
  },
  create(context) {
    const checkCall = (node: CallNode): void => {
      const [message] = node.arguments;
      if (message !== undefined && isErrorCallee(constructedClass(node))) {
        checkMessage(context, message);
      }
    };
    return { CallExpression: checkCall, NewExpression: checkCall };
  },
};

function constructedClass(node: CallNode): Callee | null {
  if (node.callee.type !== "Super") {
    return node.callee;
  }
  return enclosingClass(node.parent)?.superClass ?? null;
}

function enclosingClass(node: Rule.Node | null): ClassNode | null {
  if (node === null) {
    return null;
  }
  if (node.type === "ClassDeclaration" || node.type === "ClassExpression") {
    return node;
  }
  return enclosingClass(node.parent);
}

function isErrorCallee(callee: Callee | null): boolean {
  if (callee === null) {
    return false;
  }
  switch (callee.type) {
    case "Identifier":
      return isErrorClassName(callee.name);
    case "MemberExpression":
      return (
        !callee.computed &&
        callee.property.type === "Identifier" &&
        isErrorClassName(callee.property.name)
      );
    default:
      return false;
  }
}

function isErrorClassName(name: string): boolean {
  return CAPITAL_START.test(name) && name.endsWith(ERROR_SUFFIX);
}

function checkMessage(context: Rule.RuleContext, node: Argument): void {
  const text = messageText(node);
  if (text === undefined) {
    return;
  }
  if (isCapitalized(text)) {
    context.report({ node, messageId: "capitalized" });
  }
  if (hasTrailingPunctuation(text)) {
    context.report({ node, messageId: "trailingPunctuation" });
  }
}

function messageText(node: Argument): string | undefined {
  if (node.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  if (node.type === "TemplateLiteral") {
    return node.quasis
      .map((quasi) => quasi.value.cooked ?? quasi.value.raw)
      .join(EXPRESSION_PLACEHOLDER);
  }
  return undefined;
}

function isCapitalized(text: string): boolean {
  return CAPITAL_START.test(text) && !startsWithAcronym(text);
}

function startsWithAcronym(text: string): boolean {
  const [firstWord = ""] = text.split(WORD_SEPARATOR);
  return ACRONYM_CHARACTER.test(firstWord.slice(1));
}

function hasTrailingPunctuation(text: string): boolean {
  return TRAILING_PUNCTUATION.test(text);
}
