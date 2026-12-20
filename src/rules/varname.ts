import type { Rule, Scope, SourceCode } from "eslint";

type Identifier = Scope.Definition["name"];

const MIN_CHARS = 3;
const ALLOWED_NAMES = new Set(["i", "a", "b", "ok", "id", "db", "tx", "rx"]);
const MODULE_BLOCKS = new Set<string>(["Program", "TSModuleDeclaration"]);
const FUNCTIONS_WITH_BODY = new Set([
  "ArrowFunctionExpression",
  "FunctionDeclaration",
  "FunctionExpression",
]);

export const varname: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: `Require variable names of at least ${MIN_CHARS} chars`,
    },
    schema: [
      {
        type: "object",
        properties: {
          allow: {
            type: "array",
            items: { type: "string" },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      tooShort:
        "variable name `{{name}}` is shorter than {{min}} chars; use a descriptive name",
    },
  },
  create(context) {
    const allow: string[] = context.options[0]?.allow ?? [];
    const allowed = new Set([
      ...ALLOWED_NAMES,
      ...allow.map((name) => name.toLowerCase()),
    ]);
    return {
      Program: (): void => {
        for (const binding of checkedBindings(context.sourceCode)) {
          if (!isAllowed(binding.name, allowed)) {
            context.report({
              node: binding,
              messageId: "tooShort",
              data: { name: binding.name, min: MIN_CHARS },
            });
          }
        }
      },
    };
  },
};

function checkedBindings(sourceCode: SourceCode): Identifier[] {
  return sourceCode.scopeManager.scopes
    .flatMap((scope) => scope.variables)
    .flatMap((variable) =>
      variable.defs.filter((def) => isChecked(def, variable.scope)),
    )
    .map((def) => def.name)
    .filter((identifier) => !isShorthandField(sourceCode, identifier));
}

function isChecked(def: Scope.Definition, scope: Scope.Scope): boolean {
  switch (def.type) {
    case "CatchClause":
      return true;
    case "Parameter":
      return FUNCTIONS_WITH_BODY.has(def.node.type);
    case "Variable":
      return (
        def.parent.kind !== "const" || !MODULE_BLOCKS.has(scope.block.type)
      );
    default:
      return false;
  }
}

function isShorthandField(
  sourceCode: SourceCode,
  identifier: Identifier,
): boolean {
  const ancestors = sourceCode.getAncestors(identifier);
  const parent = ancestors.at(-1);
  const field =
    parent?.type === "AssignmentPattern" ? ancestors.at(-2) : parent;
  return field?.type === "Property" && field.shorthand;
}

function isAllowed(name: string, allowed: Set<string>): boolean {
  return (
    [...name].length >= MIN_CHARS ||
    name.startsWith("_") ||
    allowed.has(name.toLowerCase())
  );
}
