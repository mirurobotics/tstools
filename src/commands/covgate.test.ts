import { beforeEach, describe, expect, it, vi } from "vitest";

import { runCovgate } from "../services/covgate/covgate.js";
import { runCovgateCommand } from "./covgate.js";

vi.mock("../services/covgate/covgate.js", () => ({
  runCovgate: vi.fn(),
}));

describe("runCovgateCommand", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
  });

  it("should reject arguments", () => {
    expect(runCovgateCommand(["--unknown"])).toBe(2);
    expect(runCovgate).not.toHaveBeenCalled();
  });

  it("should check the folders", () => {
    expect(runCovgateCommand([])).toBe(0);
    expect(runCovgate).toHaveBeenCalledOnce();
  });
});
