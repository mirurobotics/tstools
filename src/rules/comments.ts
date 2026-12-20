import type { SourceCode } from "eslint";

export type Comment = ReturnType<SourceCode["getAllComments"]>[number];

export function commentRuns(sourceCode: SourceCode): Comment[][] {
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

export function isContinuation(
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
