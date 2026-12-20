import type { Rule, SourceCode } from "eslint";

import { isBuiltin } from "./binding.js";
import { isRuleNode } from "./nodeshape.js";

type Member = Extract<Rule.Node, { type: "MemberExpression" }>;

export function isExportsMember(
  sourceCode: SourceCode,
  target: Rule.Node,
): boolean {
  if (target.type !== "MemberExpression") {
    return false;
  }
  if (isModuleExports(sourceCode, target)) {
    return true;
  }
  const { object } = target;
  return isRuleNode(object) && isExportsTarget(sourceCode, object);
}

function isExportsTarget(sourceCode: SourceCode, target: Rule.Node): boolean {
  if (target.type === "Identifier") {
    return target.name === "exports" && isBuiltin(sourceCode, target);
  }
  return isExportsMember(sourceCode, target);
}

function isModuleExports(sourceCode: SourceCode, member: Member): boolean {
  const { object } = member;
  if (object.type !== "Identifier" || object.name !== "module") {
    return false;
  }
  return isBuiltin(sourceCode, object) && propertyName(member) === "exports";
}

function propertyName(member: Member): string | undefined {
  const { computed, property } = member;
  if (property.type === "Literal") {
    return typeof property.value === "string" ? property.value : undefined;
  }
  return !computed && property.type === "Identifier"
    ? property.name
    : undefined;
}
