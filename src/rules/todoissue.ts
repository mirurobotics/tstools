import type { AST, Rule, SourceCode } from "eslint";

type Comment = ReturnType<SourceCode["getAllComments"]>[number];

interface CommentLine {
  loc: AST.SourceLocation;
  text: string;
}

interface Marker {
  loc: AST.SourceLocation;
  name: string;
}

const LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/u;
const LEADING_SLASHES = /^\/+/u;
const LEADING_BULLETS = /^[\s*-]+/u;
const MARKER = /^(TODO|FIXME)(?:[:(\s]|$)/u;
const LINK = /https?:\/\/[\w-]+\.[\w-]/iu;

export const todoissue: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Require TODO and FIXME comments to include an issue link",
    },
    schema: [],
    messages: {
      missingLink:
        "{{marker}} comment must include an issue link (an http or https URL)",
    },
  },
  create(context) {
    return {
      Program: (): void => {
        const { sourceCode } = context;
        for (const run of commentRuns(sourceCode)) {
          const lines = run.flatMap((comment) =>
            commentLines(sourceCode, comment),
          );
          for (const { loc, name } of unlinkedMarkers(lines)) {
            context.report({
              loc,
              messageId: "missingLink",
              data: { marker: name },
            });
          }
        }
      },
    };
  },
};

function commentRuns(sourceCode: SourceCode): Comment[][] {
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

function commentLines(sourceCode: SourceCode, comment: Comment): CommentLine[] {
  return commentTexts(comment).map((text, index) => ({
    loc: lineLocation(sourceCode, comment, index),
    text: text.replace(LEADING_BULLETS, ""),
  }));
}

function commentTexts(comment: Comment): string[] {
  return comment.type === "Line"
    ? [comment.value.replace(LEADING_SLASHES, "")]
    : comment.value.split(LINE_BREAK);
}

function lineLocation(
  sourceCode: SourceCode,
  comment: Comment,
  index: number,
): AST.SourceLocation {
  const { start, end } = sourceCode.getLoc(comment);
  const line = start.line + index;
  const lineEnd = { line, column: sourceCode.lines[line - 1]?.length ?? 0 };
  return {
    start: line === start.line ? start : { line, column: 0 },
    end: line === end.line ? end : lineEnd,
  };
}

function unlinkedMarkers(lines: CommentLine[]): Marker[] {
  const unlinked: Marker[] = [];
  let open: Marker | undefined;
  for (const { loc, text } of lines) {
    const name = markerName(text);
    if (open !== undefined && (name !== undefined || text === "")) {
      unlinked.push(open);
      open = undefined;
    }
    if (name !== undefined) {
      open = { loc, name };
    }
    if (hasLink(text)) {
      open = undefined;
    }
  }
  return open === undefined ? unlinked : [...unlinked, open];
}

function markerName(text: string): string | undefined {
  return MARKER.exec(text)?.[1];
}

function hasLink(text: string): boolean {
  return LINK.test(text);
}
