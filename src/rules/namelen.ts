import type { Rule, Scope, SourceCode } from "eslint";

import {
  bindingParent,
  isAmbient,
  isDeclarationFile,
  isModuleScope,
  isShorthandField,
} from "./binding.js";

const MAX_CHARS = 30;
const MAX_LOCAL_CHARS = 20;
const ITEM_DEFINITIONS = new Set([
  "ClassName",
  "FunctionName",
  "TSEnumMember",
  "TSEnumName",
  "Type",
]);
const BINDING_DEFINITIONS = new Set(["CatchClause", "Parameter", "Variable"]);

type MemberKey = Extract<Rule.Node, { type: "MethodDefinition" }>["key"];
type Name = Extract<MemberKey, { type: "Identifier" | "PrivateIdentifier" }>;

export const namelen: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: `Limit names to ${MAX_CHARS} chars and locals to ${MAX_LOCAL_CHARS}`,
    },
    schema: [],
    messages: {
      tooLong:
        "name `{{name}}` is {{length}} chars (limit {{limit}}); use a shorter name",
    },
  },
  create(context) {
    if (isDeclarationFile(context.filename)) {
      return {};
    }
    const checkMember = (node: Rule.Node): void => {
      if (isOverride(node) || isAmbient(context.sourceCode, node)) {
        return;
      }
      const name = memberName(node);
      if (name !== undefined) {
        checkName(context, name, MAX_CHARS);
      }
    };
    return {
      AccessorProperty: checkMember,
      MethodDefinition: checkMember,
      PropertyDefinition: checkMember,
      TSAbstractAccessorProperty: checkMember,
      TSAbstractMethodDefinition: checkMember,
      TSAbstractPropertyDefinition: checkMember,
      TSMethodSignature: checkMember,
      TSPropertySignature: checkMember,
      Program: (): void => {
        checkBindings(context);
      },
    };
  },
};

function isOverride(node: Rule.Node): boolean {
  return "override" in node && node.override === true;
}

function memberName(node: Rule.Node): Name | undefined {
  if (!("key" in node) || node.computed) {
    return undefined;
  }
  const { key } = node;
  return key.type === "Identifier" || key.type === "PrivateIdentifier"
    ? key
    : undefined;
}

function checkName(context: Rule.RuleContext, node: Name, limit: number): void {
  const length = [...node.name].length;
  if (length > limit) {
    context.report({
      node,
      messageId: "tooLong",
      data: { name: node.name, length, limit },
    });
  }
}

function checkBindings(context: Rule.RuleContext): void {
  const { sourceCode } = context;
  const variables = sourceCode.scopeManager.scopes.flatMap(
    (scope) => scope.variables,
  );
  const seen = new Set<Name>();
  for (const variable of variables) {
    const [definition] = variable.defs;
    if (!isNamed(definition) || seen.has(definition.name)) {
      continue;
    }
    seen.add(definition.name);
    if (isChecked(sourceCode, definition)) {
      const limit = bindingLimit(sourceCode, variable.scope, definition);
      checkName(context, definition.name, limit);
    }
  }
}

function isNamed(
  definition: Scope.Definition | undefined,
): definition is Scope.Definition {
  return definition?.name.type === "Identifier";
}

function isChecked(
  sourceCode: SourceCode,
  definition: Scope.Definition,
): boolean {
  if (isAmbient(sourceCode, definition.name)) {
    return false;
  }
  if (ITEM_DEFINITIONS.has(definition.type)) {
    return true;
  }
  return (
    BINDING_DEFINITIONS.has(definition.type) &&
    !isShorthandField(sourceCode, definition.name)
  );
}

function bindingLimit(
  sourceCode: SourceCode,
  scope: Scope.Scope,
  definition: Scope.Definition,
): number {
  if (ITEM_DEFINITIONS.has(definition.type)) {
    return MAX_CHARS;
  }
  const isModuleVariable =
    definition.type === "Variable" && isModuleScope(scope);
  return isModuleVariable || isParameterProperty(sourceCode, definition.name)
    ? MAX_CHARS
    : MAX_LOCAL_CHARS;
}

function isParameterProperty(
  sourceCode: SourceCode,
  name: Scope.Definition["name"],
): boolean {
  const parent: { type: string } | undefined = bindingParent(sourceCode, name);
  return parent?.type === "TSParameterProperty";
}
