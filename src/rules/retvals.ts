import type { Rule } from "eslint";

import type { FunctionNode } from "./callgraph.js";
import { functionLabel, functionName } from "./funclen.js";

const FUNCTION_TYPES = new Set([
  "ArrowFunctionExpression",
  "FunctionDeclaration",
  "FunctionExpression",
]);
const TRANSPARENT_TYPES = new Set(["Promise", "Readonly"]);
const HOOK_NAME = /^use[A-Z]/;
const RETURNED_TUPLE = [
  ":matches(ReturnStatement, ArrowFunctionExpression)",
  "TSAsExpression[typeAnnotation.typeName.name='const']",
  "ArrayExpression[elements.length>1]:not(:has(> SpreadElement))",
].join(" > ");

interface TypeNode {
  type: string;
  elementTypes?: TypeNode[];
  operator?: string;
  typeAnnotation?: TypeNode;
  typeArguments?: { params: TypeNode[] };
  typeName?: { name?: string };
  types?: TypeNode[];
}

interface Annotated {
  type: string;
  returnType?: { typeAnnotation: TypeNode };
}

export const retvals: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow returning several values as a tuple" },
    schema: [],
    messages: {
      tuple:
        "{{target}} returns several values as a tuple; return an object with a named interface instead",
    },
  },
  create(context) {
    const inferred = new Set<Rule.Node | null>();
    return {
      [RETURNED_TUPLE]: (node: Rule.Node): void => {
        inferred.add(enclosingFunction(node));
      },
      ":function:exit": (node: FunctionNode): void => {
        const type = returnType(node);
        const isReported =
          type === undefined ? inferred.has(node) : isTuple(type);
        if (isReported && !isArgument(node) && !isHook(node)) {
          context.report({
            node,
            messageId: "tuple",
            data: { target: functionLabel(node) },
          });
        }
      },
    };
  },
};

function enclosingFunction(node: Rule.Node | null): Rule.Node | null {
  return node === null || FUNCTION_TYPES.has(node.type)
    ? node
    : enclosingFunction(node.parent);
}

function returnType(node: Annotated): TypeNode | undefined {
  return node.returnType?.typeAnnotation;
}

function isTuple(type: TypeNode): boolean {
  if (type.type !== "TSTupleType") {
    return wrappedTypes(type).some(isTuple);
  }
  const elements = type.elementTypes ?? [];
  return elements.length > 1 && !elements.some(isRest);
}

function wrappedTypes(type: TypeNode): TypeNode[] {
  if (type.type === "TSUnionType") {
    return type.types ?? [];
  }
  if (type.operator === "readonly" && type.typeAnnotation !== undefined) {
    return [type.typeAnnotation];
  }
  return TRANSPARENT_TYPES.has(type.typeName?.name ?? "")
    ? (type.typeArguments?.params ?? [])
    : [];
}

function isRest(element: TypeNode): boolean {
  return element.type === "TSRestType";
}

function isArgument(node: FunctionNode): boolean {
  const { parent } = node;
  if (parent.type !== "CallExpression" && parent.type !== "NewExpression") {
    return false;
  }
  return parent.callee !== node;
}

function isHook(node: FunctionNode): boolean {
  return HOOK_NAME.test(functionName(node) ?? "");
}
