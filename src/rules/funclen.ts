import type { Rule, SourceCode } from "eslint";

const MAX_LINES = 30;
const TRAILING_PUNCTUATORS = new Set([")", "]", "}", ",", ";", "/", ">"]);
const TYPE_ASSERTIONS = new Set(["TSAsExpression", "TSSatisfiesExpression"]);
const FLAT_LITERAL =
  ":matches(ArrayExpression, ObjectExpression):not(:has(:function))";

type FunctionType =
  "ArrowFunctionExpression" | "FunctionDeclaration" | "FunctionExpression";
type FunctionNode = Extract<Rule.Node, { type: FunctionType }>;
type Body = Extract<FunctionNode["body"], { type: "BlockStatement" }>;
type Callee = Extract<Rule.Node, { type: "CallExpression" }>["callee"];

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
        const skipped = skippedLines(context.sourceCode, literals);
        for (const node of functions) {
          checkFunction(context, node, skipped);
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

function skippedLines(
  sourceCode: SourceCode,
  literals: Rule.Node[],
): Set<number> {
  const skipped = blankLines(sourceCode);
  for (const literal of literals) {
    const { start, end } = sourceCode.getLoc(literal);
    for (let line = start.line + 1; line <= end.line; line++) {
      skipped.add(line);
    }
    if (hasCodeAfter(sourceCode, literal)) {
      skipped.delete(end.line);
    }
  }
  return skipped;
}

function blankLines(sourceCode: SourceCode): Set<number> {
  const blanks = new Set<number>();
  sourceCode.lines.forEach((text, index) => {
    if (text.trim() === "") {
      blanks.add(index + 1);
    }
  });
  return blanks;
}

function hasCodeAfter(sourceCode: SourceCode, literal: Rule.Node): boolean {
  const line = sourceCode.getLoc(literal).end.line;
  const outer = outermostAssertion(literal);
  if (sourceCode.getLoc(outer).end.line !== line) {
    return true;
  }
  let token = sourceCode.getTokenAfter(outer);
  while (token !== null && token.loc.start.line === line) {
    if (token.type !== "Punctuator" || !TRAILING_PUNCTUATORS.has(token.value)) {
      return true;
    }
    token = sourceCode.getTokenAfter(token);
  }
  return false;
}

export function outermostAssertion(node: Rule.Node): Rule.Node {
  const { parent } = node;
  return parent !== null && TYPE_ASSERTIONS.has(parent.type)
    ? outermostAssertion(parent)
    : node;
}

function checkFunction(
  context: Rule.RuleContext,
  node: FunctionNode,
  skipped: Set<number>,
): void {
  if (node.body.type !== "BlockStatement" || isDescribeCallback(node)) {
    return;
  }
  const count = countBodyLines(context.sourceCode, node.body, skipped);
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
  const callee = rootCallee(node.parent.callee);
  return callee.type === "Identifier" && callee.name === "describe";
}

function rootCallee(callee: Callee): Callee {
  switch (callee.type) {
    case "CallExpression":
      return rootCallee(callee.callee);
    case "MemberExpression":
      return rootCallee(callee.object);
    case "TaggedTemplateExpression":
      return rootCallee(callee.tag);
    default:
      return callee;
  }
}

function countBodyLines(
  sourceCode: SourceCode,
  body: Body,
  skipped: Set<number>,
): number {
  const { start, end } = sourceCode.getLoc(body);
  const lines = new Set<number>();
  for (const { loc } of sourceCode.getTokens(body)) {
    for (let line = loc.start.line; line <= loc.end.line; line++) {
      lines.add(line);
    }
  }
  return [...lines].filter(
    (line) => line > start.line && line < end.line && !skipped.has(line),
  ).length;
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
