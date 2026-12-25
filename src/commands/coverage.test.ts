import { beforeEach, describe, expect, it, vi } from "vitest";

import { CovgateError } from "../services/covgate/errors.js";
import { runCoverageCommand } from "./coverage.js";

describe("runCoverageCommand", () => {
  beforeEach(() => {
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
  });

  it("should return 0 when the command succeeds", () => {
    const execute = vi.fn();
    expect(runCoverageCommand("covgate", [], execute)).toBe(0);
    expect(execute).toHaveBeenCalledOnce();
  });

  it.each(["--unknown", "src"])("should reject argument %s", (arg) => {
    const execute = vi.fn();
    expect(runCoverageCommand("covgate", [arg], execute)).toBe(2);
    expect(execute).not.toHaveBeenCalled();
  });

  it("should return 1 when the command fails", () => {
    const execute = vi.fn(() => {
      throw new CovgateError("covgate failed: src");
    });
    expect(runCoverageCommand("covgate", [], execute)).toBe(1);
    expect(process.stderr.write).toHaveBeenCalledOnce();
  });

  it("should rethrow unexpected errors", () => {
    const execute = vi.fn(() => {
      throw new RangeError("boom");
    });
    expect(() => runCoverageCommand("covgate", [], execute)).toThrow(
      RangeError,
    );
  });
});
