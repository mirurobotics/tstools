import type { Rule, SourceCode } from "eslint";

import { isDescribeCallback } from "./describe.js";

export type Comment = ReturnType<SourceCode["getAllComments"]>[number];

type Block = Extract<Rule.Node, { type: "BlockStatement" }>;
type RangeNode = ReturnType<SourceCode["getNodeByRangeIndex"]>;

const FUNCTION_TYPES = new Set([
  "ArrowFunctionExpression",
  "FunctionDeclaration",
  "FunctionExpression",
]);
const TOOL_DIRECTIVE = /^[/*]*\s*(?:@ts-|prettier-ignore(?:\s|$))/u;
const LINE_LABELS = new Set([
  "eslint-disable-line",
  "eslint-disable-next-line",
]);
const BLOCK_LABELS = new Set([
  ...LINE_LABELS,
  "eslint",
  "eslint-disable",
  "eslint-enable",
  "eslint-env",
  "exported",
  "global",
  "globals",
]);

export function commentRuns(sourceCode: SourceCode): Comment[][] {
  const runs: Comment[][] = [];
  let run: Comment[] = [];
  let above: Comment | undefined;
  for (const comment of sourceCode.getAllComments()) {
    if (!isContinuation(sourceCode, above, comment)) {
      run = [];
      runs.push(run);
    }
    run.push(comment);
    above = comment;
  }
  return runs;
}

export function isContinuation(
  sourceCode: SourceCode,
  above: Comment | undefined,
  below: Comment,
): boolean {
  if (above === undefined) {
    return false;
  }
  const aboveEnd = sourceCode.getLoc(above).end.line;
  const belowStart = sourceCode.getLoc(below).start.line;
  if (aboveEnd + 1 !== belowStart) {
    return false;
  }
  return isOwnLine(sourceCode, above) && isOwnLine(sourceCode, below);
}

function isOwnLine(sourceCode: SourceCode, comment: Comment): boolean {
  const { start, end } = sourceCode.getLoc(comment);
  const before = sourceCode.getTokenBefore(comment, { includeComments: true });
  if (before !== null && sourceCode.getLoc(before).end.line >= start.line) {
    return false;
  }
  const after = sourceCode.getTokenAfter(comment, { includeComments: true });
  return after === null || sourceCode.getLoc(after).start.line > end.line;
}

export function isDirective(comment: Comment): boolean {
  const [label = ""] = comment.value.trim().split(/\s/u, 1);
  const labels = comment.type === "Block" ? BLOCK_LABELS : LINE_LABELS;
  return labels.has(label) || TOOL_DIRECTIVE.test(comment.value);
}

export function isInBody(sourceCode: SourceCode, comment: Comment): boolean {
  const [start] = sourceCode.getRange(comment);
  const node = sourceCode.getNodeByRangeIndex(start);
  const body = isRuleNode(node) ? enclosingBody(node) : null;
  return body !== null && !isDescribeCallback(body.parent);
}

function isRuleNode(node: RangeNode): node is Rule.Node {
  return node !== null && "parent" in node;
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
