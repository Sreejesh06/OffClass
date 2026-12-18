import { describe, it, expect } from "vitest";
import { spawn } from "node:child_process";
import path from "node:path";

const serverDir = path.resolve(import.meta.dirname, "../..");

/** Runs a job script the way the nightly workflow does and reports how it ended. */
function runJob(file: string, timeoutMs = 25_000): Promise<{ code: number | null; timedOut: boolean; output: string }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ["--import", "tsx", file], {
      cwd: serverDir,
      env: { ...process.env, NODE_ENV: "production", JWT_SECRET: "job-test-secret" },
    });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      resolve({ code: null, timedOut: true, output });
    }, timeoutMs);
    child.on("exit", (code) => {
      clearTimeout(timer);
      resolve({ code, timedOut: false, output });
    });
  });
}

describe("scheduled job scripts exit on their own", () => {
  it("job:sync finishes and exits (no open Redis connection keeps it alive)", async () => {
    const r = await runJob("src/jobs/syncAll.ts");
    expect(r.timedOut, r.output).toBe(false);
    expect(r.code, r.output).toBe(0);
    expect(r.output).toContain("[syncAll]");
  }, 40_000);

  it("job:anchor finishes and exits", async () => {
    const r = await runJob("src/jobs/anchorPending.ts");
    expect(r.timedOut, r.output).toBe(false);
    expect(r.code, r.output).toBe(0);
  }, 40_000);
});
