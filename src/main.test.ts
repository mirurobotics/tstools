import { afterEach, describe, expect, it, vi } from "vitest";

import { run } from "./commands/root.js";

vi.mock("./commands/root.js", () => ({ run: vi.fn(() => 3) }));

const ARGV = process.argv;

describe("main", () => {
  afterEach(() => {
    process.argv = ARGV;
    process.exitCode = undefined;
  });

  it("should exit with the result of the given command", async () => {
    process.argv = ["node", "tstools", "lint", "--no-fix"];
    await import("./main.js");
    expect(vi.mocked(run).mock.calls).toEqual([[["lint", "--no-fix"]]]);
    expect(process.exitCode).toBe(3);
  });
});
