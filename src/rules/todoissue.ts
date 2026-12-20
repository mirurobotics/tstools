import type { AST, Rule, SourceCode } from "eslint";

type Comment = ReturnType<SourceCode["getAllComments"]>[number];

interface CommentLine {
  comment: Comment;
  line: number;
  text: string;
}

interface Marker {
  at: CommentLine;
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
        for (const marker of commentRuns(sourceCode).flatMap(unlinkedMarkers)) {
          context.report({
            loc: markerLocation(sourceCode, marker.at),
            messageId: "missingLink",
            data: { marker: marker.name },
          });
        }
      },
    };
  },
};

function commentRuns(sourceCode: SourceCode): CommentLine[][] {
  const runs: CommentLine[][] = [];
  let run: CommentLine[] = [];
  let above: Comment | undefined;
  for (const comment of sourceCode.getAllComments()) {
    if (!isContinuation(sourceCode, above, comment)) {
      run = [];
      runs.push(run);
    }
    run.push(...commentLines(sourceCode, comment));
    above = comment;
  }
  return runs;
}

function isContinuation(
  sourceCode: SourceCode,
  above: Comment | undefined,
  below: Comment,
): boolean {
  if (above?.type !== "Line" || below.type !== "Line") {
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
  const { line } = sourceCode.getLoc(comment).start;
  return commentTexts(comment).map((text, index) => ({
    comment,
    line: line + index,
    text: text.replace(LEADING_BULLETS, ""),
  }));
}

function commentTexts(comment: Comment): string[] {
  return comment.type === "Line"
    ? [comment.value.replace(LEADING_SLASHES, "")]
    : comment.value.split(LINE_BREAK);
}

function unlinkedMarkers(run: CommentLine[]): Marker[] {
  const unlinked: Marker[] = [];
  let open: Marker | undefined;
  for (const at of run) {
    const name = markerName(at.text);
    if (open !== undefined && (name !== undefined || at.text === "")) {
      unlinked.push(open);
      open = undefined;
    }
    if (name !== undefined) {
      open = { at, name };
    }
    if (hasLink(at.text)) {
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

function markerLocation(
  sourceCode: SourceCode,
  { comment, line }: CommentLine,
): AST.SourceLocation {
  const { start, end } = sourceCode.getLoc(comment);
  return { start: line === start.line ? start : { line, column: 0 }, end };
}
