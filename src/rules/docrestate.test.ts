import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { docrestate } from "./docrestate.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function flagged(code: string, name: string): RuleTester.InvalidTestCase {
  return { code, errors: [{ messageId: "restates", data: { name } }] };
}

function source(...lines: string[]): string {
  return lines.join("\n");
}

ruleTester.run("docrestate", docrestate, {
  valid: [
    "/** Starts the pool and blocks until shutdown. */ function run() {}",
    "/** Returns the value. */ function compute() {}",
    "/** Closes it, then flushes the buffer. */ function close() {}",
    "/***/ function run() {}",
    "/** */ function run() {}",
    "// Runs.\nfunction run() {}",
    "/** Runs. */\n\nfunction run() {}",
    "/** Runs. */\n\n// Starts the pool.\nfunction run() {}",
    "/* Runs. */ function run() {}",
    "function undocumented() {}",
    '/** Separator is "/". */ const separator = "/";',
    "/** The `tick`. */ const tick = 1;",
    "/** Letter is 'a'. */ const letter = 'a';",
    "/** Plus returns +. */ function plus() {}",
    "/** Empty returns []. */ function empty() {}",
    "/** Returns the string. */ function str() {}",
    "/** @type {Config} */ const config = load();",
    "/** @returns {Client} */ function client() {}",
    "/** The client.\n * @class\n */ class Client {}",
    "/** The {@link link}. */ const link = 1;",
    "/** The card. */ const car = 1;",
    "/** The user. */ const use = 1;",
    "/** The size. */ const size = 1, max = 2;",
    "/** The size. */ const { size } = box;",
    "/** Runs. */ export {};",
    "class Box {\n  /** The size. */\n  [size] = 1;\n}",
    "enum Kind {\n  /** Empty. */\n  'empty' = 1,\n}",
    source(
      "function outer() {",
      "  /** The count. */",
      "  const count = 1;",
      "}",
    ),
    source(
      "const run = () => {",
      "  /** Stops. */",
      "  function stop() {}",
      "};",
    ),
  ],
  invalid: [
    {
      code: source("const a = 1;", "/** Runs. */", "function run() {}"),
      errors: [
        {
          message:
            "doc comment for `run` only restates its name; say what it does or remove it",
          line: 2,
          column: 1,
          endLine: 2,
          endColumn: 13,
        },
      ],
    },
    flagged(
      "/** Creates a new client. */ function newClient() {}",
      "newClient",
    ),
    flagged("/** Gets the user ID. */ function getUserId() {}", "getUserId"),
    flagged("/** Returns the user IDs. */ function userIDs() {}", "userIDs"),
    flagged("/** Client is a client. */ class Client {}", "Client"),
    flagged("/** Timeout. */ const TIMEOUT = 1;", "TIMEOUT"),
    flagged("/** The max size. */ const MAX_SIZE = 1;", "MAX_SIZE"),
    flagged("/** The HTTP server. */ const HTTPServer = 1;", "HTTPServer"),
    flagged("/** The CPU usage. */ let CPUUsage = 1;", "CPUUsage"),
    flagged("/** The URLs. */ const URLs = [];", "URLs"),
    flagged(
      "/** Base 64 encode. */ function base64Encode() {}",
      "base64Encode",
    ),
    flagged("/** The setting. */ const SETTINGS = 1;", "SETTINGS"),
    flagged("/** Loading. */ function load() {}", "load"),
    flagged("/** Closing it. */ function close() {}", "close"),
    flagged("/** Closes. */ function close() {}", "close"),
    flagged("/** Parsed. */ function parse() {}", "parse"),
    flagged("/** Used. */ function use() {}", "use"),
    flagged("/** Loaded. */ function load() {}", "load"),
    flagged("/** The user. */ const user$ = 1;", "user$"),
    flagged("/** The user id. */ const user$id = 1;", "user$id"),
    flagged("/** The s's s's. */ const s = 1;", "s"),
    {
      code: "/** Runs. */ declare function run(): void;",
      filename: "run.d.ts",
      errors: [{ messageId: "restates", data: { name: "run" } }],
    },
    flagged("/** Copied. */ function copy() {}", "copy"),
    flagged("/** The entries. */ const entry = 1;", "entry"),
    flagged("/** Matches. */ function match() {}", "match"),
    flagged("/** Boxes. */ function box() {}", "box"),
    flagged("/** The strings. */ const string = 1;", "string"),
    flagged("/** The ClientConfig. */ class ClientConfig {}", "ClientConfig"),
    flagged("/**\n * Runs.\n */\nfunction run() {}", "run"),
    flagged("/** Runs. */\r\nfunction run() {}", "run"),
    flagged("/** Runs. */ export function run() {}", "run"),
    flagged("/** The job. */ export default class Job {}", "Job"),
    flagged("/** The job. */ @sealed class Job {}", "Job"),
    flagged("/** Runs. */ declare function run(): void;", "run"),
    flagged("/** The kind. */ enum Kind { Empty }", "Kind"),
    flagged("enum Kind {\n  /** Empty. */\n  Empty,\n}", "Empty"),
    flagged("/** The runner. */ interface Runner {}", "Runner"),
    flagged("interface Runner {\n  /** Runs. */\n  run(): void;\n}", "run"),
    flagged(
      "interface Runner {\n  /** The size. */\n  size: number;\n}",
      "size",
    ),
    flagged("/** The alias. */ type Alias = number;", "Alias"),
    flagged("class Job {\n  /** Runs. */\n  run() {}\n}", "run"),
    flagged("class Job {\n  /** The size. */\n  size = 1;\n}", "size"),
    flagged("class Job {\n  /** The size. */\n  #size = 1;\n}", "size"),
    flagged("class Job {\n  /** The size. */\n  accessor size = 1;\n}", "size"),
    flagged(
      "abstract class Job {\n  /** Runs. */\n  abstract run(): void;\n}",
      "run",
    ),
    flagged(
      "abstract class Job {\n  /** The size. */\n  abstract size: number;\n}",
      "size",
    ),
    flagged(
      "abstract class Job {\n  /** The size. */\n  abstract accessor size: number;\n}",
      "size",
    ),
    flagged(
      source("/** Runs. */", "// @ts-ignore", "function run() {}"),
      "run",
    ),
    flagged(
      source(
        "describe('job', () => {",
        "  /** Runs. */",
        "  function run() {}",
        "});",
      ),
      "run",
    ),
  ],
});
