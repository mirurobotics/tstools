import type { AST, Rule, SourceCode } from "eslint";

const MAX_LINES = 30;
const CLOSING_PUNCTUATORS = new Set([")", "]", "}", ",", ";"]);
const FLAT_LITERAL =
  ":matches(ArrayExpression, ObjectExpression):not(:has(:function))";

type FunctionType =
  "ArrowFunctionExpression" | "FunctionDeclaration" | "FunctionExpression";
type FunctionNode = Extract<Rule.Node, { type: FunctionType }>;
type Body = Extract<FunctionNode["body"], { type: "BlockStatement" }>;

export const funclen: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: `Limit function bodies to ${MAX_LINES} code lines` },
    schema: [],
    messages: { tooLong: "{{target}} is {{count}} lines (limit {{max}})" },
  },
  create(context) {
    const functions: FunctionNode[] = [];
    const literals: Rule.Node[] = [];
    const collect = (node: FunctionNode): void => {
      functions.push(node);
    };
    return {
      ArrowFunctionExpression: collect,
      FunctionDeclaration: collect,
      FunctionExpression: collect,
      [FLAT_LITERAL]: (node: Rule.Node): void => {
        if (!isNested(context.sourceCode, node, literals.at(-1))) {
          literals.push(node);
        }
      },
      "Program:exit": (): void => {
        const tails = literalTailLines(context.sourceCode, literals);
        for (const node of functions) {
          checkFunction(context, node, tails);
        }
      },
    };
  },
};

function isNested(
  sourceCode: SourceCode,
  node: Rule.Node,
  outer: Rule.Node | undefined,
): boolean {
  return (
    outer !== undefined &&
    sourceCode.getRange(node)[1] <= sourceCode.getRange(outer)[1]
  );
}

function literalTailLines(
  sourceCode: SourceCode,
  literals: Rule.Node[],
): Set<number> {
  const tails = new Set<number>();
  for (const literal of literals) {
    const { start, end } = sourceCode.getLoc(literal);
    for (let line = start.line + 1; line <= end.line; line++) {
      tails.add(line);
    }
    if (hasCodeAfter(sourceCode, literal)) {
      tails.delete(end.line);
    }
  }
  return tails;
}

function hasCodeAfter(sourceCode: SourceCode, literal: Rule.Node): boolean {
  const line = sourceCode.getLoc(literal).end.line;
  let token = sourceCode.getTokenAfter(literal);
  while (token !== null && token.loc.start.line === line) {
    if (token.type !== "Punctuator" || !CLOSING_PUNCTUATORS.has(token.value)) {
      return true;
    }
    token = sourceCode.getTokenAfter(token);
  }
  return false;
}

function checkFunction(
  context: Rule.RuleContext,
  node: FunctionNode,
  tails: Set<number>,
): void {
  if (node.body.type !== "BlockStatement" || isDescribeCallback(node)) {
    return;
  }
  const count = countBodyLines(context.sourceCode, node.body, tails);
  if (count > MAX_LINES) {
    context.report({
      node,
      messageId: "tooLong",
      data: { target: functionLabel(node), count, max: MAX_LINES },
    });
  }
}

function isDescribeCallback(node: FunctionNode): boolean {
  if (node.parent.type !== "CallExpression") {
    return false;
  }
  let callee = node.parent.callee;
  while (
    callee.type === "CallExpression" ||
    callee.type === "MemberExpression"
  ) {
    callee = callee.type === "CallExpression" ? callee.callee : callee.object;
  }
  return callee.type === "Identifier" && callee.name === "describe";
}

function countBodyLines(
  sourceCode: SourceCode,
  body: Body,
  tails: Set<number>,
): number {
  const { start, end } = sourceCode.getLoc(body);
  const lines = new Set<number>();
  for (const token of sourceCode.getTokens(body)) {
    if (isBlankJsxText(token)) {
      continue;
    }
    const { loc } = token;
    for (let line = loc.start.line; line <= loc.end.line; line++) {
      if (line > start.line && line < end.line && !tails.has(line)) {
        lines.add(line);
      }
    }
  }
  return lines.size;
}

function isBlankJsxText(token: AST.Token): boolean {
  return token.type === "JSXText" && token.value.trim() === "";
}

function functionLabel(node: FunctionNode): string {
  const name = functionName(node);
  return name === undefined ? "function" : `function \`${name}\``;
}

function functionName(node: FunctionNode): string | undefined {
  if (node.type !== "ArrowFunctionExpression" && node.id) {
    return node.id.name;
  }
  const { parent } = node;
  if (parent.type === "VariableDeclarator") {
    return "name" in parent.id ? parent.id.name : undefined;
  }
  if (
    parent.type !== "MethodDefinition" &&
    parent.type !== "Property" &&
    parent.type !== "PropertyDefinition"
  ) {
    return undefined;
  }
  if (parent.computed || !("name" in parent.key)) {
    return undefined;
  }
  const prefix = parent.key.type === "PrivateIdentifier" ? "#" : "";
  return `${prefix}${parent.key.name}`;
}
