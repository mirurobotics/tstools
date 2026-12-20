import type { AST, Rule, SourceCode } from "eslint";

import {
  commentRuns,
  isDirective,
  isInBody,
  type Comment,
} from "./comments.js";

const CLOSERS = new Set(["}", ")", "]"]);

export const straycomment: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow comments that are not attached to code" },
    schema: [],
    messages: {
      stray:
        "comment is not attached to code; remove it or move it directly above the code it describes",
    },
  },
  create(context) {
    return {
      "Program:exit": (): void => {
        const { sourceCode } = context;
        for (const run of commentRuns(sourceCode)) {
          const comment = reportedComment(sourceCode, run);
          if (comment !== undefined) {
            context.report({
              loc: sourceCode.getLoc(comment),
              messageId: "stray",
            });
          }
        }
      },
    };
  },
};

function reportedComment(
  sourceCode: SourceCode,
  run: Comment[],
): Comment | undefined {
  const [first] = run;
  const last = run.at(-1);
  if (first === undefined || last === undefined) {
    return undefined;
  }
  if (isAllowed(sourceCode, first, last)) {
    return undefined;
  }
  return run.find((comment) => !isDirective(comment));
}

function isAllowed(
  sourceCode: SourceCode,
  first: Comment,
  last: Comment,
): boolean {
  if (isHeader(sourceCode, first) || isInBody(sourceCode, first)) {
    return true;
  }
  if (isTrailing(sourceCode, first) || isAbove(sourceCode, last)) {
    return true;
  }
  return isAloneInBraces(sourceCode, first, last);
}

function isHeader(sourceCode: SourceCode, comment: Comment): boolean {
  return sourceCode.getTokenBefore(comment) === null;
}

function isTrailing(sourceCode: SourceCode, comment: Comment): boolean {
  const before = sourceCode.getTokenBefore(comment);
  const start = sourceCode.getLoc(comment).start.line;
  return before !== null && sourceCode.getLoc(before).end.line === start;
}

function isAbove(sourceCode: SourceCode, comment: Comment): boolean {
  const after = sourceCode.getTokenAfter(comment);
  if (after === null || isCloser(after)) {
    return false;
  }
  const end = sourceCode.getLoc(comment).end.line;
  return sourceCode.getLoc(after).start.line <= end + 1;
}

function isCloser(token: AST.Token): boolean {
  return token.type === "Punctuator" && CLOSERS.has(token.value);
}

function isAloneInBraces(
  sourceCode: SourceCode,
  first: Comment,
  last: Comment,
): boolean {
  const before = sourceCode.getTokenBefore(first);
  const after = sourceCode.getTokenAfter(last);
  return before?.value === "{" && after?.value === "}";
}
