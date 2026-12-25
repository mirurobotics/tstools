import { runCovratchet } from "../services/covgate/covratchet.js";
import { runCoverageCommand } from "./coverage.js";

export function runCovratchetCommand(argv: string[]): number {
  return runCoverageCommand("covratchet", argv, runCovratchet);
}
