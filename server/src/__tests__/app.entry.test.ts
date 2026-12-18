import { describe, it, expect, vi } from "vitest";
import request from "supertest";

const startSyncWorkers = vi.fn();
vi.mock("../workers/syncWorker.js", async (orig) => ({
  ...(await orig<typeof import("../workers/syncWorker.js")>()),
  startSyncWorkers,
}));

describe("app module (serverless entry)", () => {
  it("builds the Express app without starting workers or listening", async () => {
    const listen = vi.spyOn((await import("express")).default.application, "listen");
    const { app } = await import("../app.js");

    expect(typeof app).toBe("function");
    expect(startSyncWorkers).not.toHaveBeenCalled();
    expect(listen).not.toHaveBeenCalled();

    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ db: "connected", redis: "connected" });
  });
});
