import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runCovgate } from "../services/covgate/covgate.js";
import { runCovgateCommand } from "./covgate.js";

vi.mock("../services/covgate/covgate.js", () => ({ runCovgate: vi.fn() }));

describe("runCovgateCommand", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("should reject arguments", () => {
    expect(runCovgateCommand(["--unknown"])).toBe(2);
    expect(runCovgate).not.toHaveBeenCalled();
  });

  it("should compare with the COVERAGE_BASE commit", () => {
    vi.stubEnv("COVERAGE_BASE", "HEAD^1");
    expect(runCovgateCommand([])).toBe(0);
    expect(vi.mocked(runCovgate).mock.calls).toEqual([["HEAD^1"]]);
  });
});
