import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { namelen } from "./namelen.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function source(...lines: string[]): string {
  return lines.join("\n");
}

function tooLong(
  name: string,
  limit: number,
  line: number,
  column: number,
): RuleTester.TestCaseError {
  const length = [...name].length;
  return { messageId: "tooLong", data: { name, length, limit }, line, column };
}

const WIDE_AT_LIMIT = "𝑥".repeat(20);
const WIDE_OVER_LIMIT = "𝑥".repeat(21);
const DECLARED_TYPE = "export type DeclaredTypeAliasThatIsFarTooLong = 1;";

ruleTester.run("namelen", namelen, {
  valid: [
    source(
      "function functionNameRightAtTheLimitXyz() {}",
      "class ClassNameRightAtTheLimitXyzwvu<TypeParameterRightAtTheLimitXy> {}",
      "type TypeAliasNameRightAtTheLimitXy = number;",
      "interface InterfaceNameRightAtTheLimitXy {}",
      "enum EnumNameRightAtTheLimitXyzwvut { EnumMemberRightAtTheLimitXyzwv }",
      "const moduleConstRightAtTheLimitXyzw = 1;",
    ),
    source(
      "abstract class Shape {",
      "  constructor(private parameterPropertyAtTheLimitXyz: number) {}",
      "  propertyNameRightAtTheLimitXyz = 1;",
      "  #privateNameRightAtTheLimitXyzw = 2;",
      "  accessor accessorNameRightAtTheLimitXyz = 3;",
      "  methodNameRightAtTheLimitXyzwv() {}",
      "  abstract abstractMethodAtTheLimitXyzwvu(): void;",
      "}",
      "interface Shaped {",
      "  propertySignatureAtTheLimitXyz: number;",
      "  methodSignatureRightAtTheLimit(): void;",
      "}",
    ),
    source(
      "function run(parameterAtTheLimitX) {",
      "  const localNameAtTheLimitX = 1;",
      "  try {} catch (catchAtTheLimitXyzwv) {}",
      "}",
      "{ const blockLocalAtTheLimit = 1; }",
    ),
    source(
      'import { importedNameThatIsFarTooLongXyz } from "md";',
      'import * as namespaceImportThatIsFarTooLong from "md";',
      "const config = {",
      "  objectKeyNameThatIsFarTooLongXyz: 1,",
      "  objectMethodNameThatIsFarTooLong() {},",
      "};",
    ),
    source(
      "class Child extends Base {",
      "  constructor(",
      "    public override inheritedParameterThatIsFarTooLong: number,",
      "    protected override defaultedOverrideThatIsFarTooLong = 1,",
      "  ) { super(); }",
      "  override overriddenMethodThatIsFarTooLong() {}",
      "  override overriddenPropertyThatIsFarTooLong = 1;",
      '  ["computedMethodNameThatIsFarTooLong"]() {}',
      "  [computedPropertyKeyThatIsFarTooLong] = 2;",
      "}",
      'interface Keyed { ["computedSignatureThatIsFarTooLong"]: number }',
      'enum Quoted { "stringKeyedMemberThatIsFarTooLong" = 1 }',
    ),
    source(
      "function run({ shorthandParameterOverLimit, defaultedParameterOver = 1 }, point) {",
      "  const { shorthandLocalOverTheLimit, defaultedLocalOverLimit = 2 } = point;",
      "}",
    ),
    source(
      "declare function declaredFunctionThatIsFarTooLong(declaredParamOverLimit: 1): void;",
      "declare const declaredConstantThatIsFarTooLong: number;",
      "declare class DeclaredClassThatIsFarTooLongXy { declaredMemberThatIsFarTooLongX: 1 }",
      "declare namespace Ambient { function namespacedFunctionThatIsTooLong(): void; }",
      'declare module "md" { interface ModuleInterfaceThatIsFarTooLong {} }',
      "declare global { interface Window { globalPropertyThatIsFarTooLongX: 1 } }",
      "class Model { declare declaredFieldThatIsFarTooLongXyz: number; }",
      "export {};",
    ),
    { code: DECLARED_TYPE, filename: "types.d.ts" },
    { code: DECLARED_TYPE, filename: "types.d.mts" },
    { code: DECLARED_TYPE, filename: "types.d.cts" },
    source("function run() {", `  let ${WIDE_AT_LIMIT} = 1;`, "}"),
  ],
  invalid: [
    {
      code: source("function run() {", "  let localNameOverLimitXyz = 1;", "}"),
      errors: [
        {
          message:
            "name `localNameOverLimitXyz` is 21 chars (limit 20); use a shorter name",
          line: 2,
          column: 7,
        },
      ],
    },
    {
      code: source(
        "function functionNameJustOverTheLimitXyz<TypeParamJustOverTheLimitXyzwvu>() {}",
        "type TypeAliasNameJustOverTheLimitXy = number;",
        "interface InterfaceNameJustOverTheLimitXy {}",
        "enum EnumNameJustOverTheLimitXyzwvut { EnumMemberJustOverTheLimitXyzwv }",
      ),
      errors: [
        tooLong("functionNameJustOverTheLimitXyz", 30, 1, 10),
        tooLong("TypeParamJustOverTheLimitXyzwvu", 30, 1, 42),
        tooLong("TypeAliasNameJustOverTheLimitXy", 30, 2, 6),
        tooLong("InterfaceNameJustOverTheLimitXy", 30, 3, 11),
        tooLong("EnumNameJustOverTheLimitXyzwvut", 30, 4, 6),
        tooLong("EnumMemberJustOverTheLimitXyzwv", 30, 4, 40),
      ],
    },
    {
      code: "class ClassNameJustOverTheLimitXyzwvu {}",
      errors: [tooLong("ClassNameJustOverTheLimitXyzwvu", 30, 1, 7)],
    },
    {
      code: source(
        "abstract class Shape {",
        "  propertyNameJustOverTheLimitXyz = 1;",
        "  #privateNameJustOverTheLimitXyzw = 2;",
        "  accessor accessorNameJustOverTheLimitXyz = 3;",
        "  static methodNameJustOverTheLimitXyzwv() {}",
        "  set setterNameJustOverTheLimitXyzwv(value: number) {}",
        "  abstract abstractMethodJustOverTheLimitX(): void;",
        "  abstract abstractPropertyOverTheLimitXyz: number;",
        "  abstract accessor abstractAccessorJustOverLimitXy: number;",
        "}",
      ),
      errors: [
        tooLong("propertyNameJustOverTheLimitXyz", 30, 2, 3),
        tooLong("privateNameJustOverTheLimitXyzw", 30, 3, 3),
        tooLong("accessorNameJustOverTheLimitXyz", 30, 4, 12),
        tooLong("methodNameJustOverTheLimitXyzwv", 30, 5, 10),
        tooLong("setterNameJustOverTheLimitXyzwv", 30, 6, 7),
        tooLong("abstractMethodJustOverTheLimitX", 30, 7, 12),
        tooLong("abstractPropertyOverTheLimitXyz", 30, 8, 12),
        tooLong("abstractAccessorJustOverLimitXy", 30, 9, 21),
      ],
    },
    {
      code: source(
        "class Shape {",
        "  overloadedMethodJustOverLimitXy(): void;",
        "  overloadedMethodJustOverLimitXy(size: number): void;",
        "  overloadedMethodJustOverLimitXy() {}",
        "  get accessorPairJustOverTheLimitXyz() { return 1; }",
        "  set accessorPairJustOverTheLimitXyz(value: number) {}",
        "  static accessorPairJustOverTheLimitXyz = 2;",
        "  #accessorPairJustOverTheLimitXyz = 3;",
        "}",
        "class Other { overloadedMethodJustOverLimitXy() {} }",
        "interface Shaped {",
        "  signatureOverloadJustOverLimitX(): void;",
        "  signatureOverloadJustOverLimitX(size: number): void;",
        "}",
      ),
      errors: [
        tooLong("overloadedMethodJustOverLimitXy", 30, 2, 3),
        tooLong("accessorPairJustOverTheLimitXyz", 30, 5, 7),
        tooLong("accessorPairJustOverTheLimitXyz", 30, 7, 10),
        tooLong("accessorPairJustOverTheLimitXyz", 30, 8, 3),
        tooLong("overloadedMethodJustOverLimitXy", 30, 10, 15),
        tooLong("signatureOverloadJustOverLimitX", 30, 12, 3),
      ],
    },
    {
      code: source(
        "interface Shaped {",
        "  propertySignatureJustOverLimitX: number;",
        "  methodSignatureJustOverTheLimit(): void;",
        "}",
        "type Shape = {",
        "  literalPropertyJustOverTheLimit: number;",
        "  literalMethodJustOverTheLimitXy(): void;",
        "};",
      ),
      errors: [
        tooLong("propertySignatureJustOverLimitX", 30, 2, 3),
        tooLong("methodSignatureJustOverTheLimit", 30, 3, 3),
        tooLong("literalPropertyJustOverTheLimit", 30, 6, 3),
        tooLong("literalMethodJustOverTheLimitXy", 30, 7, 3),
      ],
    },
    {
      code: source(
        "const moduleConstJustOverTheLimitXyzw = 1;",
        "export let exportedLetJustOverTheLimitXyzw = 2;",
        "namespace Store { export const namespaceConstJustOverLimitXyzw = 3; }",
      ),
      errors: [
        tooLong("moduleConstJustOverTheLimitXyzw", 30, 1, 7),
        tooLong("exportedLetJustOverTheLimitXyzw", 30, 2, 12),
        tooLong("namespaceConstJustOverLimitXyzw", 30, 3, 32),
      ],
    },
    {
      code: source(
        "class Point {",
        "  constructor(",
        "    private readonly parameterPropertyJustOverLimitX: number,",
        "    public defaultedPropertyJustOverLimitX = 1,",
        "  ) {}",
        "}",
      ),
      errors: [
        tooLong("parameterPropertyJustOverLimitX", 30, 3, 22),
        tooLong("defaultedPropertyJustOverLimitX", 30, 4, 12),
      ],
    },
    {
      code: source(
        "function run(parameterOverLimitXyz) {",
        "  const localConstOverLimitXy = 1;",
        "  try {} catch (catchBindingOverLimit) {}",
        "  return (arrowParamOverLimitXy) => arrowParamOverLimitXy;",
        "}",
        "class Shape { area(methodParamOverLimitX: number) {} }",
        "interface Sized { size(signatureArgOverLimit: number): void }",
      ),
      errors: [
        tooLong("parameterOverLimitXyz", 20, 1, 14),
        tooLong("localConstOverLimitXy", 20, 2, 9),
        tooLong("catchBindingOverLimit", 20, 3, 17),
        tooLong("arrowParamOverLimitXy", 20, 4, 11),
        tooLong("methodParamOverLimitX", 20, 6, 20),
        tooLong("signatureArgOverLimit", 20, 7, 24),
      ],
    },
    {
      code: source(
        "{ const blockLocalOverLimitXy = 1; }",
        "for (const loopLocalOverTheLimit of list) {}",
      ),
      errors: [
        tooLong("blockLocalOverLimitXy", 20, 1, 9),
        tooLong("loopLocalOverTheLimit", 20, 2, 12),
      ],
    },
    {
      code: source(
        "function run({ key: renamedParamOverLimit = 1 }, point) {",
        "  const { key: renamedLocalOverLimit = 2 } = point;",
        "}",
      ),
      errors: [
        tooLong("renamedParamOverLimit", 20, 1, 21),
        tooLong("renamedLocalOverLimit", 20, 2, 16),
      ],
    },
    {
      code: source("function run() {", `  let ${WIDE_OVER_LIMIT} = 1;`, "}"),
      errors: [tooLong(WIDE_OVER_LIMIT, 20, 2, 7)],
    },
    {
      code: source(
        "function run() {",
        "  type localNameOverLimitXyz = number;",
        "  const localNameOverLimitXyz = 1;",
        "}",
      ),
      errors: [tooLong("localNameOverLimitXyz", 20, 3, 9)],
    },
    {
      code: source(
        "function overloadNameOverTheLimitXyzwvut(): void;",
        "function overloadNameOverTheLimitXyzwvut() {}",
      ),
      errors: [tooLong("overloadNameOverTheLimitXyzwvut", 30, 1, 10)],
    },
    {
      code: DECLARED_TYPE,
      filename: "types.ts",
      errors: [tooLong("DeclaredTypeAliasThatIsFarTooLong", 30, 1, 13)],
    },
  ],
});
