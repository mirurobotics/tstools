import type { AST, Rule, SourceCode } from "eslint";

import type { TypeWrapperType } from "./binding.js";
import { isTypeWrapper } from "./binding.js";

type OperationType = "BinaryExpression" | "LogicalExpression";
type Operation = Extract<Rule.Node, { type: OperationType }>;
type Operand = Operation["left"] | TypeWrapper;

const UNFORCED_OPERATION = [
  ":matches(BinaryExpression, LogicalExpression)",
  ":not(:has(:function > BlockStatement))",
  ":not(:has(TemplateElement[value.raw=/\\n/]))",
].join("");
const ADDITIVE = new Set(["+", "-"]);

interface TypeWrapper {
  type: TypeWrapperType;
  expression: Operand;
}

interface Chain {
  operations: Operation[];
  operands: Operand[];
}

export const exprwrap: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow expressions that wrap at an operator" },
    schema: [],
    messages: {
      wrapped:
        "expression wraps across lines; split it into guard clauses or extract a predicate",
    },
  },
  create(context) {
    return {
      [UNFORCED_OPERATION]: (node: Operation): void => {
        if (!isChained(node)) {
          checkChain(context, operationChain(node));
        }
      },
    };
  },
};

function isChained(node: Operation): boolean {
  const { parent } = node;
  return isOperation(parent) && isSameChain(parent.operator, node.operator);
}

function operationChain(root: Operation): Chain {
  const chain: Chain = { operations: [], operands: [] };
  const visit = (node: Operand): void => {
    if (isOperation(node) && isSameChain(node.operator, root.operator)) {
      chain.operations.push(node);
      visit(node.left);
      visit(node.right);
    } else {
      chain.operands.push(node);
    }
  };
  visit(root);
  return chain;
}

function checkChain(context: Rule.RuleContext, chain: Chain): void {
  if (isConcatenation(chain)) {
    return;
  }
  const { sourceCode } = context;
  for (const operation of chain.operations) {
    const operator = wrappedOperator(sourceCode, operation);
    if (operator !== undefined) {
      context.report({
        loc: sourceCode.getLoc(operator),
        messageId: "wrapped",
      });
    }
  }
}

function isOperation(node: Rule.Node | Operand): node is Operation {
  return node.type === "BinaryExpression" || node.type === "LogicalExpression";
}

function isSameChain(operator: string, other: string): boolean {
  return operator === other || (ADDITIVE.has(operator) && ADDITIVE.has(other));
}

function isConcatenation(chain: Chain): boolean {
  const hasPlus = chain.operations.some(({ operator }) => operator === "+");
  return hasPlus && chain.operands.some(isString);
}

function isString(node: Operand): boolean {
  if (isTypeWrapper(node)) {
    return isString(node.expression);
  }
  if (node.type === "TemplateLiteral") {
    return true;
  }
  return node.type === "Literal" && typeof node.value === "string";
}

function wrappedOperator(
  sourceCode: SourceCode,
  operation: Operation,
): AST.Token | undefined {
  const operator = sourceCode.getFirstTokenBetween(
    operation.left,
    operation.right,
    { filter: (token) => token.value === operation.operator },
  );
  if (operator === null) {
    return undefined;
  }
  const before = sourceCode.getTokenBefore(operator);
  const after = sourceCode.getTokenAfter(operator);
  if (before === null || after === null) {
    return undefined;
  }
  const brokenAt = sourceCode.getLoc(before).end.line;
  const isBroken = brokenAt !== sourceCode.getLoc(after).start.line;
  return isBroken ? operator : undefined;
}
