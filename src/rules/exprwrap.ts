import type { AST, Rule, SourceCode } from "eslint";

type OperationType = "BinaryExpression" | "LogicalExpression";
type Operation = Extract<Rule.Node, { type: OperationType }>;
type Operand = Operation["left"];
type Block = Extract<Rule.Node, { type: "BlockStatement" }>;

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
    const chains: Chain[] = [];
    const bodies: Block[] = [];
    const collect = (node: Operation): void => {
      if (!isChained(node)) {
        chains.push(operationChain(node));
      }
    };
    return {
      BinaryExpression: collect,
      LogicalExpression: collect,
      ":function > BlockStatement": (node: Block): void => {
        if (node.body.length > 0) {
          bodies.push(node);
        }
      },
      "Program:exit": (): void => {
        for (const chain of chains) {
          checkChain(context, chain, bodies);
        }
      },
    };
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

function checkChain(
  context: Rule.RuleContext,
  chain: Chain,
  bodies: Block[],
): void {
  const { sourceCode } = context;
  if (isAllowed(sourceCode, chain, bodies)) {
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
}

function isOperation(node: Rule.Node | Operand): node is Operation {
  return node.type === "BinaryExpression" || node.type === "LogicalExpression";
}

function isAllowed(
  sourceCode: SourceCode,
  chain: Chain,
  bodies: Block[],
): boolean {
  if (isConcatenation(chain)) {
    return true;
  }
  return chain.operands.some((operand) =>
    bodies.some((body) => isWithin(sourceCode, body, operand)),
  );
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

function isWithin(
  sourceCode: SourceCode,
  inner: Block,
  outer: Operand,
): boolean {
  const [innerStart, innerEnd] = sourceCode.getRange(inner);
  const [outerStart, outerEnd] = sourceCode.getRange(outer);
  return outerStart <= innerStart && innerEnd <= outerEnd;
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
