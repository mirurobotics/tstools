import type { Rule, SourceCode } from "eslint";

import {
  isContinuation,
  isDirective,
  isInBody,
  type Comment,
} from "./comments.js";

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
