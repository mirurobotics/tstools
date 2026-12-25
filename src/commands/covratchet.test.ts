import { describe, expect, it, vi } from "vitest";

import { runCovratchet } from "../services/covgate/covratchet.js";
import { runCovratchetCommand } from "./covratchet.js";

vi.mock("../services/covgate/covratchet.js", () => ({
  runCovratchet: vi.fn(),
}));

describe("runCovratchetCommand", () => {
  it("should raise the minimums", () => {
    expect(runCovratchetCommand([])).toBe(0);
    expect(runCovratchet).toHaveBeenCalledOnce();
  });
});
