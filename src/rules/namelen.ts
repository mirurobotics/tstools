import type { Rule, Scope, SourceCode } from "eslint";

import {
  isAmbient,
  isDeclarationFile,
  isModuleScope,
  isShorthandField,
  parameterProperty,
} from "./binding.js";

const MAX_CHARS = 30;
const MAX_LOCAL_CHARS = 20;
const ITEM_DEFINITIONS = new Set([
  "ClassName",
  "FunctionName",
  "TSEnumMemberName",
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
    const checkMember = memberChecker(context);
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

function memberChecker(context: Rule.RuleContext): (node: Rule.Node) => void {
  const checkedMembers = new Map<Rule.Node | null, Set<string>>();
  return (node) => {
    if (isOverride(node) || isAmbient(context.sourceCode, node)) {
      return;
    }
    const name = memberName(node);
    if (name === undefined) {
      return;
    }
    const checked = checkedMembers.get(node.parent) ?? new Set<string>();
    checkedMembers.set(node.parent, checked);
    const key = memberKey(node, name);
    if (!checked.has(key)) {
      checked.add(key);
      checkName(context, name, MAX_CHARS);
    }
  };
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

function memberKey(node: Rule.Node, name: Name): string {
  const isStatic = "static" in node && node.static === true;
  return `${String(isStatic)} ${name.type} ${name.name}`;
}

function checkBindings(context: Rule.RuleContext): void {
  const { sourceCode } = context;
  const variables = sourceCode.scopeManager.scopes.flatMap(
    (scope) => scope.variables,
  );
  const seen = new Set<Name>();
  for (const variable of variables) {
    const [strictest] = variable.defs
      .filter((def) => isNamed(def) && !seen.has(def.name))
      .flatMap((def) => {
        const limit = definitionLimit(sourceCode, variable.scope, def);
        return limit === undefined ? [] : [{ name: def.name, limit }];
      })
      .sort((left, right) => left.limit - right.limit);
    variable.defs.forEach((def) => seen.add(def.name));
    if (strictest !== undefined) {
      checkName(context, strictest.name, strictest.limit);
    }
  }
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

function isNamed(definition: Scope.Definition): boolean {
  return definition.name.type === "Identifier";
}

function definitionLimit(
  sourceCode: SourceCode,
  scope: Scope.Scope,
  definition: Scope.Definition,
): number | undefined {
  if (isAmbient(sourceCode, definition.name)) {
    return undefined;
  }
  const property = parameterProperty(sourceCode, definition.name);
  if (property !== undefined && isOverride(property)) {
    return undefined;
  }
  if (ITEM_DEFINITIONS.has(definition.type)) {
    return MAX_CHARS;
  }
  if (!BINDING_DEFINITIONS.has(definition.type)) {
    return undefined;
  }
  if (isShorthandField(sourceCode, definition.name)) {
    return undefined;
  }
  const isModuleVariable =
    definition.type === "Variable" && isModuleScope(scope);
  return isModuleVariable || property !== undefined
    ? MAX_CHARS
    : MAX_LOCAL_CHARS;
}

function isOverride(node: { type: string }): boolean {
  return "override" in node && node.override === true;
}
