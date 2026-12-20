import { relative, sep } from "node:path";

import type { Rule, Scope, SourceCode } from "eslint";

type Identifier = Scope.Definition["name"];

const MIN_CHARS = 3;
const ALLOWED_NAMES = new Set(["i", "a", "b", "ok", "id", "db", "tx", "rx"]);
const TEST_CASE_NAME = "tc";
const TEST_DIRS = new Set(["tests", "__tests__"]);
const TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;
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
    schema: [],
    messages: {
      tooShort:
        "variable name `{{name}}` is shorter than {{min}} chars; use a descriptive name",
    },
  },
  create(context) {
    return {
      Program: (): void => {
        const allowed = allowedNames(context);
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

function allowedNames(context: Rule.RuleContext): Set<string> {
  return isTestFile(context)
    ? new Set([...ALLOWED_NAMES, TEST_CASE_NAME])
    : ALLOWED_NAMES;
}

function isTestFile(context: Rule.RuleContext): boolean {
  const path = relative(context.cwd, context.filename);
  return (
    TEST_FILE.test(path) || path.split(sep).some((part) => TEST_DIRS.has(part))
  );
}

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
      return def.parent.kind !== "const" || scope.block.type !== "Program";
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
