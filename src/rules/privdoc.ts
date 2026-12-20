import type { AST, Rule, Scope, SourceCode } from "eslint";

import { isAmbient, isDeclarationFile } from "./binding.js";
import {
  FUNCTION_TYPES,
  isDirective,
  leadingRun,
  type Comment,
} from "./comments.js";

type Identifier = Extract<Rule.Node, { type: "Identifier" }>;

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
const MODULE_BODIES = new Set(["Program", "TSModuleBlock"]);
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
    const check = (node: Rule.Node): void => {
      if (isOutsideApi(context.sourceCode, node)) {
        report(context, node);
      }
    };
    return {
      "Program > *, TSModuleBlock > *": check,
      "ClassBody > *, TSInterfaceBody > *, TSTypeLiteral > *, TSEnumBody > *":
        check,
    };
  },
};

function isOutsideApi(sourceCode: SourceCode, node: Rule.Node): boolean {
  const path = [...(sourceCode.getAncestors(node) as Rule.Node[]), node];
  return (
    isDocumentable(node) &&
    !isAmbient(sourceCode, node) &&
    !path.some(isFunctionBody) &&
    !path.filter(isDocumentable).every((owner) => isVisible(sourceCode, owner))
  );
}

function isDocumentable(node: Rule.Node): boolean {
  return (
    node.type !== "Program" &&
    (MEMBER_TYPES.has(node.type) || MODULE_BODIES.has(node.parent.type))
  );
}

function isFunctionBody(node: Rule.Node): boolean {
  return (
    node.type !== "Program" &&
    FUNCTION_TYPES.has(node.parent.type) &&
    "body" in node.parent &&
    node.parent.body === node
  );
}

function isVisible(sourceCode: SourceCode, node: Rule.Node): boolean {
  if (MEMBER_TYPES.has(node.type)) {
    return !isPrivateMember(node);
  }
  return (
    !DECLARATION_TYPES.has(node.type) ||
    sourceCode.getDeclaredVariables(node).some(isExported)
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
    EXPORT_PARENTS.has((identifier as Identifier).parent.type),
  );
}

function report(context: Rule.RuleContext, node: Rule.Node): void {
  const { sourceCode } = context;
  const comments = [
    leadingRun(sourceCode, node).find(isProse),
    trailingComment(sourceCode, node),
  ];
  for (const comment of comments) {
    if (comment !== undefined) {
      context.report({
        loc: sourceCode.getLoc(comment),
        messageId: "notExported",
      });
    }
  }
}

function trailingComment(
  sourceCode: SourceCode,
  node: Rule.Node,
): Comment | undefined {
  const line = sourceCode.getLoc(node).end.line;
  let next = sourceCode.getTokenAfter(node, { includeComments: true });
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
