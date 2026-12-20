import type { Rule, SourceCode } from "eslint";

import { isDescribeCallback } from "./describe.js";
import { isRuleNode } from "./nodeshape.js";

export type Comment = ReturnType<SourceCode["getAllComments"]>[number];

type Block = Extract<Rule.Node, { type: "BlockStatement" }>;

const FUNCTION_TYPES = new Set([
  "ArrowFunctionExpression",
  "FunctionDeclaration",
  "FunctionExpression",
]);
const TOOL_DIRECTIVE =
  /^[/*]*\s*(?:@ts-|prettier-ignore(?:\s|$)|(?:c8|istanbul|v8) ignore\b)/u;
const LEADING_SLASHES = /^\/+/u;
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

export function commentRuns(
  sourceCode: SourceCode,
  keep: (comment: Comment) => boolean = () => true,
): Comment[][] {
  const runs: Comment[][] = [];
  let run: Comment[] = [];
  let above: Comment | undefined;
  for (const comment of sourceCode.getAllComments().filter(keep)) {
    if (!isContinuation(sourceCode, above, comment)) {
      run = [];
      runs.push(run);
    }
    run.push(comment);
    above = comment;
  }
  return runs;
}

export function leadingRun(sourceCode: SourceCode, node: Rule.Node): Comment[] {
  const before = sourceCode.getCommentsBefore(node);
  let first = before.at(-1);
  if (first === undefined || !isDocOf(sourceCode, first, node)) {
    return [];
  }
  const run = [first];
  for (const comment of before.slice(0, -1).reverse()) {
    if (!isContinuation(sourceCode, comment, first)) {
      break;
    }
    run.unshift(comment);
    first = comment;
  }
  return run;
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
  if (aboveEnd + 1 !== belowStart) {
    return false;
  }
  return isOwnLine(sourceCode, above) && isOwnLine(sourceCode, below);
}

function isDocOf(
  sourceCode: SourceCode,
  comment: Comment,
  node: Rule.Node,
): boolean {
  if (!isOwnLine(sourceCode, comment)) {
    return false;
  }
  const end = sourceCode.getLoc(comment).end.line;
  return end + 1 === sourceCode.getLoc(node).start.line;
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

export function commentText(comment: Comment): string {
  return comment.type === "Line"
    ? comment.value.replace(LEADING_SLASHES, "")
    : comment.value;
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

export function isInFunctionBody(node: Rule.Node): boolean {
  const { parent } = node;
  if (parent === null) {
    return false;
  }
  return isBodyOf(parent, node) || isInFunctionBody(parent);
}

function isBodyOf(parent: Rule.Node, node: Rule.Node): boolean {
  return (
    FUNCTION_TYPES.has(parent.type) && "body" in parent && parent.body === node
  );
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
