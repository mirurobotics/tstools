import type { AST, Rule, Scope, SourceCode } from "eslint";

import {
  isBuiltin,
  isDeclarationFile,
  isInAmbientContext,
  isTypeWrapper,
} from "./binding.js";
import {
  type Comment,
  isDirective,
  isInFunctionBody,
  leadingRun,
} from "./comments.js";

type Identifier = Extract<Rule.Node, { type: "Identifier" }>;
type Member = Extract<Rule.Node, { type: "MemberExpression" }>;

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
const STATEMENT_TYPES = new Set([
  ...DECLARATION_TYPES,
  "ExportDefaultDeclaration",
  "ExportNamedDeclaration",
]);
const MODULE_BODIES = new Set(["Program", "TSModuleBlock"]);
const EXPORT_PARENTS = new Set([
  "ExportDefaultDeclaration",
  "ExportSpecifier",
  "TSExportAssignment",
]);
const PASS_THROUGH_TYPES = new Set([
  "ArrayExpression",
  "LogicalExpression",
  "ObjectExpression",
  "SpreadElement",
]);
const SEPARATORS = new Set([",", ";"]);
const VALUE_OPERATORS = new Set(["&&=", "=", "??=", "||="]);
const TYPE_TAG =
  /^[\s*]*(?:@(?:enum|overload|returns?|satisfies|this|type)|@(?:augments|extends|implements)(?:\s+[\w$.]+(?:<[\w$.,\s<>[\]|&]*>)?)?|@(?:arg|argument|callback|param|prop|property|template|typedef)\s+(?:\[[\w$.]+(?:=(?:[^[\]]|\[[^\]]*\])*)?\]|[\w$.]+)(?:\s*,\s*[\w$.]+)*|@import\b.*\bfrom\s+["'][^"']*["'])?\s*$/u;
const TYPE_EXPRESSION = /\{(?!@)[^{}]*\}/gu;

export const privdoc: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Disallow comments on declarations outside the exported API",
    },
    schema: [],
    messages: {
      outsideApi:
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
    !isInAmbientContext(sourceCode, node) &&
    !isInFunctionBody(node) &&
    !path.filter(isDocumentable).every((owner) => isVisible(sourceCode, owner))
  );
}

function isDocumentable(node: Rule.Node): boolean {
  return MEMBER_TYPES.has(node.type) || isModuleDeclaration(node);
}

function isModuleDeclaration(node: Rule.Node): boolean {
  return (
    node.type !== "Program" &&
    STATEMENT_TYPES.has(node.type) &&
    MODULE_BODIES.has(node.parent.type)
  );
}

function isVisible(sourceCode: SourceCode, node: Rule.Node): boolean {
  if (MEMBER_TYPES.has(node.type)) {
    return !isPrivateMember(node);
  }
  return (
    !DECLARATION_TYPES.has(node.type) ||
    isDeclaredExport(sourceCode, node, new Set())
  );
}

function isPrivateMember(member: Rule.Node): boolean {
  return (
    ("key" in member && member.key.type === "PrivateIdentifier") ||
    ("accessibility" in member && member.accessibility === "private")
  );
}

function isDeclaredExport(
  sourceCode: SourceCode,
  node: Rule.Node,
  seen: Set<Scope.Variable>,
): boolean {
  const variables = sourceCode.getDeclaredVariables(node);
  return variables.some((variable) => isExported(sourceCode, variable, seen));
}

function isExported(
  sourceCode: SourceCode,
  variable: Scope.Variable,
  seen: Set<Scope.Variable>,
): boolean {
  if (seen.has(variable)) {
    return false;
  }
  seen.add(variable);
  return variable.references.some(({ identifier }) =>
    isExportedValue(sourceCode, identifier as Identifier, seen),
  );
}

function isExportedValue(
  sourceCode: SourceCode,
  node: Rule.Node,
  seen: Set<Scope.Variable>,
): boolean {
  const { parent } = node;
  if (parent === null) {
    return false;
  }
  if (isExportsAssignment(sourceCode, parent)) {
    return true;
  }
  if (isWrapping(parent, node)) {
    return isExportedValue(sourceCode, parent, seen);
  }
  if (parent.type === "VariableDeclarator" && parent.init === node) {
    return (
      parent.parent.parent?.type === "ExportNamedDeclaration" ||
      isDeclaredExport(sourceCode, parent, seen)
    );
  }
  return EXPORT_PARENTS.has(parent.type);
}

function isWrapping(parent: Rule.Node, node: Rule.Node): boolean {
  if (parent.type === "Property") {
    return parent.value === node;
  }
  if (parent.type === "ConditionalExpression") {
    return parent.test !== node;
  }
  if (parent.type === "AssignmentExpression") {
    return parent.right === node && VALUE_OPERATORS.has(parent.operator);
  }
  if (parent.type === "SequenceExpression") {
    return parent.expressions.at(-1) === node;
  }
  return isTypeWrapper(parent) || PASS_THROUGH_TYPES.has(parent.type);
}

function isExportsAssignment(sourceCode: SourceCode, node: Rule.Node): boolean {
  return (
    node.type === "AssignmentExpression" &&
    VALUE_OPERATORS.has(node.operator) &&
    node.left.type === "MemberExpression" &&
    isExportsTarget(sourceCode, node.left as Rule.Node)
  );
}

function isExportsTarget(sourceCode: SourceCode, target: Rule.Node): boolean {
  if (target.type === "Identifier") {
    return target.name === "exports" && isBuiltin(sourceCode, target);
  }
  return (
    target.type === "MemberExpression" &&
    (isModuleExports(sourceCode, target) ||
      isExportsTarget(sourceCode, target.object as Rule.Node))
  );
}

function isModuleExports(sourceCode: SourceCode, member: Member): boolean {
  const { object } = member;
  return (
    object.type === "Identifier" &&
    object.name === "module" &&
    isBuiltin(sourceCode, object) &&
    propertyName(member) === "exports"
  );
}

function propertyName(member: Member): string | undefined {
  const { computed, property } = member;
  if (property.type === "Literal") {
    return typeof property.value === "string" ? property.value : undefined;
  }
  return !computed && property.type === "Identifier"
    ? property.name
    : undefined;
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
        messageId: "outsideApi",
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
  return (
    !isDirective(comment) &&
    !isAnnotation(comment) &&
    (comment.type as string) !== "Shebang"
  );
}

function isAnnotation(comment: Comment): boolean {
  const lines = withoutTypes(comment.value).split("\n");
  return (
    comment.value.startsWith("*") && lines.every((line) => TYPE_TAG.test(line))
  );
}

function withoutTypes(text: string): string {
  const stripped = text.replace(TYPE_EXPRESSION, "");
  return stripped === text ? text : withoutTypes(stripped);
}
