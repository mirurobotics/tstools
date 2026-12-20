import type { Rule, SourceCode } from "eslint";

import { isDescribeCallback } from "./describe.js";

type Comment = ReturnType<SourceCode["getAllComments"]>[number];

const DIRECTIVE = /^\s*(?:eslint\b|@ts-|prettier-ignore)/u;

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
    const bodies: Rule.Node[] = [];
    return {
      ":function > BlockStatement": (node: Rule.Node): void => {
        if (!isDescribeCallback(node.parent)) {
          bodies.push(node);
        }
      },
      "Program:exit": (): void => {
        const { sourceCode } = context;
        for (const comment of reportedComments(sourceCode, bodies)) {
          context.report({
            loc: sourceCode.getLoc(comment),
            messageId: "inBody",
          });
        }
      },
    };
  },
};

function reportedComments(
  sourceCode: SourceCode,
  bodies: Rule.Node[],
): Comment[] {
  const reported: Comment[] = [];
  let above: Comment | undefined;
  for (const comment of sourceCode.getAllComments()) {
    if (isDirective(comment) || !isInBody(sourceCode, comment, bodies)) {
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
  return DIRECTIVE.test(comment.value);
}

function isInBody(
  sourceCode: SourceCode,
  comment: Comment,
  bodies: Rule.Node[],
): boolean {
  const [start] = sourceCode.getRange(comment);
  return bodies.some((body) => {
    const [open, close] = sourceCode.getRange(body);
    return open < start && start < close;
  });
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
