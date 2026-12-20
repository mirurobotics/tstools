import type { JSSyntaxElement, Rule, Scope, SourceCode } from "eslint";

import { isImportedOrGlobal, isTypeWrapper } from "./binding.js";
import { rootCallee } from "./describe.js";

type Member = Extract<Rule.Node, { type: "MemberExpression" }>;
type CallbackType = "ArrowFunctionExpression" | "FunctionExpression";
type Callback = Extract<Rule.Node, { type: CallbackType }>;
type Parameter = Callback["params"][number];
type ContextParam = Extract<Parameter, { type: "Identifier" }>;
type Pattern = Extract<Parameter, { type: "ObjectPattern" }>;
type PatternProperty = Pattern["properties"][number];
type ReferenceIdentifier = Scope.Reference["identifier"];
type Identifier = Scope.Definition["name"];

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
    .filter((identifier) => isTestName(sourceCode, identifier, SKIP_ALIASES));
}

function contextSkips(sourceCode: SourceCode, callback: Callback): Skip[] {
  const [param] = callback.params;
  if (param === undefined || !isTestCallback(sourceCode, callback)) {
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

function isTestCallback(sourceCode: SourceCode, node: Callback): boolean {
  const { parent } = node;
  if (parent.type !== "CallExpression" || CALL_TYPES.has(parent.callee.type)) {
    return false;
  }
  const root = rootCallee(parent.callee);
  return (
    root.type === "Identifier" && isTestName(sourceCode, root, CONTEXT_CALLEES)
  );
}

function destructuredSkips(pattern: Pattern): Skip[] {
  const properties = pattern.properties.filter(isSkipProperty);
  return properties.map((property) => ({ node: property, name: SKIP }));
}

function isSkipProperty(property: PatternProperty): boolean {
  if (property.type !== "Property" || property.computed) {
    return false;
  }
  return property.key.type === "Identifier" && property.key.name === SKIP;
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
  if (member?.type !== "MemberExpression" || member.object !== object) {
    return false;
  }
  if (member.computed || member.property.type !== "Identifier") {
    return false;
  }
  return member.property.name === SKIP;
}

function modifierName(
  sourceCode: SourceCode,
  member: Member,
): string | undefined {
  const { property } = member;
  if (member.computed || property.type !== "Identifier") {
    return undefined;
  }
  const root = rootCallee(member.object);
  if (root.type !== "Identifier" || !SKIP_MODIFIERS.has(property.name)) {
    return undefined;
  }
  return isTestName(sourceCode, root, TEST_CALLEES)
    ? `${root.name}.${property.name}`
    : undefined;
}

function isTestName(
  sourceCode: SourceCode,
  identifier: Identifier,
  names: ReadonlySet<string>,
): boolean {
  return (
    names.has(identifier.name) && isImportedOrGlobal(sourceCode, identifier)
  );
}

function report(
  context: Rule.RuleContext,
  node: JSSyntaxElement,
  name: string,
): void {
  context.report({ node, messageId: "skipped", data: { name } });
}
