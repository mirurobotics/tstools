import { runCovgate } from "../services/covgate/covgate.js";
import { runCoverageCommand } from "./coverage.js";

export function runCovgateCommand(argv: string[]): number {
<<<<<<< HEAD
  return runCoverageCommand("covgate", argv, () => {
    runCovgate(process.env.COVERAGE_BASE);
  });
=======
  if (argv.length > 0) {
    process.stderr.write(`covgate takes no arguments; got ${argv[0]}\n`);
    return 2;
  }
  try {
    runCovgate(process.env.COVERAGE_BASE);
    return 0;
  } catch (err) {
    if (!(err instanceof CovgateError)) {
      throw err;
    }
    process.stderr.write(`${err.message}\n`);
    return 1;
  }
>>>>>>> origin/main
}
