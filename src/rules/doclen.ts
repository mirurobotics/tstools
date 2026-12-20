import type { Rule, SourceCode } from "eslint";

import { isInBody } from "./funccomment.js";

type Comment = ReturnType<SourceCode["getAllComments"]>[number];

const MAX_LINES = 1;
const MAX_FILE_LINES = 20;
const FILE_TAG =
  /^[\s*]*@(?:packageDocumentation|module|file|fileoverview)\b/mu;
const LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/u;
const BLANK = /^[\s*]*$/u;

export const doclen: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Limit the length of doc comments" },
    schema: [],
    messages: { tooLong: "doc comment is {{count}} lines (limit {{max}})" },
  },
  create(context) {
    return {
      "Program:exit": (): void => {
        for (const comment of context.sourceCode.getAllComments()) {
          checkComment(context, comment);
        }
      },
    };
  },
};

function checkComment(context: Rule.RuleContext, comment: Comment): void {
  const { sourceCode } = context;
  if (!isDoc(comment) || isInBody(sourceCode, comment)) {
    return;
  }
  const max = FILE_TAG.test(comment.value) ? MAX_FILE_LINES : MAX_LINES;
  const count = proseLineCount(comment);
  if (count > max) {
    context.report({
      loc: sourceCode.getLoc(comment),
      messageId: "tooLong",
      data: { count, max },
    });
  }
}

function isDoc(comment: Comment): boolean {
  return comment.type === "Block" && comment.value.startsWith("*");
}

function proseLineCount(comment: Comment): number {
  const prose = comment.value.split(LINE_BREAK).map(isProse);
  const first = prose.indexOf(true);
  return first === -1 ? 0 : prose.lastIndexOf(true) - first + 1;
}

function isProse(line: string): boolean {
  return !BLANK.test(line);
}
