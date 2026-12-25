import { type CovgateConfig, isPercent } from "./config.js";

export const COVGATE_FILE = ".covgate";

export type Requirement =
  | { readonly kind: "exempt"; readonly reason: string }
  | { readonly kind: "invalid"; readonly problem: string }
  | {
      readonly kind: "default" | "raised" | "belowMin";
      readonly percent: number;
    };

export function requirementOf(
  folder: string,
  config: CovgateConfig,
  covgateText: string | undefined,
): Requirement {
  const reason = config.exempt.get(folder);
  if (reason !== undefined) {
    return covgateText === undefined
      ? { kind: "exempt", reason }
      : invalid("exempt; remove its .covgate");
  }
  if (config.belowMin.has(folder)) {
    return belowMinRequirement(covgateText, config.minCoverage);
  }
  return covgateText === undefined
    ? { kind: "default", percent: config.minCoverage }
    : raisedRequirement(covgateText, config.minCoverage);
}

function belowMinRequirement(
  text: string | undefined,
  minCoverage: number,
): Requirement {
  if (text === undefined) {
    return invalid(
      "in coverage_below_min; git add a .covgate with its coverage",
    );
  }
  const percent = parsePercent(text);
  if (!isPercent(percent)) {
    return invalid("set .covgate to a number from 0 to 100");
  }
  return percent < minCoverage
    ? { kind: "belowMin", percent }
    : invalid(
        `.covgate meets the ${minCoverage}% minimum; remove the folder from coverage_below_min`,
      );
}

function raisedRequirement(text: string, minCoverage: number): Requirement {
  const percent = parsePercent(text);
  return isPercent(percent, minCoverage)
    ? { kind: "raised", percent }
    : invalid(`set .covgate to a number from ${minCoverage} to 100`);
}

export function parsePercent(text: string): number {
  const [line = ""] = text.split("\n", 1);
  return line.trim() === "" ? NaN : Number(line);
}

function invalid(problem: string): Requirement {
  return { kind: "invalid", problem };
}
