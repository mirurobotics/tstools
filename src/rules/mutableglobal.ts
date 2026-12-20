import type { Rule } from "eslint";

import { isAmbient, isDeclarationFile, isModuleScope } from "./binding.js";

const COLLECTIONS = new Set(["Array", "Map", "Set", "WeakMap", "WeakSet"]);
const READONLY_TYPES = new Set(["ReadonlyArray", "ReadonlyMap", "ReadonlySet"]);

type Declaration = Extract<Rule.Node, { type: "VariableDeclaration" }>;
type Field = Extract<Rule.Node, { type: "PropertyDefinition" }>;
type Value = Extract<Rule.Node, { type: "VariableDeclarator" }>["init"];

interface TypeNode {
  operator?: string;
  typeName?: { name?: string };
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
      PropertyDefinition: (node: Field): void => {
        if (node.static && !isAmbient(context.sourceCode, node)) {
          checkStatic(context, node);
        }
      },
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
    if (id.type === "Identifier" && isMutableCollection(id, init)) {
      context.report({
        node: id,
        messageId: "emptyCollection",
        data: { name: id.name },
      });
    }
  }
}

function checkStatic(context: Rule.RuleContext, node: Field): void {
  if (isReadonly(node) && !isMutableCollection(node, node.value)) {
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

function isMutableCollection(target: Annotated, value: Value): boolean {
  return isEmptyCollection(value) && !isReadonlyType(target);
}

function isEmptyCollection(value: Value): boolean {
  if (value?.type === "ArrayExpression") {
    return value.elements.length === 0;
  }
  return (
    value?.type === "NewExpression" &&
    value.arguments.length === 0 &&
    value.callee.type === "Identifier" &&
    COLLECTIONS.has(value.callee.name)
  );
}

function isReadonlyType(target: Annotated): boolean {
  const type = target.typeAnnotation?.typeAnnotation;
  return (
    type?.operator === "readonly" ||
    READONLY_TYPES.has(type?.typeName?.name ?? "")
  );
}
