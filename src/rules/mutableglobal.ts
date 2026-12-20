import type { Rule, SourceCode } from "eslint";

const GLOBAL_BLOCKS = new Set(["Program", "TSModuleDeclaration"]);

type Declaration = Extract<Rule.Node, { type: "VariableDeclaration" }>;

export const mutableglobal: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow module-level `let`" },
    schema: [],
    messages: {
      mutableGlobal:
        "`let` `{{name}}` is a global variable; use a const or a function instead",
    },
  },
  create(context) {
    return {
      VariableDeclaration: (node: Declaration): void => {
        if (node.kind !== "let") {
          return;
        }
        if (
          isAmbient(context.sourceCode, node) ||
          !isGlobal(context.sourceCode, node)
        ) {
          return;
        }
        for (const variable of context.sourceCode.getDeclaredVariables(node)) {
          context.report({
            node: variable.identifiers[0],
            messageId: "mutableGlobal",
            data: { name: variable.name },
          });
        }
      },
    };
  },
};

function isAmbient(sourceCode: SourceCode, node: Declaration): boolean {
  return [...sourceCode.getAncestors(node), node].some(
    (ancestor) => "declare" in ancestor && ancestor.declare === true,
  );
}

function isGlobal(sourceCode: SourceCode, node: Declaration): boolean {
  const { block } = sourceCode.getScope(node);
  return GLOBAL_BLOCKS.has(block.type);
}
