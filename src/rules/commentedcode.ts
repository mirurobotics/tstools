import { type AST, type Rule, SourceCode } from "eslint";
import tseslint from "typescript-eslint";

import { type Comment, commentRuns } from "./comments.js";

type Statement = AST.Program["body"][number];

interface Parser {
  parseForESLint(text: string, options: { filePath: string }): { ast: unknown };
}

const LEADING_SLASHES = /^\/+/u;
const CODE_END = /[;}]$/u;
const BARE_VALUES = new Set(["Identifier", "Literal"]);
const parser: Parser = tseslint.parser;

export const commentedcode: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow commented-out code" },
    schema: [],
    messages: { commentedCode: "commented-out code; delete it instead" },
  },
  create(context) {
    return {
      Program: (): void => {
        const { sourceCode } = context;
        for (const run of commentRuns(sourceCode)) {
          if (isCode(runText(run), context.filename)) {
            context.report({
              loc: runLocation(sourceCode, run),
              messageId: "commentedCode",
            });
          }
        }
      },
    };
  },
};

function runText(run: Comment[]): string {
  return run
    .map((comment) =>
      comment.type === "Line"
        ? comment.value.replace(LEADING_SLASHES, "")
        : comment.value,
    )
    .join("\n");
}

function isCode(text: string, filePath: string): boolean {
  const parsed = parse(text, filePath);
  return parsed !== undefined && areCode(parsed, parsed.ast.body);
}

function parse(text: string, filePath: string): SourceCode | undefined {
  try {
    const { ast } = parser.parseForESLint(text, { filePath });
    return isProgram(ast) ? new SourceCode(text, ast) : undefined;
  } catch {
    return undefined;
  }
}

function isProgram(ast: unknown): ast is AST.Program {
  if (typeof ast !== "object" || ast === null) {
    return false;
  }
  return "type" in ast && ast.type === "Program";
}

function areCode(parsed: SourceCode, statements: Statement[]): boolean {
  const code = statements.filter(
    (statement) => statement.type !== "EmptyStatement",
  );
  if (code.length === 0) {
    return false;
  }
  return code.every((statement) => isCodeStatement(parsed, statement));
}

function isCodeStatement(parsed: SourceCode, statement: Statement): boolean {
  if (statement.type === "LabeledStatement") {
    return areCode(parsed, [statement.body]);
  }
  if (statement.type === "BlockStatement") {
    return areCode(parsed, statement.body);
  }
  if (isBareValue(statement)) {
    return false;
  }
  return CODE_END.test(parsed.getText(statement));
}

function isBareValue(statement: Statement): boolean {
  if (statement.type !== "ExpressionStatement") {
    return false;
  }
  return BARE_VALUES.has(statement.expression.type);
}

function runLocation(
  sourceCode: SourceCode,
  run: Comment[],
): AST.SourceLocation {
  const indexes = run.flatMap((comment) => sourceCode.getRange(comment));
  return {
    start: sourceCode.getLocFromIndex(Math.min(...indexes)),
    end: sourceCode.getLocFromIndex(Math.max(...indexes)),
  };
}
