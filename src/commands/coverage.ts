import { CovgateError } from "../services/covgate/errors.js";

export function runCoverageCommand(
  name: string,
  argv: string[],
  execute: () => void,
): number {
  if (argv.length > 0) {
    process.stderr.write(`${name} takes no arguments; got ${argv[0]}\n`);
    return 2;
  }
  try {
    execute();
    return 0;
  } catch (err) {
    if (!(err instanceof CovgateError)) {
      throw err;
    }
    process.stderr.write(`${err.message}\n`);
    return 1;
  }
}
