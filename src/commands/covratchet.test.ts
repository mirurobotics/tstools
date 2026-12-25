import { beforeEach, describe, expect, it, vi } from "vitest";

import { runCovratchet } from "../services/covgate/covratchet.js";
import { runCovratchetCommand } from "./covratchet.js";

vi.mock("../services/covgate/covratchet.js", () => ({
  runCovratchet: vi.fn(),
}));

describe("runCovratchetCommand", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
  });

  it("should reject arguments", () => {
    expect(runCovratchetCommand(["--unknown"])).toBe(2);
    expect(runCovratchet).not.toHaveBeenCalled();
  });

  it("should raise the minimums", () => {
    expect(runCovratchetCommand([])).toBe(0);
    expect(runCovratchet).toHaveBeenCalledOnce();
  });
});
