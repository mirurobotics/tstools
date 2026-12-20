import type { Rule, SourceCode } from "eslint";

import {
  isAmbient,
  isBuiltin,
  isDeclarationFile,
  isModuleScope,
  isTypeWrapper,
} from "./binding.js";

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

type Declaration = Extract<Rule.Node, { type: "VariableDeclaration" }>;
type Field = Extract<Rule.Node, { type: "PropertyDefinition" }>;
type Value = Extract<Rule.Node, { type: "VariableDeclarator" }>["init"];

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
        if (!isModuleLevel(context.sourceCode, node)) {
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

function isModuleLevel(sourceCode: SourceCode, node: Declaration): boolean {
  if (isAmbient(sourceCode, node)) {
    return false;
  }
  return isModuleScope(sourceCode.getScope(node));
}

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
    if (id.type !== "Identifier") {
      continue;
    }
    if (isMutableCollection(context.sourceCode, id, init)) {
      context.report({
        node: id,
        messageId: "emptyCollection",
        data: { name: id.name },
      });
    }
  }
}

function checkStatic(context: Rule.RuleContext, node: Field): void {
  const { sourceCode } = context;
  if (isReadonly(node) && !isMutableCollection(sourceCode, node, node.value)) {
    return;
  }
  context.report({
    node: node.key,
    messageId: isReadonly(node) ? "emptyCollection" : "mutableStatic",
    data: { name: sourceCode.getText(node.key) },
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
  if (!isEmptyCollection(sourceCode, value)) {
    return false;
  }
  return !isReadonlyType(target.typeAnnotation?.typeAnnotation);
}

function isEmptyCollection(sourceCode: SourceCode, value: Value): boolean {
  if (isWrapper(value)) {
    if (isReadonlyAssertion(value)) {
      return false;
    }
    return isEmptyCollection(sourceCode, value.expression);
  }
  if (value?.type === "ArrayExpression") {
    return value.elements.length === 0;
  }
  if (value?.type !== "NewExpression" && value?.type !== "CallExpression") {
    return false;
  }
  if (value.arguments.length > 0 || value.callee.type !== "Identifier") {
    return false;
  }
  const names =
    value.type === "NewExpression" ? COLLECTIONS : CALLABLE_COLLECTIONS;
  return names.has(value.callee.name) && isBuiltin(sourceCode, value.callee);
}

function isWrapper(value: Value): value is Value & Wrapper {
  return isTypeWrapper(value);
}

function isReadonlyAssertion(wrapper: Wrapper): boolean {
  return ASSERTIONS.has(wrapper.type) && isReadonlyType(wrapper.typeAnnotation);
}

function isReadonlyType(type: TypeNode | undefined): boolean {
  if (type?.typeName?.name === "Readonly") {
    const inner = type.typeArguments?.params[0];
    return ARRAY_TYPES.has(inner?.type ?? "") || isReadonlyType(inner);
  }
  if (type?.operator === "readonly") {
    return true;
  }
  return READONLY_TYPES.has(type?.typeName?.name ?? "");
}
