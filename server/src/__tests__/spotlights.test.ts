import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import {
  DEFAULT_DEPARTMENT_SPOTLIGHTS,
  ensureDefaultSpotlightsSeeded,
} from "../lib/defaultSpotlights.js";

describe("Hall of Fame department spotlights", () => {
  beforeEach(async () => {
    await prisma.user.create({
      data: {
        email: "hod@sece.ac.in",
        name: "Dr. Sampath Kumar S",
        passwordHash: "hash",
        house: "BLUE",
        role: "TEACHER",
      },
    });
    await prisma.user.create({
      data: {
        email: "sreejesh@sece.ac.in",
        name: "Sreejesh S",
        passwordHash: "hash",
        house: "GREEN",
        role: "STUDENT",
      },
    });
  });

  it("seeds all 13 curated department spotlights once safely under concurrency and tags matching students", async () => {
    await Promise.all([
      ensureDefaultSpotlightsSeeded({ force: true }),
      ensureDefaultSpotlightsSeeded({ force: true }),
      ensureDefaultSpotlightsSeeded({ force: true }),
    ]);

    const res = await request(app).get("/api/spotlights");
    expect(res.status).toBe(200);
    expect(res.body.spotlights).toHaveLength(DEFAULT_DEPARTMENT_SPOTLIGHTS.length);

    const nitPost = res.body.spotlights.find((s: any) =>
      s.title.includes("NIT Calicut")
    );
    expect(nitPost).toMatchObject({
      department: "CSE (Cybersecurity)",
      image: "/spotlights/nit-calicut-internship.jpg",
      cashPrize: "NIT Calicut",
    });
    expect(nitPost.links?.[0]?.url).toContain("linkedin.com/posts/");

    const sreejeshPost = res.body.spotlights.find((s: any) =>
      s.title.includes("Sreejesh S")
    );
    expect(sreejeshPost.taggedStudents.map((u: any) => u.name)).toContain(
      "Sreejesh S"
    );

    // Deleting one spotlight must NOT cause ensureDefaultSpotlightsSeeded to re-insert it
    await prisma.spotlight.delete({ where: { id: nitPost.id } });
    await ensureDefaultSpotlightsSeeded({ force: true });
    expect(await prisma.spotlight.count()).toBe(
      DEFAULT_DEPARTMENT_SPOTLIGHTS.length - 1
    );
  });
});
