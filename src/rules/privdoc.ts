import type { AST, Rule, Scope, SourceCode } from "eslint";

import { isAmbient, isDeclarationFile } from "./binding.js";
import {
  isContinuation,
  isDirective,
  isInBody,
  isOwnLine,
  type Comment,
} from "./comments.js";

const MEMBER_TYPES = new Set([
  "AccessorProperty",
  "MethodDefinition",
  "PropertyDefinition",
  "TSAbstractAccessorProperty",
  "TSAbstractMethodDefinition",
  "TSAbstractPropertyDefinition",
  "TSCallSignatureDeclaration",
  "TSConstructSignatureDeclaration",
  "TSEnumMember",
  "TSIndexSignature",
  "TSMethodSignature",
  "TSPropertySignature",
]);
const DECLARATION_TYPES = new Set([
  "ClassDeclaration",
  "FunctionDeclaration",
  "TSDeclareFunction",
  "TSEnumDeclaration",
  "TSInterfaceDeclaration",
  "TSModuleDeclaration",
  "TSTypeAliasDeclaration",
  "VariableDeclaration",
]);
const MODULE_BLOCKS = new Set(["Program", "TSModuleBlock"]);
const EXPORT_PARENTS = new Set([
  "ExportDefaultDeclaration",
  "ExportSpecifier",
  "TSExportAssignment",
]);
const SEPARATORS = new Set([",", ";"]);

export const privdoc: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Disallow comments on declarations that are not exported",
    },
    schema: [],
    messages: {
      notExported:
        "comment on a declaration outside the exported API; only the exported API may be documented",
    },
  },
  create(context) {
    if (isDeclarationFile(context.filename)) {
      return {};
    }
    const check = (item: Rule.Node): void => {
      if (isChecked(context.sourceCode, item)) {
        report(context, item);
      }
    };
    return {
      "Program > *, TSModuleBlock > *": check,
      "ClassBody > *, TSInterfaceBody > *, TSTypeLiteral > *, TSEnumBody > *":
        check,
    };
  },
};

function isChecked(sourceCode: SourceCode, item: Rule.Node): boolean {
  return (
    isItem(item) &&
    !isAmbient(sourceCode, item) &&
    !isPublic(sourceCode, item)
  );
}

function isPublic(sourceCode: SourceCode, item: Rule.Node): boolean {
  const ancestors = sourceCode.getAncestors(item) as Rule.Node[];
  const owner = ancestors.findLast(isItem);
  return (
    isVisible(sourceCode, item) &&
    (owner === undefined || isPublic(sourceCode, owner))
  );
}

function isItem(node: Rule.Node): boolean {
  return (
    node.type !== "Program" &&
    (MEMBER_TYPES.has(node.type) || MODULE_BLOCKS.has(node.parent.type))
  );
}

function isVisible(sourceCode: SourceCode, item: Rule.Node): boolean {
  if (MEMBER_TYPES.has(item.type)) {
    return !isPrivateMember(item);
  }
  return (
    !DECLARATION_TYPES.has(item.type) ||
    sourceCode.getDeclaredVariables(item).some(isExported)
  );
}

function isPrivateMember(member: Rule.Node): boolean {
  return (
    ("key" in member && member.key.type === "PrivateIdentifier") ||
    ("accessibility" in member && member.accessibility === "private")
  );
}

function isExported(variable: Scope.Variable): boolean {
  return variable.references.some(({ identifier }) =>
    EXPORT_PARENTS.has((identifier as Rule.Node).parent.type),
  );
}

function report(context: Rule.RuleContext, item: Rule.Node): void {
  const { sourceCode } = context;
  const comments = [
    leadingRun(sourceCode, item).find(isProse),
    trailingComment(sourceCode, item),
  ];
  for (const comment of comments) {
    if (comment !== undefined && !isInBody(sourceCode, comment)) {
      context.report({
        loc: sourceCode.getLoc(comment),
        messageId: "notExported",
      });
    }
  }
}

function leadingRun(sourceCode: SourceCode, item: Rule.Node): Comment[] {
  const before = sourceCode.getCommentsBefore(item);
  let first = before.at(-1);
  if (first === undefined || !isDocOf(sourceCode, first, item)) {
    return [];
  }
  const run = [first];
  for (const comment of before.slice(0, -1).reverse()) {
    if (!isContinuation(sourceCode, comment, first)) {
      break;
    }
    run.unshift(comment);
    first = comment;
  }
  return run;
}

function isDocOf(
  sourceCode: SourceCode,
  comment: Comment,
  item: Rule.Node,
): boolean {
  return (
    isOwnLine(sourceCode, comment) &&
    sourceCode.getLoc(comment).end.line + 1 ===
      sourceCode.getLoc(item).start.line
  );
}

function trailingComment(
  sourceCode: SourceCode,
  item: Rule.Node,
): Comment | undefined {
  const line = sourceCode.getLoc(item).end.line;
  let next = sourceCode.getTokenAfter(item, { includeComments: true });
  while (next !== null && isSeparator(next)) {
    next = sourceCode.getTokenAfter(next, { includeComments: true });
  }
  if (next === null || !isComment(next) || !isProse(next)) {
    return undefined;
  }
  return sourceCode.getLoc(next).start.line === line ? next : undefined;
}

function isSeparator(token: AST.Token | Comment): boolean {
  return token.type === "Punctuator" && SEPARATORS.has(token.value);
}

function isComment(token: AST.Token | Comment): token is Comment {
  return token.type === "Line" || token.type === "Block";
}

function isProse(comment: Comment): boolean {
  return !isDirective(comment) && (comment.type as string) !== "Shebang";
}
