import { parse, relative, sep } from "node:path";

import type { Rule } from "eslint";

const GENERIC_NAMES = new Set([
  "util",
  "utils",
  "helper",
  "helpers",
  "common",
  "misc",
]);

export const genericname: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow generic file and folder names" },
    schema: [],
    messages: {
      generic:
        "file or folder name `{{name}}` is generic; name it for what it holds",
    },
  },
  create(context) {
    return {
      Program: (node): void => {
        const path = relative(context.cwd, context.filename);
        for (const name of fileAndFolderNames(path).filter(isGeneric)) {
          context.report({ node, messageId: "generic", data: { name } });
        }
      },
    };
  },
};

function fileAndFolderNames(path: string): string[] {
  const { dir, base } = parse(path);
  return [...dir.split(sep), base.replace(/\..*/, "")];
}

function isGeneric(name: string): boolean {
  return GENERIC_NAMES.has(name.toLowerCase());
}
