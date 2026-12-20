import type { JSSyntaxElement, Rule, Scope, SourceCode } from "eslint";

import { isImportedOrGlobal, isTypeWrapper } from "./binding.js";
import { isCallbackOf, rootCallee } from "./describe.js";

type Member = Extract<Rule.Node, { type: "MemberExpression" }>;
type CallbackType = "ArrowFunctionExpression" | "FunctionExpression";
type Callback = Extract<Rule.Node, { type: CallbackType }>;
type Parameter = Callback["params"][number];
type ContextParam = Extract<Parameter, { type: "Identifier" }>;
type Pattern = Extract<Parameter, { type: "ObjectPattern" }>;
type PatternProperty = Pattern["properties"][number];
type ReferenceIdentifier = Scope.Reference["identifier"];

interface Skip {
  node: JSSyntaxElement;
  name: string;
}

const SKIP = "skip";
const TEST_CALLEES = new Set(["describe", "it", "suite", "test"]);
const CONTEXT_CALLEES = new Set(["afterEach", "beforeEach", "it", "test"]);
const SKIP_MODIFIERS = new Set([SKIP, "skipIf", "runIf"]);
const SKIP_ALIASES = new Set(["xdescribe", "xit", "xtest"]);
const CALL_TYPES = new Set(["CallExpression", "TaggedTemplateExpression"]);

export const testskip: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow skipping tests at runtime" },
    schema: [],
    messages: {
      skipped:
        "`{{name}}` is not allowed; exclude platform-specific tests in the test runner config instead",
    },
  },
  create(context) {
    const checkCallback = (node: Callback): void => {
      for (const skip of contextSkips(context.sourceCode, node)) {
        report(context, skip.node, skip.name);
      }
    };
    return {
      Program: (): void => {
        for (const alias of aliasIdentifiers(context.sourceCode)) {
          report(context, alias, alias.name);
        }
      },
      ArrowFunctionExpression: checkCallback,
      FunctionExpression: checkCallback,
      MemberExpression: (node: Member): void => {
        const name = modifierName(context.sourceCode, node);
        if (name !== undefined) {
          report(context, node, name);
        }
      },
    };
  },
};

function aliasIdentifiers(sourceCode: SourceCode): ReferenceIdentifier[] {
  return sourceCode.scopeManager.scopes
    .flatMap((scope) => scope.references)
    .map((reference) => reference.identifier)
    .filter((identifier) => identifier.type === "Identifier")
    .filter(
      (identifier) =>
        SKIP_ALIASES.has(identifier.name) &&
        isImportedOrGlobal(sourceCode, identifier),
    );
}

function contextSkips(sourceCode: SourceCode, callback: Callback): Skip[] {
  const [param] = callback.params;
  if (param === undefined || !isTestCallback(callback)) {
    return [];
  }
  switch (param.type) {
    case "ObjectPattern":
      return destructuredSkips(param);
    case "Identifier":
      return memberSkips(sourceCode, callback, param);
    default:
      return [];
  }
}

function isTestCallback(node: Callback): boolean {
  return (
    node.parent.type === "CallExpression" &&
    !CALL_TYPES.has(node.parent.callee.type) &&
    isCallbackOf(node, CONTEXT_CALLEES)
  );
}

function destructuredSkips(pattern: Pattern): Skip[] {
  const properties = pattern.properties.filter(isSkipProperty);
  return properties.map((property) => ({ node: property, name: SKIP }));
}

function isSkipProperty(property: PatternProperty): boolean {
  return (
    property.type === "Property" &&
    !property.computed &&
    property.key.type === "Identifier" &&
    property.key.name === SKIP
  );
}

function memberSkips(
  sourceCode: SourceCode,
  callback: Callback,
  param: ContextParam,
): Skip[] {
  const name = `${param.name}.${SKIP}`;
  return sourceCode
    .getDeclaredVariables(callback)
    .filter((variable) => variable.identifiers.includes(param))
    .flatMap((variable) => variable.references)
    .map((reference) => reference.identifier)
    .filter((identifier) => isSkipAccess(sourceCode, identifier))
    .map((identifier) => ({ node: identifier, name }));
}

function isSkipAccess(
  sourceCode: SourceCode,
  identifier: ReferenceIdentifier,
): boolean {
  if (identifier.type !== "Identifier") {
    return false;
  }
  const ancestors = sourceCode.getAncestors(identifier);
  const index = ancestors.findLastIndex((node) => !isTypeWrapper(node));
  const member = ancestors[index];
  const object = ancestors[index + 1] ?? identifier;
  return (
    member?.type === "MemberExpression" &&
    member.object === object &&
    !member.computed &&
    member.property.type === "Identifier" &&
    member.property.name === SKIP
  );
}

function modifierName(
  sourceCode: SourceCode,
  member: Member,
): string | undefined {
  const { property } = member;
  const root = rootCallee(member.object);
  if (
    member.computed ||
    property.type !== "Identifier" ||
    root.type !== "Identifier"
  ) {
    return undefined;
  }
  const isModifier =
    SKIP_MODIFIERS.has(property.name) &&
    TEST_CALLEES.has(root.name) &&
    isImportedOrGlobal(sourceCode, root);
  return isModifier ? `${root.name}.${property.name}` : undefined;
}

function report(
  context: Rule.RuleContext,
  node: JSSyntaxElement,
  name: string,
): void {
  context.report({ node, messageId: "skipped", data: { name } });
}
