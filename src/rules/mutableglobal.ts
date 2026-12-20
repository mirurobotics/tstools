import type { Rule } from "eslint";

const GLOBAL_SCOPES = new Set(["global", "module", "tsModule"]);

type Declaration = Extract<Rule.Node, { type: "VariableDeclaration" }>;

export const mutableglobal: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow module-level `let` and `var`" },
    schema: [],
    messages: {
      mutableGlobal:
        "`{{kind}}` `{{name}}` is a global variable; use a const or a function instead",
    },
  },
  create(context) {
    return {
      VariableDeclaration: (node: Declaration): void => {
        if (node.kind !== "let" && node.kind !== "var") {
          return;
        }
        if (isAmbient(context, node) || !isGlobal(context, node)) {
          return;
        }
        for (const variable of context.sourceCode.getDeclaredVariables(node)) {
          context.report({
            node: variable.identifiers[0],
            messageId: "mutableGlobal",
            data: { kind: node.kind, name: variable.name },
          });
        }
      },
    };
  },
};

function isAmbient(context: Rule.RuleContext, node: Declaration): boolean {
  return [...context.sourceCode.getAncestors(node), node].some(
    (ancestor) => "declare" in ancestor && ancestor.declare === true,
  );
}

function isGlobal(context: Rule.RuleContext, node: Declaration): boolean {
  const scope = context.sourceCode.getScope(node);
  const owner = node.kind === "var" ? scope.variableScope : scope;
  return GLOBAL_SCOPES.has(owner.type);
}
