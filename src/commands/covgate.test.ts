<<<<<<< HEAD
import { afterEach, describe, expect, it, vi } from "vitest";
=======
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
>>>>>>> origin/main

import { runCovgate } from "../services/covgate/covgate.js";
import { runCovgateCommand } from "./covgate.js";

vi.mock("../services/covgate/covgate.js", () => ({ runCovgate: vi.fn() }));

describe("runCovgateCommand", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
<<<<<<< HEAD
=======
  });

  beforeEach(() => {
    vi.mocked(runCovgate).mockReset();
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
>>>>>>> origin/main
  });

  it("should compare with the COVERAGE_BASE commit", () => {
    vi.stubEnv("COVERAGE_BASE", "HEAD^1");
    expect(runCovgateCommand([])).toBe(0);
<<<<<<< HEAD
    expect(vi.mocked(runCovgate).mock.calls).toEqual([["HEAD^1"]]);
=======
    expect(runCovgate).toHaveBeenCalledOnce();
  });

  it("should compare with the COVERAGE_BASE commit", () => {
    vi.stubEnv("COVERAGE_BASE", "HEAD^1");
    expect(runCovgateCommand([])).toBe(0);
    expect(vi.mocked(runCovgate).mock.calls).toEqual([["HEAD^1"]]);
  });

  it.each(["--unknown", "src"])("should reject argument %s", (arg) => {
    expect(runCovgateCommand([arg])).toBe(2);
    expect(runCovgate).not.toHaveBeenCalled();
  });

  it("should return 1 when the coverage check fails", () => {
    vi.mocked(runCovgate).mockImplementation(() => {
      throw new CovgateError("covgate failed: src");
    });
    expect(runCovgateCommand([])).toBe(1);
    expect(process.stderr.write).toHaveBeenCalledOnce();
  });

  it("should rethrow unexpected errors", () => {
    vi.mocked(runCovgate).mockImplementation(() => {
      throw new RangeError("boom");
    });
    expect(() => runCovgateCommand([])).toThrow(RangeError);
>>>>>>> origin/main
  });
});
