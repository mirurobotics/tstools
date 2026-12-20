import type { Rule, SourceCode } from "eslint";

import { isDescribeCallback } from "./describe.js";

type Comment = ReturnType<SourceCode["getAllComments"]>[number];
type Block = Extract<Rule.Node, { type: "BlockStatement" }>;

const FUNCTION_TYPES: ReadonlySet<string> = new Set([
  "ArrowFunctionExpression",
  "FunctionDeclaration",
  "FunctionExpression",
]);
const TOOL_DIRECTIVE = /^[/*]*\s*(?:@ts-|prettier-ignore(?:\s|$))/u;
const LINE_LABELS: ReadonlySet<string> = new Set([
  "eslint-disable-line",
  "eslint-disable-next-line",
]);
const BLOCK_LABELS: ReadonlySet<string> = new Set([
  ...LINE_LABELS,
  "eslint",
  "eslint-disable",
  "eslint-enable",
  "eslint-env",
  "exported",
  "global",
  "globals",
]);

export const funccomment: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow comments inside function bodies" },
    schema: [],
    messages: {
      inBody: "comment inside a function body; make the code clear instead",
    },
  },
  create(context) {
    return {
      "Program:exit": (): void => {
        const { sourceCode } = context;
        for (const comment of reportedComments(sourceCode)) {
          context.report({
            loc: sourceCode.getLoc(comment),
            messageId: "inBody",
          });
        }
      },
    };
  },
};

function reportedComments(sourceCode: SourceCode): Comment[] {
  const reported: Comment[] = [];
  let above: Comment | undefined;
  for (const comment of sourceCode.getAllComments()) {
    if (isDirective(comment) || !isInBody(sourceCode, comment)) {
      continue;
    }
    if (!isContinuation(sourceCode, above, comment)) {
      reported.push(comment);
    }
    above = comment;
  }
  return reported;
}

function isDirective(comment: Comment): boolean {
  const [label = ""] = comment.value.trim().split(/\s/u, 1);
  const labels = comment.type === "Block" ? BLOCK_LABELS : LINE_LABELS;
  return labels.has(label) || TOOL_DIRECTIVE.test(comment.value);
}

function isInBody(sourceCode: SourceCode, comment: Comment): boolean {
  const [start] = sourceCode.getRange(comment);
  const node = sourceCode.getNodeByRangeIndex(start) as Rule.Node | null;
  const body = enclosingBody(node);
  return body !== null && !isDescribeCallback(body.parent);
}

function enclosingBody(node: Rule.Node | null): Block | null {
  if (node === null) {
    return null;
  }
  if (node.type === "BlockStatement" && FUNCTION_TYPES.has(node.parent.type)) {
    return node;
  }
  return enclosingBody(node.parent);
}

function isContinuation(
  sourceCode: SourceCode,
  above: Comment | undefined,
  below: Comment,
): boolean {
  if (above === undefined) {
    return false;
  }
  const aboveEnd = sourceCode.getLoc(above).end.line;
  const belowStart = sourceCode.getLoc(below).start.line;
  return (
    aboveEnd + 1 === belowStart &&
    isOwnLine(sourceCode, above) &&
    isOwnLine(sourceCode, below)
  );
}

function isOwnLine(sourceCode: SourceCode, comment: Comment): boolean {
  const { start, end } = sourceCode.getLoc(comment);
  const before = sourceCode.getTokenBefore(comment, { includeComments: true });
  const after = sourceCode.getTokenAfter(comment, { includeComments: true });
  return (
    (before === null || sourceCode.getLoc(before).end.line < start.line) &&
    (after === null || sourceCode.getLoc(after).start.line > end.line)
  );
}
