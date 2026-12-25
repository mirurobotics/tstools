import { isPercent } from "./config.js";

export const COVGATE_FILE = ".covgate";

export type Requirement =
  | { readonly kind: "invalid"; readonly problem: string }
  | { readonly kind: "default" | "raised"; readonly percent: number };

export function requirementOf(
  minCoverage: number,
  covgateText: string | undefined,
): Requirement {
  if (covgateText === undefined) {
    return { kind: "default", percent: minCoverage };
  }
  const percent = parsePercent(covgateText);
  return isPercent(percent, minCoverage)
    ? { kind: "raised", percent }
    : {
        kind: "invalid",
        problem: `set .covgate to a number from ${minCoverage} to 100`,
      };
}

function parsePercent(text: string): number {
  const [line = ""] = text.split("\n", 1);
  return line.trim() === "" ? NaN : Number(line);
}
