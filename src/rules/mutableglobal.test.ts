import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { mutableglobal } from "./mutableglobal.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function error(name: string): { message: string } {
  return {
    message: `\`let\` \`${name}\` is a global variable; use a const or a function instead`,
  };
}

function collectionError(name: string): { message: string } {
  return {
    message: `\`${name}\` is an empty global collection; build it in a function or type it readonly`,
  };
}

function staticError(name: string): { message: string } {
  return {
    message: `static \`${name}\` is a global variable; make it readonly or use a function instead`,
  };
}

ruleTester.run("mutableglobal", mutableglobal, {
  valid: [
    "const LIMIT = 1;",
    "export const NAMES = new Set(['a', 'b']);",
    "const LOOKUP = new Map([['a', 1]]);",
    "const ITEMS = ['a', 'b'];",
    "const SLOTS = new Array(3);",
    "const client = new api.Client();",
    "const client = new Client();",
    "const SLOTS = Array(3);",
    "const items = Set();",
    "class Map {}\nconst lookup = new Map();",
    "import { Set } from 'immutable';\nconst names = new Set();",
    "function Array() {}\nconst items = Array();",
    "class Map {}\nclass Names { static readonly ALL = new Map(); }",
    "const ITEMS: Readonly<string[]> = [];",
    "const ITEMS: Readonly<readonly string[]> = [];",
    "const EMPTY: Readonly<[]> = [];",
    "const ITEMS = [] as const;",
    "const ITEMS = [] as readonly string[];",
    "const ITEMS = <readonly string[]>[];",
    "const LOOKUP: ReadonlyMap<string, number> = new Map();",
    "const ITEMS: readonly string[] = [];",
    "const ITEMS: ReadonlyArray<string> = [];",
    "const frozen = Object.freeze([]);",
    "const [first] = [];",
    "function run() { const seen = new Set(); }",
    "declare const names: Set<string>;",
    "class Counter { count = 0; }",
    "class Limits { static readonly MAX = 3; }",
    "class Names { static readonly ALL = new Set(['a']); }",
    "class Names { static readonly ALL: ReadonlySet<string> = new Set(); }",
    "declare class Ambient { static count: number; }",
    {
      code: "export class Store { static count: number; }",
      filename: "types.d.ts",
    },
    "function run() { let count = 0; }",
    "const run = () => { let count = 0; };",
    "class Counter { run() { let count = 0; } }",
    "if (ready) { let local = 1; }",
    "for (let i = 0; i < 3; i++) {}",
    "declare let injected: number;",
    "declare global { let injected: string; }",
    "declare namespace Ambient { let value: number; }",
    { code: "export let counter: number;", filename: "types.d.ts" },
    { code: "export let counter: number;", filename: "types.d.mts" },
    { code: "export let counter: number;", filename: "types.d.cts" },
    "namespace Store { function count() { let total = 0; } }",
  ],
  invalid: [
    {
      code: "export const cache = new Map<string, number>();",
      errors: [collectionError("cache")],
    },
    { code: "const seen = new Set();", errors: [collectionError("seen")] },
    { code: "const refs = new WeakMap();", errors: [collectionError("refs")] },
    { code: "const refs = new WeakSet();", errors: [collectionError("refs")] },
    { code: "const slots = new Array();", errors: [collectionError("slots")] },
    { code: "const slots = Array();", errors: [collectionError("slots")] },
    {
      code: "class Names { static readonly ALL = Array(); }",
      errors: [collectionError("ALL")],
    },
    {
      code: "function make() { class Map {} }\nconst lookup = new Map();",
      errors: [collectionError("lookup")],
    },
    { code: "const items = [];", errors: [collectionError("items")] },
    {
      code: "const items: string[] = [];",
      errors: [collectionError("items")],
    },
    {
      code: "const lookup: Map<string, number> = new Map();",
      errors: [collectionError("lookup")],
    },
    {
      code: "const lookup: Readonly<Map<string, number>> = new Map();",
      errors: [collectionError("lookup")],
    },
    {
      code: "const queue = [] as string[];",
      errors: [collectionError("queue")],
    },
    { code: "const queue = <string[]>[];", errors: [collectionError("queue")] },
    {
      code: "const queue = [] satisfies readonly string[];",
      errors: [collectionError("queue")],
    },
    {
      code: "const cache = new Map() satisfies Map<string, number>;",
      errors: [collectionError("cache")],
    },
    { code: "const cache = new Map()!;", errors: [collectionError("cache")] },
    {
      code: "const first = [], second = 2;",
      errors: [{ ...collectionError("first"), line: 1, column: 7 }],
    },
    {
      code: "namespace Store { export const items = []; }",
      errors: [collectionError("items")],
    },
    {
      code: "class Counter { static count = 0; }",
      errors: [{ ...staticError("count"), line: 1, column: 24 }],
    },
    {
      code: "class Counter { static #count = 0; }",
      errors: [staticError("#count")],
    },
    {
      code: "class Counter { static accessor count = 0; }",
      errors: [staticError("count")],
    },
    {
      code: "class Store { declare static count: number; }",
      errors: [staticError("count")],
    },
    {
      code: "class Counter { static count: number; }",
      errors: [staticError("count")],
    },
    {
      code: "class Names { static readonly ALL = new Set(); }",
      errors: [collectionError("ALL")],
    },
    {
      code: "function make() { return class { static count = 0; }; }",
      errors: [staticError("count")],
    },
    { code: "let counter = 0;", errors: [error("counter")] },
    { code: "export let shared = 1;", errors: [error("shared")] },
    { code: "let pending;", errors: [error("pending")] },
    {
      code: "let loaded = 0;",
      filename: "load.ts",
      errors: [error("loaded")],
    },
    {
      code: "let first = 1, second = 2;",
      errors: [
        { ...error("first"), line: 1, column: 5 },
        { ...error("second"), line: 1, column: 16 },
      ],
    },
    {
      code: "let { x, y: [z] } = point;",
      errors: [
        { ...error("x"), line: 1, column: 7 },
        { ...error("z"), line: 1, column: 14 },
      ],
    },
    {
      code: "let Mode = 0;\ntype Mode = number;",
      errors: [{ ...error("Mode"), line: 1, column: 5 }],
    },
    {
      code: "type Mode = number;\nlet Mode = 0;",
      errors: [{ ...error("Mode"), line: 2, column: 5 }],
    },
    {
      code: "namespace Store { export let items = 0; }",
      errors: [error("items")],
    },
    {
      code: "let total = 0;",
      languageOptions: { sourceType: "script" },
      errors: [error("total")],
    },
    {
      code: "let total = 0;",
      languageOptions: { sourceType: "commonjs" },
      errors: [error("total")],
    },
  ],
});
