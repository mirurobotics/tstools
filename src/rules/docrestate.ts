import type { Rule, SourceCode } from "eslint";

import { type Comment, isInBody } from "./comments.js";
import { isDoc } from "./doclen.js";
import { EXPORTS } from "./funcorder.js";

type Declarator = Extract<Rule.Node, { type: "VariableDeclarator" }>;
type MemberKey = Extract<Rule.Node, { type: "MethodDefinition" }>["key"];
type NameNode = Declarator["id"] | MemberKey | null | undefined;

const FILLER_WORDS = new Set([
  "a",
  "an",
  "the",
  "this",
  "that",
  "it",
  "its",
  "is",
  "are",
  "be",
  "new",
  "returns",
  "creates",
  "constructs",
  "makes",
  "builds",
  "type",
  "class",
  "interface",
  "enum",
  "function",
  "method",
  "value",
  "instance",
  "object",
  "given",
  "for",
  "of",
]);
const SIBILANT_ENDINGS = ["s", "x", "z", "ch", "sh"];
const MIN_STEM_CHARS = 4;
const LEADING_STARS = /^[ \t]*\*?/gmu;
const QUOTE = /["`]/u;
const JSDOC_TAG = /(?:^|[\s{])@\p{L}/u;
const PUNCTUATION_ONLY = /^[.,;:!?]*$/u;
const NON_WORD = /[^\p{L}\p{N}_]+/u;
const WORD_CHAR = /^[\p{L}\p{N}_]$/u;
const SEPARATORS = new Set(["_", "$"]);
const LOWER = /^\p{Ll}$/u;
const UPPER = /^\p{Lu}$/u;
const DIGIT = /^\p{N}$/u;

export const docrestate: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow doc comments that only restate the name" },
    schema: [],
    messages: {
      restates:
        "doc comment for `{{name}}` only restates its name; say what it does or remove it",
    },
  },
  create(context) {
    const check = (node: Rule.Node): void => {
      checkDeclaration(context, node);
    };
    return {
      AccessorProperty: check,
      ClassDeclaration: check,
      FunctionDeclaration: check,
      MethodDefinition: check,
      PropertyDefinition: check,
      TSAbstractAccessorProperty: check,
      TSAbstractMethodDefinition: check,
      TSAbstractPropertyDefinition: check,
      TSDeclareFunction: check,
      TSEnumDeclaration: check,
      TSEnumMember: check,
      TSInterfaceDeclaration: check,
      TSMethodSignature: check,
      TSPropertySignature: check,
      TSTypeAliasDeclaration: check,
      VariableDeclaration: check,
    };
  },
};

function checkDeclaration(context: Rule.RuleContext, node: Rule.Node): void {
  const { sourceCode } = context;
  const name = declaredName(node);
  const doc = docComment(sourceCode, node);
  if (name === undefined || doc === undefined) {
    return;
  }
  if (isInBody(sourceCode, doc) || !restates(name, doc)) {
    return;
  }
  context.report({
    loc: sourceCode.getLoc(doc),
    messageId: "restates",
    data: { name },
  });
}

function declaredName(node: Rule.Node): string | undefined {
  const target = nameNode(node);
  switch (target?.type) {
    case "Identifier":
    case "PrivateIdentifier":
      return target.name;
    default:
      return undefined;
  }
}

function nameNode(node: Rule.Node): NameNode {
  if (node.type === "VariableDeclaration") {
    const [declarator, ...rest] = node.declarations;
    return rest.length === 0 ? declarator?.id : undefined;
  }
  if ("key" in node) {
    return node.computed ? undefined : node.key;
  }
  return "id" in node ? node.id : undefined;
}

function docComment(
  sourceCode: SourceCode,
  node: Rule.Node,
): Comment | undefined {
  const { parent } = node;
  const target = parent !== null && EXPORTS.has(parent.type) ? parent : node;
  let below = sourceCode.getLoc(target).start.line;
  for (const comment of sourceCode.getCommentsBefore(target).reverse()) {
    const { start, end } = sourceCode.getLoc(comment);
    if (end.line < below - 1) {
      return undefined;
    }
    if (isDoc(comment)) {
      return comment;
    }
    below = start.line;
  }
  return undefined;
}

function restates(name: string, doc: Comment): boolean {
  const text = proseText(doc).toLowerCase();
  if (JSDOC_TAG.test(text) || hasSymbols(text)) {
    return false;
  }
  const words = text.split(NON_WORD).filter((word) => word !== "");
  const nameWords = [...splitName(name), name.toLowerCase()];
  const isNameWord = (word: string): boolean => matchesAny(word, nameWords);
  if (!words.some(isNameWord)) {
    return false;
  }
  return words.every((word) => FILLER_WORDS.has(word) || isNameWord(word));
}

function proseText(doc: Comment): string {
  return doc.value.replace(LEADING_STARS, "");
}

function hasSymbols(text: string): boolean {
  if (QUOTE.test(text) || hasSingleQuoted(text)) {
    return true;
  }
  return text.split(/\s+/u).some(isSymbol);
}

function hasSingleQuoted(text: string): boolean {
  const chars = [...text];
  return chars.some((_char, index) => isQuoteStart(chars, index));
}

function isQuoteStart(chars: string[], index: number): boolean {
  if (chars[index] !== "'" || isWordChar(chars[index - 1] ?? "")) {
    return false;
  }
  return chars.indexOf("'", index + 1) > index + 1;
}

function isSymbol(token: string): boolean {
  return !PUNCTUATION_ONLY.test(token) && ![...token].some(isWordChar);
}

function isWordChar(char: string): boolean {
  return WORD_CHAR.test(char);
}

function splitName(name: string): string[] {
  const chars = [...name];
  const words: string[] = [];
  let start = 0;
  for (let index = 1; index <= chars.length; index++) {
    if (index < chars.length && !isBoundary(chars, index)) {
      continue;
    }
    const piece = chars.slice(start, index).join("");
    if (!SEPARATORS.has(piece)) {
      words.push(piece.toLowerCase());
    }
    start = index;
  }
  return words;
}

function isBoundary(chars: string[], index: number): boolean {
  const previous = chars[index - 1] ?? "";
  const current = chars[index] ?? "";
  if (SEPARATORS.has(current) || SEPARATORS.has(previous)) {
    return true;
  }
  if (LOWER.test(previous) && UPPER.test(current)) {
    return true;
  }
  if (DIGIT.test(previous) !== DIGIT.test(current)) {
    return true;
  }
  return isAcronymEnd(chars, index);
}

function isAcronymEnd(chars: string[], index: number): boolean {
  const previous = chars[index - 1] ?? "";
  const current = chars[index] ?? "";
  if (!UPPER.test(previous) || !UPPER.test(current)) {
    return false;
  }
  return LOWER.test(chars[index + 1] ?? "") && !isPluralS(chars, index + 1);
}

function isPluralS(chars: string[], index: number): boolean {
  return chars[index] === "s" && !LOWER.test(chars[index + 1] ?? "");
}

function matchesAny(word: string, nameWords: string[]): boolean {
  return nameWords.some(
    (nameWord) => inflects(word, nameWord) || inflects(nameWord, word),
  );
}

function inflects(word: string, base: string): boolean {
  const suffix = word.startsWith(base) ? word.slice(base.length) : undefined;
  if (suffix !== undefined && takesShortSuffix(base, suffix)) {
    return true;
  }
  if ([...base].length < MIN_STEM_CHARS) {
    return false;
  }
  if (suffix === "ed" || suffix === "ing") {
    return true;
  }
  if (base.endsWith("e") && word === `${base.slice(0, -1)}ing`) {
    return true;
  }
  const stem = base.slice(0, -1);
  return base.endsWith("y") && [`${stem}ies`, `${stem}ied`].includes(word);
}

function takesShortSuffix(base: string, suffix: string): boolean {
  switch (suffix) {
    case "":
    case "s":
      return true;
    case "es":
      return SIBILANT_ENDINGS.some((ending) => base.endsWith(ending));
    case "d":
      return base.endsWith("e");
    default:
      return false;
  }
}
