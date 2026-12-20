import type { Rule, SourceCode } from "eslint";

import { isDescribeCallback } from "./describe.js";

type Comment = ReturnType<SourceCode["getAllComments"]>[number];
type Block = Extract<Rule.Node, { type: "BlockStatement" }>;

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
    const bodies: Block[] = [];
    return {
      ":function > BlockStatement": (node: Block): void => {
        bodies.push(node);
      },
      "Program:exit": (): void => {
        const { sourceCode } = context;
        const inBody = bodyComments(sourceCode, bodies);
        for (const comment of reportedComments(sourceCode, inBody)) {
          context.report({
            loc: sourceCode.getLoc(comment),
            messageId: "inBody",
          });
        }
      },
    };
  },
};

function bodyComments(sourceCode: SourceCode, bodies: Block[]): Set<Comment> {
  const innermost = new Map<Comment, Block>();
  for (const body of bodies) {
    for (const comment of sourceCode.getCommentsInside(body)) {
      innermost.set(comment, body);
    }
  }
  const inBody = new Set<Comment>();
  for (const [comment, body] of innermost) {
    if (!isDescribeCallback(body.parent)) {
      inBody.add(comment);
    }
  }
  return inBody;
}

function reportedComments(
  sourceCode: SourceCode,
  inBody: Set<Comment>,
): Comment[] {
  const reported: Comment[] = [];
  let above: Comment | undefined;
  for (const comment of sourceCode.getAllComments()) {
    if (isDirective(comment) || !inBody.has(comment)) {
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
