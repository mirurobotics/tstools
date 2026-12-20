import type { Rule } from "eslint";

const ERROR_SUFFIX = "Error";
const EXPRESSION_PLACEHOLDER = "${…}";
const CAPITAL_START = /^\p{Uppercase}/u;
const WORD_SEPARATOR = /[^\p{Alphabetic}\p{N}]/u;
const ACRONYM_CHARACTER = /[\p{Uppercase}0-9]/u;
const TRAILING_PUNCTUATION = /[.!]\s*$/u;
const CONTROL_CHARACTER = /\p{Cc}/gu;
const CONTROL_ESCAPES: Record<string, string> = {
  "\t": "\\t",
  "\n": "\\n",
  "\r": "\\r",
};

type CallType = "CallExpression" | "NewExpression";
type CallNode = Extract<Rule.Node, { type: CallType }>;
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
      capitalized: "error string `{{text}}` is capitalized; start it lowercase",
      trailingPunctuation:
        "error string `{{text}}` ends with punctuation; remove it",
    },
  },
  create(context) {
    const checkCall = (node: CallNode): void => {
      const [message] = node.arguments;
      if (message !== undefined && isErrorCallee(node.callee)) {
        checkMessage(context, message);
      }
    };
    return {
      CallExpression: checkCall,
      NewExpression: checkCall,
      ThrowStatement: (node): void => {
        checkMessage(context, node.argument);
      },
    };
  },
};

function isErrorCallee(callee: Callee): boolean {
  switch (callee.type) {
    case "Identifier":
      return callee.name.endsWith(ERROR_SUFFIX);
    case "MemberExpression":
      return (
        !callee.computed &&
        callee.property.type === "Identifier" &&
        callee.property.name.endsWith(ERROR_SUFFIX)
      );
    default:
      return false;
  }
}

function checkMessage(context: Rule.RuleContext, node: Argument): void {
  const text = messageText(node);
  if (text === undefined) {
    return;
  }
  const data = { text: escapeControls(text) };
  if (isCapitalized(text)) {
    context.report({ node, messageId: "capitalized", data });
  }
  if (hasTrailingPunctuation(text)) {
    context.report({ node, messageId: "trailingPunctuation", data });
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

function escapeControls(text: string): string {
  return text.replace(CONTROL_CHARACTER, escapeControl);
}

function escapeControl(symbol: string): string {
  const hexCode = symbol.charCodeAt(0).toString(16);
  return CONTROL_ESCAPES[symbol] ?? `\\u{${hexCode}}`;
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
