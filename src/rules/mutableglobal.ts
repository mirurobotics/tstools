import type { Rule, SourceCode } from "eslint";

const GLOBAL_BLOCKS = new Set(["Program", "TSModuleDeclaration"]);
const DECLARATION_FILE = /\.d\.[cm]?ts$/;

type Declaration = Extract<Rule.Node, { type: "VariableDeclaration" }>;

export const mutableglobal: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow global `let`" },
    schema: [],
    messages: {
      mutableGlobal:
        "`let` `{{name}}` is a global variable; use a const or a function instead",
    },
  },
  create(context) {
    if (DECLARATION_FILE.test(context.filename)) {
      return {};
    }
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
        const names = context.sourceCode
          .getDeclaredVariables(node)
          .flatMap((variable) => variable.defs)
          .filter((def) => def.parent === node)
          .map((def) => def.name);
        for (const name of names) {
          context.report({
            node: name,
            messageId: "mutableGlobal",
            data: { name: name.name },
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
