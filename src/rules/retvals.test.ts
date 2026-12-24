import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { retvals } from "./retvals.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function source(...lines: string[]): string {
  return lines.join("\n");
}

function returning(type: string): string {
  return `function pair(): ${type} { return load(); }`;
}

function invalid(code: string, target: string): RuleTester.InvalidTestCase {
  return { code, errors: [{ messageId: "tuple", data: { target } }] };
}

const PAIR = "function `pair`";

ruleTester.run("retvals", retvals, {
  valid: [
    returning("A"),
    returning("[A, B][]"),
    returning("Map<A, [B, C]>"),
    returning("[A]"),
    returning("[A, ...B[]]"),
    "function pair() { return [a, b]; }",
    "function pair() { return [a, b] as Item[]; }",
    "function pair() { return [a, ...rest] as const; }",
    "function pair() { return [a] as const; }",
    "function pair() { return { a, b } as const; }",
    "function pair() { const both = [a, b] as const; return both.length; }",
    "function pair(): unknown { return [a, b] as const; }",
    "items.map((item): [A, B] => load(item));",
    "items.map((item) => [item.a, item.b] as const);",
    "new Loader((item): [A, B] => load(item));",
    "new Loader((item) => [item.a, item.b] as const);",
    "function usePair(): [A, B] { return load(); }",
    "const usePair = () => [a, b] as const;",
    "function use3DPair(): [A, B] { return load(); }",
    "class Loader extends Base { override pair(): [A, B] { return load(); } }",
    {
      code: "<List entry={(item): [A, B] => load(item)} />;",
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    "const pair = () => (([a, b] as const) ? a : b);",
    source(
      "function pairs() {",
      "  return items.map((item) => {",
      "    return [item.a, item.b] as const;",
      "  });",
      "}",
    ),
  ],
  invalid: [
    invalid(returning("[A, B]"), PAIR),
    invalid(returning("[first: A, second: B]"), PAIR),
    invalid(returning("[A, B?]"), PAIR),
    invalid(returning("Promise<[A, B]>"), PAIR),
    invalid(returning("Readonly<[A, B]>"), PAIR),
    invalid(returning("readonly [A, B]"), PAIR),
    invalid(returning("[A, B] | undefined"), PAIR),
    invalid(returning("Promise<[A, B] | undefined>"), PAIR),
    invalid("const pair = (): [A, B] => load();", PAIR),
    invalid("class Loader { pair(): [A, B] { return load(); } }", PAIR),
    invalid("const loader = { pair(): [A, B] { return load(); } };", PAIR),
    invalid("function pair() { return [a, b] as const; }", PAIR),
    invalid("const pair = () => [a, b] as const;", PAIR),
    invalid("const pair = () => (ok ? ([a, b] as const) : null);", PAIR),
    invalid("const pair = () => (ok ? null : ([a, b] as const));", PAIR),
    invalid("const pair = () => cached ?? ([a, b] as const);", PAIR),
    invalid("const pair = () => [a, b] as const satisfies Pair;", PAIR),
    invalid("function pair() { return <const>[a, b]; }", PAIR),
    invalid(
      source(
        "function pair() {",
        "  if (a) return [a, b] as const;",
        "  return [b, a] as const;",
        "}",
      ),
      PAIR,
    ),
    invalid(
      source(
        "function pair() {",
        "  if (a) return [a, b] as const;",
        "  items.forEach((item) => load(item));",
        "  return null;",
        "}",
      ),
      PAIR,
    ),
    invalid("const both = ((): [A, B] => load())();", "function"),
    invalid("run({ pair: (): [A, B] => load() });", PAIR),
    invalid("function user(): [A, B] { return load(); }", "function `user`"),
    invalid("function used(): [A, B] { return load(); }", "function `used`"),
  ],
});
