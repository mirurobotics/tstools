import type { Rule, SourceCode } from "eslint";

const ERROR_SUFFIX = "Error";
const EXPRESSION_PLACEHOLDER = "${…}";
const CAPITAL_START = /^\p{Uppercase}/u;
const WORD_SEPARATOR = /[^\p{Alphabetic}\p{N}]/u;
const ACRONYM_CHARACTER = /[\p{Uppercase}0-9]/u;
const TRAILING_PUNCTUATION = /[.!]\s*$/u;

type CallType = "CallExpression" | "NewExpression";
type CallNode = Extract<Rule.Node, { type: CallType }>;
type ClassType = "ClassDeclaration" | "ClassExpression";
type Ancestor = ReturnType<SourceCode["getAncestors"]>[number];
type ClassNode = Extract<Ancestor, { type: ClassType }>;
type ClassReference = NonNullable<ClassNode["superClass"]>;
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
      if (message === undefined) {
        return;
      }
      const reference = constructedClass(context.sourceCode, node);
      if (reference !== null && isErrorClass(reference)) {
        checkMessage(context, message);
      }
    };
    return { CallExpression: checkCall, NewExpression: checkCall };
  },
};

function constructedClass(
  sourceCode: SourceCode,
  node: CallNode,
): ClassReference | null {
  if (node.callee.type !== "Super") {
    return node.callee;
  }
  return sourceCode.getAncestors(node).findLast(isClass)?.superClass ?? null;
}

function isClass(node: Ancestor): node is ClassNode {
  return node.type === "ClassDeclaration" || node.type === "ClassExpression";
}

function isErrorClass(reference: ClassReference): boolean {
  switch (reference.type) {
    case "Identifier":
      return isErrorClassName(reference.name);
    case "MemberExpression":
      if (reference.computed || reference.property.type !== "Identifier") {
        return false;
      }
      return isErrorClassName(reference.property.name);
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
