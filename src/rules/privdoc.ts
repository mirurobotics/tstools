import type { AST, Rule, Scope, SourceCode } from "eslint";

import {
  isDeclarationFile,
  isInAmbientContext,
  isRuleNode,
  isTypeWrapper,
} from "./binding.js";
import {
  type Comment,
  isDirective,
  isInFunctionBody,
  leadingRun,
} from "./comments.js";
import { isExportsMember } from "./commonjs.js";
import { isTypeAnnotation } from "./jsdoc.js";

type Assignment = Extract<Rule.Node, { type: "AssignmentExpression" }>;
type Declarator = Extract<Rule.Node, { type: "VariableDeclarator" }>;
type Traced = Map<Scope.Variable, boolean>;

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
  if (isInAmbientContext(sourceCode, node) || isInFunctionBody(node)) {
    return false;
  }
  return isDocumentable(node) && !isPublic(sourceCode, node, new Map());
}

function isPublic(
  sourceCode: SourceCode,
  node: Rule.Node,
  traced: Traced,
): boolean {
  const path = [...sourceCode.getAncestors(node).filter(isRuleNode), node];
  const owners = path.filter(isDocumentable);
  return owners.every((owner) => isVisible(sourceCode, owner, traced));
}

function isDocumentable(node: Rule.Node): boolean {
  return MEMBER_TYPES.has(node.type) || isModuleDeclaration(node);
}

function isModuleDeclaration(node: Rule.Node): boolean {
  if (node.type === "Program" || !STATEMENT_TYPES.has(node.type)) {
    return false;
  }
  return MODULE_BODIES.has(node.parent.type);
}

function isVisible(
  sourceCode: SourceCode,
  node: Rule.Node,
  traced: Traced,
): boolean {
  if (MEMBER_TYPES.has(node.type)) {
    return !isPrivateMember(node);
  }
  if (!DECLARATION_TYPES.has(node.type)) {
    return true;
  }
  return isDeclaredExport(sourceCode, node, traced);
}

function isPrivateMember(member: Rule.Node): boolean {
  if ("key" in member && member.key.type === "PrivateIdentifier") {
    return true;
  }
  return "accessibility" in member && member.accessibility === "private";
}

function isDeclaredExport(
  sourceCode: SourceCode,
  node: Rule.Node,
  traced: Traced,
): boolean {
  const variables = sourceCode
    .getDeclaredVariables(node)
    .filter((variable) => !isParameter(variable));
  return variables.some((variable) => isExported(sourceCode, variable, traced));
}

function isParameter(variable: Scope.Variable): boolean {
  return variable.defs.some((definition) => definition.type === "Parameter");
}

function isExported(
  sourceCode: SourceCode,
  variable: Scope.Variable,
  traced: Traced,
): boolean {
  const known = traced.get(variable);
  if (known !== undefined) {
    return known;
  }
  traced.set(variable, false);
  const isExport = variable.references.some((reference) =>
    isExportedReference(sourceCode, reference, traced),
  );
  traced.set(variable, isExport);
  return isExport;
}

function isExportedReference(
  sourceCode: SourceCode,
  reference: Scope.Reference,
  traced: Traced,
): boolean {
  const node = reference.identifier;
  return isRuleNode(node) && isExportedValue(sourceCode, node, traced);
}

function isExportedValue(
  sourceCode: SourceCode,
  node: Rule.Node,
  traced: Traced,
): boolean {
  const { parent } = node;
  if (parent === null) {
    return false;
  }
  if (isValueAssignment(parent, node)) {
    return isAssignedExport(sourceCode, parent, traced);
  }
  if (isWrapping(parent, node)) {
    return isExportedValue(sourceCode, parent, traced);
  }
  if (parent.type === "VariableDeclarator" && parent.init === node) {
    return isInitializedExport(sourceCode, parent, traced);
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
  if (parent.type === "SequenceExpression") {
    return parent.expressions.at(-1) === node;
  }
  return isTypeWrapper(parent) || PASS_THROUGH_TYPES.has(parent.type);
}

function isValueAssignment(
  parent: Rule.Node,
  node: Rule.Node,
): parent is Assignment {
  if (parent.type !== "AssignmentExpression" || parent.right !== node) {
    return false;
  }
  return VALUE_OPERATORS.has(parent.operator);
}

function isAssignedExport(
  sourceCode: SourceCode,
  assignment: Assignment,
  traced: Traced,
): boolean {
  const { left } = assignment;
  if (isRuleNode(left) && isExportsMember(sourceCode, left)) {
    return true;
  }
  return isExportedValue(sourceCode, assignment, traced);
}

function isInitializedExport(
  sourceCode: SourceCode,
  declarator: Declarator,
  traced: Traced,
): boolean {
  const statement = declarator.parent.parent;
  if (statement?.type !== "ExportNamedDeclaration") {
    return isDeclaredExport(sourceCode, declarator, traced);
  }
  const isVisibleExport = isPublic(sourceCode, statement, traced);
  return isVisibleExport || isDeclaredExport(sourceCode, declarator, traced);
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

function isProse(comment: Comment): boolean {
  if (isDirective(comment) || isTypeAnnotation(comment)) {
    return false;
  }
  return isComment(comment);
}

function isComment(token: AST.Token | Comment): token is Comment {
  return token.type === "Line" || token.type === "Block";
}
