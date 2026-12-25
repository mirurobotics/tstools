import { beforeEach, describe, expect, it, vi } from "vitest";

import { runCovgateCommand } from "./covgate.js";
import { runCovratchetCommand } from "./covratchet.js";
import { runLintCommand } from "./lint.js";
import { run } from "./root.js";

vi.mock("./covgate.js", () => ({ runCovgateCommand: vi.fn(() => 0) }));
vi.mock("./covratchet.js", () => ({ runCovratchetCommand: vi.fn(() => 0) }));
vi.mock("./lint.js", () => ({ runLintCommand: vi.fn(() => 0) }));

describe("run", () => {
  beforeEach(() => {
    vi.mocked(runCovgateCommand).mockClear();
    vi.mocked(runCovratchetCommand).mockClear();
    vi.mocked(runLintCommand).mockClear();
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
  });

  it("should pass the remaining arguments to the covgate command", () => {
    expect(run(["covgate", "extra"])).toBe(0);
    expect(vi.mocked(runCovgateCommand).mock.calls).toEqual([[["extra"]]]);
  });

  it("should pass the remaining arguments to the covratchet command", () => {
    expect(run(["covratchet", "extra"])).toBe(0);
    expect(vi.mocked(runCovratchetCommand).mock.calls).toEqual([[["extra"]]]);
  });

  it("should pass the remaining arguments to the lint command", () => {
    expect(run(["lint", "--no-fix"])).toBe(0);
    expect(vi.mocked(runLintCommand).mock.calls).toEqual([[["--no-fix"]]]);
  });

  it.each([[[]], [["format"]]])("should print usage for %j", (argv) => {
    expect(run(argv)).toBe(2);
    expect(process.stderr.write).toHaveBeenCalledOnce();
    expect(runCovgateCommand).not.toHaveBeenCalled();
    expect(runCovratchetCommand).not.toHaveBeenCalled();
    expect(runLintCommand).not.toHaveBeenCalled();
  });
});
