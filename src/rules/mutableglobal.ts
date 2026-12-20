import type { Rule, Scope, SourceCode } from "eslint";

import { isAmbient, isDeclarationFile, isModuleScope } from "./binding.js";

const COLLECTIONS = new Set(["Array", "Map", "Set", "WeakMap", "WeakSet"]);
const CALLABLE_COLLECTIONS = new Set(["Array"]);
const READONLY_TYPES = new Set([
  "ReadonlyArray",
  "ReadonlyMap",
  "ReadonlySet",
  "const",
]);
const ARRAY_TYPES = new Set(["TSArrayType", "TSTupleType"]);
const ASSERTIONS = new Set(["TSAsExpression", "TSTypeAssertion"]);
const WRAPPERS = new Set([
  ...ASSERTIONS,
  "TSNonNullExpression",
  "TSSatisfiesExpression",
]);

type Declaration = Extract<Rule.Node, { type: "VariableDeclaration" }>;
type Field = Extract<Rule.Node, { type: "PropertyDefinition" }>;
type Value = Extract<Rule.Node, { type: "VariableDeclarator" }>["init"];
type Identifier = Scope.Definition["name"];

interface TypeNode {
  type: string;
  operator?: string;
  typeName?: { name?: string };
  typeArguments?: { params: TypeNode[] };
}

interface Wrapper {
  type: string;
  expression: Value;
  typeAnnotation?: TypeNode;
}

interface Annotated {
  type: string;
  typeAnnotation?: { typeAnnotation: TypeNode };
}

export const mutableglobal: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow mutable global state" },
    schema: [],
    messages: {
      mutableGlobal:
        "`let` `{{name}}` is a global variable; use a const or a function instead",
      emptyCollection:
        "`{{name}}` is an empty global collection; build it in a function or type it readonly",
      mutableStatic:
        "static `{{name}}` is a global variable; make it readonly or use a function instead",
    },
  },
  create(context) {
    if (isDeclarationFile(context.filename)) {
      return {};
    }
    const checkField = (node: Field): void => {
      if (node.static && !isAmbient(context.sourceCode, node.parent)) {
        checkStatic(context, node);
      }
    };
    return {
      VariableDeclaration: (node: Declaration): void => {
        if (
          isAmbient(context.sourceCode, node) ||
          !isModuleScope(context.sourceCode.getScope(node))
        ) {
          return;
        }
        if (node.kind === "let") {
          checkLet(context, node);
        } else if (node.kind === "const") {
          checkConst(context, node);
        }
      },
      AccessorProperty: checkField,
      PropertyDefinition: checkField,
    };
  },
};

function checkLet(context: Rule.RuleContext, node: Declaration): void {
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
}

function checkConst(context: Rule.RuleContext, node: Declaration): void {
  for (const { id, init } of node.declarations) {
    if (
      id.type === "Identifier" &&
      isMutableCollection(context.sourceCode, id, init)
    ) {
      context.report({
        node: id,
        messageId: "emptyCollection",
        data: { name: id.name },
      });
    }
  }
}

function checkStatic(context: Rule.RuleContext, node: Field): void {
  if (
    isReadonly(node) &&
    !isMutableCollection(context.sourceCode, node, node.value)
  ) {
    return;
  }
  context.report({
    node: node.key,
    messageId: isReadonly(node) ? "emptyCollection" : "mutableStatic",
    data: { name: context.sourceCode.getText(node.key) },
  });
}

function isReadonly(node: Field): boolean {
  return "readonly" in node && node.readonly === true;
}

function isMutableCollection(
  sourceCode: SourceCode,
  target: Annotated,
  value: Value,
): boolean {
  return (
    isEmptyCollection(sourceCode, value) &&
    !isReadonlyType(target.typeAnnotation?.typeAnnotation)
  );
}

function isEmptyCollection(sourceCode: SourceCode, value: Value): boolean {
  if (isWrapper(value)) {
    return (
      !isReadonlyAssertion(value) &&
      isEmptyCollection(sourceCode, value.expression)
    );
  }
  if (value?.type === "ArrayExpression") {
    return value.elements.length === 0;
  }
  if (
    (value?.type !== "NewExpression" && value?.type !== "CallExpression") ||
    value.arguments.length > 0 ||
    value.callee.type !== "Identifier"
  ) {
    return false;
  }
  const names =
    value.type === "NewExpression" ? COLLECTIONS : CALLABLE_COLLECTIONS;
  return names.has(value.callee.name) && isBuiltin(sourceCode, value.callee);
}

function isBuiltin(sourceCode: SourceCode, name: Identifier): boolean {
  const reference = sourceCode
    .getScope(name)
    .references.find((candidate) => candidate.identifier === name);
  return (reference?.resolved?.defs.length ?? 0) === 0;
}

function isWrapper(value: Value): value is Value & Wrapper {
  return WRAPPERS.has(value?.type ?? "");
}

function isReadonlyAssertion(wrapper: Wrapper): boolean {
  return ASSERTIONS.has(wrapper.type) && isReadonlyType(wrapper.typeAnnotation);
}

function isReadonlyType(type: TypeNode | undefined): boolean {
  if (type?.typeName?.name === "Readonly") {
    const inner = type.typeArguments?.params[0];
    return ARRAY_TYPES.has(inner?.type ?? "") || isReadonlyType(inner);
  }
  return (
    type?.operator === "readonly" ||
    READONLY_TYPES.has(type?.typeName?.name ?? "")
  );
}
