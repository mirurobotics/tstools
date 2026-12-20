import type { Rule, SourceCode } from "eslint";

import {
  type Comment,
  commentRuns,
  isDirective,
  isInBody,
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
  const runs = commentRuns(
    sourceCode,
    (comment) => !isDirective(comment) && isInBody(sourceCode, comment),
  );
  return runs.flatMap((run) => run.slice(0, 1));
}
