import type { AST, Rule, SourceCode } from "eslint";

type OperationType = "BinaryExpression" | "LogicalExpression";
type Operation = Extract<Rule.Node, { type: OperationType }>;
type Operand = Operation["left"];

interface Chain {
  operator: string;
  operations: Operation[];
  operands: Operand[];
}

export const exprwrap: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow expressions that wrap at an operator" },
    schema: [],
    messages: {
      wrapped: "expression wraps across lines; extract it into a function",
    },
  },
  create(context) {
    const check = (node: Operation): void => {
      if (isChained(node)) {
        return;
      }
      const { sourceCode } = context;
      const chain = operationChain(node);
      if (isAllowed(sourceCode, chain)) {
        return;
      }
      for (const operation of chain.operations) {
        const operator = wrappedOperator(sourceCode, operation);
        if (operator !== undefined) {
          context.report({
            loc: sourceCode.getLoc(operator),
            messageId: "wrapped",
          });
        }
      }
    };
    return { BinaryExpression: check, LogicalExpression: check };
  },
};

function isChained(node: Operation): boolean {
  const { parent } = node;
  return isOperation(parent) && parent.operator === node.operator;
}

function operationChain(root: Operation): Chain {
  const chain: Chain = {
    operator: root.operator,
    operations: [],
    operands: [],
  };
  const visit = (node: Operand): void => {
    if (isOperation(node) && node.operator === root.operator) {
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

function isOperation(node: Rule.Node | Operand): node is Operation {
  return node.type === "BinaryExpression" || node.type === "LogicalExpression";
}

function isAllowed(sourceCode: SourceCode, chain: Chain): boolean {
  if (isConcatenation(chain)) {
    return true;
  }
  return hasMultilineOperand(sourceCode, chain);
}

function isConcatenation(chain: Chain): boolean {
  return chain.operator === "+" && chain.operands.some(isString);
}

function isString(node: Operand): boolean {
  if (node.type === "TemplateLiteral") {
    return true;
  }
  return node.type === "Literal" && typeof node.value === "string";
}

function hasMultilineOperand(sourceCode: SourceCode, chain: Chain): boolean {
  return chain.operands.some((operand) => {
    const { start, end } = sourceCode.getLoc(operand);
    return start.line !== end.line;
  });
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
