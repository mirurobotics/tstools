import type { Comment } from "./comments.js";
import { isDoc } from "./doclen.js";

const NAMELESS = /^$/u;
const TYPE_REFERENCE = /^(?:[\w$.]+(?:<[\w$.,\s<>[\]|&]*>)?)?$/u;
const NAMED =
  /^(?:\[[\w$.]+(?:=(?:[^[\]]|\[[^\]]*\])*)?\]|[\w$.]+)(?:\s*,\s*[\w$.]+)*$/u;
const IMPORT = /^.*\bfrom\s+["'][^"']*["']$/u;
const TAG_ARGUMENTS = new Map([
  ["arg", NAMED],
  ["argument", NAMED],
  ["augments", TYPE_REFERENCE],
  ["callback", NAMED],
  ["class", NAMELESS],
  ["constructor", NAMELESS],
  ["enum", NAMELESS],
  ["extends", TYPE_REFERENCE],
  ["implements", TYPE_REFERENCE],
  ["import", IMPORT],
  ["overload", NAMELESS],
  ["override", NAMELESS],
  ["param", NAMED],
  ["private", NAMELESS],
  ["prop", NAMED],
  ["property", NAMED],
  ["protected", NAMELESS],
  ["public", NAMELESS],
  ["readonly", NAMELESS],
  ["return", NAMELESS],
  ["returns", NAMELESS],
  ["satisfies", NAMELESS],
  ["template", NAMED],
  ["this", NAMELESS],
  ["type", NAMELESS],
  ["typedef", NAMED],
]);
const TAG_START = /(?=@\w)/u;
const TAG_LINE = /^[\s*]*(?:@(\w+)(?:\s+(\S(?:.*\S)?))?\s*)?$/u;
const TYPE_EXPRESSION = /\{(?!@)(?:[^{}"'`]|"[^"]*"|'[^']*'|`[^`]*`)*\}/gu;

export function isTypeAnnotation(comment: Comment): boolean {
  const segments = withoutTypes(comment.value)
    .split("\n")
    .flatMap((line) => line.split(TAG_START));
  return isDoc(comment) && segments.every(isTypeLine);
}

function withoutTypes(text: string): string {
  const stripped = text.replace(TYPE_EXPRESSION, "");
  return stripped === text ? text : withoutTypes(stripped);
}

function isTypeLine(line: string): boolean {
  const match = TAG_LINE.exec(line);
  if (match === null) {
    return false;
  }
  const [, tag, argument = ""] = match;
  return tag === undefined || (TAG_ARGUMENTS.get(tag)?.test(argument) ?? false);
}
