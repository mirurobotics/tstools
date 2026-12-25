import { type CovgateConfig, isPercent } from "./config.js";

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
    return { kind: "exempt", reason };
  }
  const recorded = config.belowMin.get(folder);
  if (covgateText !== undefined && recorded !== undefined) {
    return invalid("has a .covgate and a coverage_below_min entry; remove one");
  }
  if (recorded !== undefined) {
    return { kind: "belowMin", percent: recorded };
  }
  return covgateText === undefined
    ? { kind: "default", percent: config.minCoverage }
    : raisedRequirement(covgateText, config.minCoverage);
}

function raisedRequirement(text: string, minCoverage: number): Requirement {
  const percent = Number(text.split("\n", 1)[0]);
  return isPercent(percent, minCoverage)
    ? { kind: "raised", percent }
    : invalid(`set .covgate to a number from ${minCoverage} to 100`);
}

function invalid(problem: string): Requirement {
  return { kind: "invalid", problem };
}
