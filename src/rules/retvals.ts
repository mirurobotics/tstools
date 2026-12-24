import type { Rule } from "eslint";

import type { FunctionNode } from "./functionnode.js";
import { functionLabel, functionName } from "./functionnode.js";
import type { TypeNode } from "./nodeshape.js";
import { isTypeWrapper } from "./nodeshape.js";

const TRANSPARENT_TYPES = new Set(["Promise", "Readonly"]);
const HOOK_NAME = /^use[A-Z0-9]/;
const TUPLE_LITERAL = [
  ":matches(TSAsExpression, TSTypeAssertion)[typeAnnotation.typeName.name='const']",
  "ArrayExpression[elements.length>1]:not(:has(> SpreadElement))",
].join(" > ");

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
    const tupleReturns: boolean[] = [];
    return {
      ":function": (): void => {
        tupleReturns.push(false);
      },
      [TUPLE_LITERAL]: (node: Rule.Node): void => {
        if (isReturned(node)) {
          tupleReturns[tupleReturns.length - 1] = true;
        }
      },
      ":function:exit": (node: FunctionNode): void => {
        const isInferred = tupleReturns.pop() ?? false;
        const type = returnType(node);
        const isReported = type === undefined ? isInferred : isTuple(type);
        if (isReported && !isSignatureFixed(node)) {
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

function isReturned(node: Rule.Node): boolean {
  const { parent } = node;
  switch (parent?.type) {
    case "ReturnStatement":
      return true;
    case "ArrowFunctionExpression":
      return parent.body === node;
    case "ConditionalExpression":
      return parent.test !== node && isReturned(parent);
    default:
      return isTypeWrapper(parent) && isReturned(parent);
  }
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

function isSignatureFixed(node: FunctionNode): boolean {
  return isHook(node) || isOverride(node.parent) || isCallback(node);
}

function isHook(node: FunctionNode): boolean {
  return HOOK_NAME.test(functionName(node) ?? "");
}

function isOverride(member: object): boolean {
  return "override" in member && member.override === true;
}

function isCallback(node: FunctionNode): boolean {
  const { parent } = node;
  if (parent.type === "CallExpression" || parent.type === "NewExpression") {
    return parent.callee !== node;
  }
  return String(parent.type) === "JSXExpressionContainer";
}
