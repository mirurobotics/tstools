import type { Rule, SourceCode } from "eslint";

import { isDescribeCallback } from "./describe.js";

type Comment = ReturnType<SourceCode["getAllComments"]>[number];

const DIRECTIVE = /^\s*(?:eslint-disable|eslint-enable|@ts-|prettier-ignore)/u;
const CONFIG_DIRECTIVE = /^\s*eslint\s/u;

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
        const inBody = new Set(
          bodies.flatMap((body) => sourceCode.getCommentsInside(body)),
        );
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
  return (
    DIRECTIVE.test(comment.value) ||
    (comment.type === "Block" && CONFIG_DIRECTIVE.test(comment.value))
  );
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
