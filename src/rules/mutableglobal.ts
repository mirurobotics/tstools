import type { Rule } from "eslint";

import { isAmbient, isDeclarationFile, isModuleScope } from "./binding.js";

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
    if (isDeclarationFile(context.filename)) {
      return {};
    }
    return {
      VariableDeclaration: (node: Declaration): void => {
        if (node.kind !== "let") {
          return;
        }
        if (
          isAmbient(context.sourceCode, node) ||
          !isModuleScope(context.sourceCode.getScope(node))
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
