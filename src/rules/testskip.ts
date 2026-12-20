import type { JSSyntaxElement, Rule, Scope, SourceCode } from "eslint";

import { rootCallee } from "./describe.js";

type Member = Extract<Rule.Node, { type: "MemberExpression" }>;
type CallbackType = "ArrowFunctionExpression" | "FunctionExpression";
type Callback = Extract<Rule.Node, { type: CallbackType }>;
type Parameter = Callback["params"][number];
type Pattern = Extract<Parameter, { type: "ObjectPattern" }>;
type PatternProperty = Pattern["properties"][number];
type Identifier = Scope.Definition["name"];
type ReferenceIdentifier = Scope.Reference["identifier"];

const SKIP = "skip";
const TEST_CALLEES = new Set(["describe", "it", "suite", "test"]);
const CONTEXT_CALLEES = new Set(["it", "test"]);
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
    const contexts = new Set<Identifier>();
    const checkCallback = (node: Callback): void => {
      const [param] = node.params;
      if (param === undefined || !isTestCallback(node)) {
        return;
      }
      if (param.type === "Identifier") {
        contexts.add(param);
      }
      const property = skipProperty(param);
      if (property !== undefined) {
        report(context, property, SKIP);
      }
    };
    return {
      Program: (): void => {
        for (const alias of aliasReferences(context.sourceCode)) {
          report(context, alias, alias.name);
        }
      },
      ArrowFunctionExpression: checkCallback,
      FunctionExpression: checkCallback,
      MemberExpression: (node: Member): void => {
        const name = skipName(context.sourceCode, node, contexts);
        if (name !== undefined) {
          report(context, node, name);
        }
      },
    };
  },
};

function aliasReferences(sourceCode: SourceCode): ReferenceIdentifier[] {
  return sourceCode.scopeManager.scopes
    .flatMap((scope) => scope.references)
    .map((reference) => reference.identifier)
    .filter((identifier) => SKIP_ALIASES.has(identifier.name));
}

function isTestCallback(node: Callback): boolean {
  const { parent } = node;
  if (parent.type !== "CallExpression" || CALL_TYPES.has(parent.callee.type)) {
    return false;
  }
  const root = rootCallee(parent.callee);
  return root.type === "Identifier" && CONTEXT_CALLEES.has(root.name);
}

function skipProperty(param: Parameter): PatternProperty | undefined {
  if (param.type !== "ObjectPattern") {
    return undefined;
  }
  return param.properties.find(
    (property) =>
      property.type === "Property" &&
      !property.computed &&
      property.key.type === "Identifier" &&
      property.key.name === SKIP,
  );
}

function skipName(
  sourceCode: SourceCode,
  member: Member,
  contexts: ReadonlySet<Identifier>,
): string | undefined {
  const { object, property } = member;
  const root = rootCallee(object);
  if (
    member.computed ||
    property.type !== "Identifier" ||
    root.type !== "Identifier"
  ) {
    return undefined;
  }
  const isModifier =
    SKIP_MODIFIERS.has(property.name) && TEST_CALLEES.has(root.name);
  const isContextSkip =
    property.name === SKIP &&
    object === root &&
    isContext(sourceCode, root, contexts);
  return isModifier || isContextSkip
    ? `${root.name}.${property.name}`
    : undefined;
}

function isContext(
  sourceCode: SourceCode,
  identifier: Identifier,
  contexts: ReadonlySet<Identifier>,
): boolean {
  const reference = sourceCode
    .getScope(identifier)
    .references.find((candidate) => candidate.identifier === identifier);
  const [binding] = reference?.resolved?.identifiers ?? [];
  return binding !== undefined && contexts.has(binding);
}

function report(
  context: Rule.RuleContext,
  node: JSSyntaxElement,
  name: string,
): void {
  context.report({ node, messageId: "skipped", data: { name } });
}
