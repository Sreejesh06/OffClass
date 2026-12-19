import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import { fetchGithub, parseGithub } from "../lib/platforms/github.js";
import { fetchHtb, parseHtb } from "../lib/platforms/htb.js";
import { fetchCodeforces, parseCodeforces } from "../lib/platforms/codeforces.js";
import { fetchLeetCode, parseLeetCode } from "../lib/platforms/leetcode.js";
import { fetchGfg, parseGfg } from "../lib/platforms/gfg.js";
import { processSyncJob } from "../workers/syncWorker.js";
import { syncAll } from "../jobs/syncAll.js";
import { app } from "../index.js";
import { prisma } from "../lib/db.js";
import { redis } from "../lib/redis.js";
import { generateAccessToken } from "../lib/auth.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function textResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html" },
  });
}

describe("Platform Fetchers & Parsers (5 Verified Free Platforms)", () => {
  const originalGithubToken = process.env.GITHUB_TOKEN;
  const originalHtbToken = process.env.HTB_APP_TOKEN;

  beforeEach(() => {
    delete process.env.GITHUB_TOKEN;
    delete process.env.HTB_APP_TOKEN;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    if (originalGithubToken !== undefined) {
      process.env.GITHUB_TOKEN = originalGithubToken;
    } else {
      delete process.env.GITHUB_TOKEN;
    }
    if (originalHtbToken !== undefined) {
      process.env.HTB_APP_TOKEN = originalHtbToken;
    } else {
      delete process.env.HTB_APP_TOKEN;
    }
  });

  describe("GitHub", () => {
    it("fetches unauthenticated REST profile + contributions HTML fragment and computes canonical stats", async () => {
      const html = `
        <h2>3,940 contributions in the last year</h2>
        <table>
          <tr>
            <td data-date="2026-01-10" id="contribution-day-component-0-1" data-level="2"></td>
            <td id="contribution-day-component-0-2" data-date="2026-01-11" data-level="0"></td>
            <td data-date="2026-01-12" id="contribution-day-component-0-3" data-level="4"></td>
          </tr>
        </table>
        <tool-tip for="contribution-day-component-0-1">12 contributions on January 10th.</tool-tip>
        <tool-tip for="contribution-day-component-0-2">No contributions on January 11th.</tool-tip>
        <tool-tip for="contribution-day-component-0-3">1,008 contributions on January 12th.</tool-tip>
      `;

      const fetchMock = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url === "https://api.github.com/users/torvalds") {
          return jsonResponse({
            login: "torvalds",
            public_repos: 13,
            followers: 100,
            public_gists: 2,
          });
        }
        if (url === "https://github.com/users/torvalds/contributions") {
          return textResponse(html);
        }
        throw new Error(`Unexpected URL: ${url}`);
      });
      vi.stubGlobal("fetch", fetchMock);

      const raw = await fetchGithub("torvalds");
      const parsed = parseGithub(raw);

      expect(parsed).toEqual({
        publicRepos: 13,
        followers: 100,
        publicGists: 2,
        totalContributions: 1020,
        // 13*10 + 100*5 + 2*2 + floor(1020/5) = 130 + 500 + 4 + 204 = 838
        score: 838,
        calendar: {
          "2026-01-10": 12,
          "2026-01-12": 1008,
        },
      });
    });

    it("uses GitHub GraphQL API when GITHUB_TOKEN is configured", async () => {
      process.env.GITHUB_TOKEN = "ghp_test_token_123";

      const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        expect(String(input)).toBe("https://api.github.com/graphql");
        expect(init?.method).toBe("POST");
        const headers = init?.headers as Record<string, string>;
        expect(headers.Authorization).toBe("Bearer ghp_test_token_123");

        return jsonResponse({
          data: {
            user: {
              repositories: { totalCount: 20 },
              followers: { totalCount: 10 },
              gists: { totalCount: 4 },
              contributionsCollection: {
                contributionCalendar: {
                  totalContributions: 250,
                  weeks: [
                    {
                      contributionDays: [
                        { date: "2026-02-01", contributionCount: 0 },
                        { date: "2026-02-02", contributionCount: 7 },
                      ],
                    },
                  ],
                },
              },
            },
          },
        });
      });
      vi.stubGlobal("fetch", fetchMock);

      const raw = await fetchGithub("octocat");
      const parsed = parseGithub(raw);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(parsed).toEqual({
        publicRepos: 20,
        followers: 10,
        publicGists: 4,
        totalContributions: 250,
        // 20*10 + 10*5 + 4*2 + floor(250/5) = 200 + 50 + 8 + 50 = 308
        score: 308,
        calendar: { "2026-02-02": 7 },
      });
    });

    it("falls back to public REST + HTML when GITHUB_TOKEN returns 401", async () => {
      process.env.GITHUB_TOKEN = "ghp_expired_token";

      const fetchMock = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url === "https://api.github.com/graphql") {
          return jsonResponse({ message: "Bad credentials" }, 401);
        }
        if (url === "https://api.github.com/users/Sreejesh06") {
          return jsonResponse({
            login: "Sreejesh06",
            public_repos: 15,
            followers: 8,
            public_gists: 0,
          });
        }
        if (url === "https://github.com/users/Sreejesh06/contributions") {
          return textResponse("");
        }
        throw new Error(`Unexpected URL: ${url}`);
      });
      vi.stubGlobal("fetch", fetchMock);

      const parsed = parseGithub(await fetchGithub("Sreejesh06"));
      expect(parsed.publicRepos).toBe(15);
      expect(parsed.followers).toBe(8);
    });

    it("throws clean error on 404 user not found", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => jsonResponse({ message: "Not Found" }, 404))
      );

      await expect(fetchGithub("nonexistent-gh-user-xyz")).rejects.toThrow(
        "GitHub user not found"
      );
    });
  });

  describe("HackTheBox (HTB)", () => {
    it("fetches labs.hackthebox.com public profile + challenges with ZERO HTB_APP_TOKEN", async () => {
      const fetchMock = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url === "https://labs.hackthebox.com/api/v4/profile/4935") {
          return jsonResponse({
            profile: {
              id: 4935,
              name: "0xdf",
              rank: "Omniscient",
              ranking: 969,
              points: 13,
              user_owns: 541,
              system_owns: 537,
              respects: 4921,
            },
          });
        }
        if (url === "https://labs.hackthebox.com/api/v4/profile/progress/challenges/4935") {
          return jsonResponse({
            profile: {
              challenge_owns: { solved: 73, total: 869, percentage: 8 },
            },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      });
      vi.stubGlobal("fetch", fetchMock);

      const raw = await fetchHtb("4935");
      const parsed = parseHtb(raw);

      expect(parsed).toEqual({
        userOwns: 541,
        systemOwns: 537,
        challengeSolves: 73,
        rank: "Omniscient",
        ranking: 969,
        points: 13,
        respects: 4921,
      });
      expect("calendar" in parsed).toBe(false);
    });

    it("returns descriptive error when HTB profile is 404 (private or missing)", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => jsonResponse({ message: "User not found" }, 404))
      );

      await expect(fetchHtb("100")).rejects.toThrow(
        "HackTheBox profile not found or is set to Private. Enable 'Public Profile' in HTB settings and enter your numeric User ID."
      );
    });

    it("handles HTTP 400 invalid numeric ID cleanly", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          jsonResponse({ message: { user_id: ["The selected user id is invalid."] } }, 400)
        )
      );

      await expect(fetchHtb("999999999")).rejects.toThrow(
        /Invalid HackTheBox numeric User ID/
      );
    });

    it("rejects non-numeric HTB handles before making network calls", async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      await expect(fetchHtb("0xdf")).rejects.toThrow(/numeric User ID/);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("Codeforces", () => {
    it("dedupes OK submissions (including gym problems) and extracts maxRank + calendar", async () => {
      const ts1 = Math.floor(Date.parse("2026-03-01T10:00:00Z") / 1000);
      const ts2 = Math.floor(Date.parse("2026-03-01T14:00:00Z") / 1000);
      const ts3 = Math.floor(Date.parse("2026-03-02T09:00:00Z") / 1000);

      const fetchMock = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url === "https://codeforces.com/api/user.info?handles=tourist") {
          return jsonResponse({
            status: "OK",
            result: [
              {
                handle: "tourist",
                rating: 3408,
                maxRating: 4009,
                rank: "legendary grandmaster",
                maxRank: "tourist",
              },
            ],
          });
        }
        if (url === "https://codeforces.com/api/user.status?handle=tourist&from=1&count=10000") {
          return jsonResponse({
            status: "OK",
            result: [
              {
                verdict: "OK",
                creationTimeSeconds: ts1,
                problem: { contestId: 1900, index: "A", name: "Cover in Water" },
              },
              {
                // Duplicate OK for same problem — must dedupe
                verdict: "OK",
                creationTimeSeconds: ts2,
                problem: { contestId: 1900, index: "A", name: "Cover in Water" },
              },
              {
                // Gym problem without contestId
                verdict: "OK",
                creationTimeSeconds: ts3,
                problem: { index: "B", name: "Gym Mystery" },
              },
              {
                verdict: "WRONG_ANSWER",
                creationTimeSeconds: ts3,
                problem: { contestId: 1900, index: "C", name: "Unsolved" },
              },
            ],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      });
      vi.stubGlobal("fetch", fetchMock);

      const raw = await fetchCodeforces("tourist");
      const parsed = parseCodeforces(raw);

      expect(parsed).toEqual({
        rating: 3408,
        maxRating: 4009,
        rank: "legendary grandmaster",
        maxRank: "tourist",
        solvedCount: 2,
        calendar: {
          "2026-03-01": 2,
          "2026-03-02": 2,
        },
      });
    });

    it("retries once when Codeforces returns Call limit exceeded on user.status", async () => {
      let statusCalls = 0;
      const fetchMock = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes("user.info")) {
          return jsonResponse({
            status: "OK",
            result: [{ handle: "Benq", rating: 3676, maxRating: 3800, rank: "legendary grandmaster", maxRank: "legendary grandmaster" }],
          });
        }
        statusCalls += 1;
        if (statusCalls === 1) {
          return jsonResponse({ status: "FAILED", comment: "Call limit exceeded" }, 400);
        }
        return jsonResponse({
          status: "OK",
          result: [{ verdict: "OK", creationTimeSeconds: 1700000000, problem: { contestId: 1900, index: "A", name: "Test" } }],
        });
      });
      vi.stubGlobal("fetch", fetchMock);

      const parsed = parseCodeforces(await fetchCodeforces("benq"));
      expect(statusCalls).toBe(2);
      expect(parsed.solvedCount).toBe(1);
      expect(parsed.rating).toBe(3676);
    });

    it("handles unrated Codeforces users cleanly", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: string | URL | Request) => {
          const url = String(input);
          if (url.includes("user.info")) {
            return jsonResponse({
              status: "OK",
              result: [{ handle: "fresh_coder" }],
            });
          }
          return jsonResponse({ status: "OK", result: [] });
        })
      );

      const raw = await fetchCodeforces("fresh_coder");
      const parsed = parseCodeforces(raw);

      expect(parsed).toEqual({
        rating: 0,
        maxRating: 0,
        rank: "unrated",
        maxRank: "unrated",
        solvedCount: 0,
        calendar: {},
      });
    });
  });

  describe("LeetCode", () => {
    it("queries leetcode.com/graphql directly and parses problems, contest ranking, and calendar", async () => {
      const ts = Math.floor(Date.parse("2026-04-05T00:00:00Z") / 1000);

      const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        expect(String(input)).toBe("https://leetcode.com/graphql");
        expect(init?.method).toBe("POST");
        const headers = init?.headers as Record<string, string>;
        expect(headers.Referer).toBe("https://leetcode.com/");

        return jsonResponse({
          data: {
            matchedUser: {
              submitStatsGlobal: {
                acSubmissionNum: [
                  { difficulty: "All", count: 719 },
                  { difficulty: "Easy", count: 129 },
                  { difficulty: "Medium", count: 432 },
                  { difficulty: "Hard", count: 158 },
                ],
              },
              userCalendar: {
                streak: 14,
                submissionCalendar: JSON.stringify({ [String(ts)]: 5 }),
              },
            },
            userContestRanking: {
              attendedContestsCount: 51,
              rating: 3686.191,
              globalRanking: 2,
              topPercentage: 0.01,
            },
          },
        });
      });
      vi.stubGlobal("fetch", fetchMock);

      const raw = await fetchLeetCode("lee215");
      const parsed = parseLeetCode(raw);

      expect(parsed).toEqual({
        totalSolved: 719,
        easySolved: 129,
        mediumSolved: 432,
        hardSolved: 158,
        contestRating: 3686,
        contestGlobalRanking: 2,
        contestsAttended: 51,
        streak: 14,
        calendar: { "2026-04-05": 5 },
      });
    });

    it("handles null userContestRanking cleanly when user attended 0 contests", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          jsonResponse({
            data: {
              matchedUser: {
                submitStatsGlobal: {
                  acSubmissionNum: [
                    { difficulty: "All", count: 15 },
                    { difficulty: "Easy", count: 10 },
                    { difficulty: "Medium", count: 5 },
                    { difficulty: "Hard", count: 0 },
                  ],
                },
                userCalendar: { streak: 2, submissionCalendar: "{}" },
              },
              userContestRanking: null,
            },
          })
        )
      );

      const parsed = parseLeetCode(await fetchLeetCode("beginner_lc"));
      expect(parsed.contestsAttended).toBe(0);
      expect(parsed.contestRating).toBe(0);
      expect(parsed.contestGlobalRanking).toBeNull();
      expect(parsed.totalSolved).toBe(15);
    });

    it("succeeds even when LeetCode userCalendar is permission-gated (reads submissionCalendar directly)", async () => {
      const todayUtcSec = Math.floor(Date.now() / 86_400_000) * 86_400;
      const yesterdayUtcSec = todayUtcSec - 86_400;

      const fetchMock = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? "{}")) as { query?: string };
        if (body.query?.includes("getUserCalendarStreak")) {
          return jsonResponse({
            errors: [{ message: "no permission to check the calendar.", path: ["matchedUser", "userCalendar"] }],
            data: { matchedUser: null },
          });
        }
        return jsonResponse({
          data: {
            matchedUser: {
              username: "Sreejesh06",
              submitStatsGlobal: {
                acSubmissionNum: [
                  { difficulty: "All", count: 484 },
                  { difficulty: "Easy", count: 202 },
                  { difficulty: "Medium", count: 248 },
                  { difficulty: "Hard", count: 34 },
                ],
              },
              submissionCalendar: JSON.stringify({
                [String(yesterdayUtcSec)]: 2,
                [String(todayUtcSec)]: 3,
              }),
            },
            userContestRanking: {
              attendedContestsCount: 47,
              rating: 1686.733,
              globalRanking: 135336,
              topPercentage: 15.34,
            },
          },
        });
      });
      vi.stubGlobal("fetch", fetchMock);

      const parsed = parseLeetCode(await fetchLeetCode("sreejesh06"));
      expect(parsed.totalSolved).toBe(484);
      expect(parsed.easySolved).toBe(202);
      expect(parsed.mediumSolved).toBe(248);
      expect(parsed.hardSolved).toBe(34);
      expect(parsed.contestRating).toBe(1687);
      expect(parsed.contestsAttended).toBe(47);
      expect(parsed.streak).toBe(2);
      expect(Object.keys(parsed.calendar)).toHaveLength(2);
    });

    it("throws 'LeetCode user not found' when HTTP 200 returns matchedUser: null", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          jsonResponse({
            errors: [{ message: "That user does not exist." }],
            data: { matchedUser: null, userContestRanking: null },
          })
        )
      );

      await expect(fetchLeetCode("no_such_lc_user")).rejects.toThrow(
        "LeetCode user not found"
      );
    });
  });

  describe("GeeksforGeeks (GFG)", () => {
    it("fetches authapi + practiceapi directly and extracts difficulty breakdown", async () => {
      const fetchMock = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url === "https://authapi.geeksforgeeks.org/api-get/user-profile-info/?handle=aditya") {
          return jsonResponse({
            data: {
              score: 124,
              total_problems_solved: 53,
              institute_rank: 749,
              pod_solved_current_streak: 3,
              pod_solved_longest_streak: 12,
            },
          });
        }
        if (url === "https://practiceapi.geeksforgeeks.org/api/v1/user/problems/submissions/") {
          return jsonResponse({
            status: "success",
            count: 53,
            result: {
              Basic: { "1": {}, "2": {} },
              Easy: { "3": {}, "4": {}, "5": {} },
              Medium: { "6": {} },
              Hard: {},
            },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      });
      vi.stubGlobal("fetch", fetchMock);

      const raw = await fetchGfg("aditya");
      const parsed = parseGfg(raw);

      expect(parsed).toEqual({
        codingScore: 124,
        totalProblemsSolved: 53,
        instituteRank: 749,
        currentStreak: 3,
        maxStreak: 12,
        basicSolved: 2,
        easySolved: 3,
        mediumSolved: 1,
        hardSolved: 0,
      });
      expect("calendar" in parsed).toBe(false);
    });

    it("normalizes empty string institute_rank to null and degrades gracefully if practiceapi fails", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: string | URL | Request) => {
          const url = String(input);
          if (url.includes("authapi.geeksforgeeks.org")) {
            return jsonResponse({
              data: {
                score: 40,
                total_problems_solved: 10,
                institute_rank: "",
                pod_solved_current_streak: 0,
                pod_solved_longest_streak: 1,
              },
            });
          }
          throw new Error("practiceapi timeout");
        })
      );

      const parsed = parseGfg(await fetchGfg("new_gfg_user"));
      expect(parsed).toEqual({
        codingScore: 40,
        totalProblemsSolved: 10,
        instituteRank: null,
        currentStreak: 0,
        maxStreak: 1,
        basicSolved: 0,
        easySolved: 0,
        mediumSolved: 0,
        hardSolved: 0,
      });
    });

    it("throws 'GeeksforGeeks user not found' on HTTP 400", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => jsonResponse({ message: "User not found!" }, 400))
      );

      await expect(fetchGfg("missing_gfg_user")).rejects.toThrow(
        "GeeksforGeeks user not found"
      );
    });
  });
});

describe("Platform Integration Pipeline Fixes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("rejects THM linking/syncing, allows unlinking legacy THM, and removes orphan ProfileSync on unlink", async () => {
    const user = await prisma.user.create({
      data: {
        email: "pipeline@sece.ac.in",
        name: "Pipeline Tester",
        passwordHash: "hash",
        house: "RED",
        role: "STUDENT",
      },
    });
    const token = generateAccessToken(user.id, "STUDENT");

    // 1. Linking THM is rejected
    const thmLink = await request(app)
      .post("/api/integrations/link")
      .set("Cookie", `access_token=${token}`)
      .send({ provider: "THM", externalHandle: "darkstar7471" });
    expect(thmLink.status).toBe(400);

    // 2. Syncing THM is rejected
    const thmSync = await request(app)
      .post("/api/integrations/sync/thm")
      .set("Cookie", `access_token=${token}`);
    expect(thmSync.status).toBe(400);

    // 3. Legacy THM row can still be unlinked along with its ProfileSync
    await prisma.profileLink.create({
      data: { userId: user.id, provider: "THM", externalHandle: "legacy_thm" },
    });
    await prisma.profileSync.create({
      data: {
        userId: user.id,
        provider: "THM",
        status: "SYNCED",
        rawSnapshot: {},
        parsedStats: { points: 100 },
      },
    });

    const delThm = await request(app)
      .delete("/api/integrations/link/thm")
      .set("Cookie", `access_token=${token}`);
    expect(delThm.status).toBe(200);
    expect(
      await prisma.profileLink.findUnique({
        where: { userId_provider: { userId: user.id, provider: "THM" } },
      })
    ).toBeNull();
    expect(
      await prisma.profileSync.findUnique({
        where: { userId_provider: { userId: user.id, provider: "THM" } },
      })
    ).toBeNull();

    // 4. Unlinking GITHUB removes its ProfileSync in the same transaction
    await prisma.profileLink.create({
      data: { userId: user.id, provider: "GITHUB", externalHandle: "octosec" },
    });
    await prisma.profileSync.create({
      data: {
        userId: user.id,
        provider: "GITHUB",
        status: "SYNCED",
        rawSnapshot: {},
        parsedStats: { score: 50, calendar: { "2026-05-01": 4 } },
      },
    });

    const delGh = await request(app)
      .delete("/api/integrations/link/github")
      .set("Cookie", `access_token=${token}`);
    expect(delGh.status).toBe(200);
    expect(
      await prisma.profileSync.findUnique({
        where: { userId_provider: { userId: user.id, provider: "GITHUB" } },
      })
    ).toBeNull();
  });

  it("excludes unlinked, legacy THM, and calendar-less providers from public profile heatmap & activePlatforms", async () => {
    const user = await prisma.user.create({
      data: {
        email: "heatmap_filter@sece.ac.in",
        name: "Heatmap Filter",
        passwordHash: "hash",
        house: "BLUE",
        role: "STUDENT",
      },
    });

    // Linked GITHUB (with calendar), linked HTB (no calendar), legacy THM, and unlinked LEETCODE sync
    await prisma.profileLink.createMany({
      data: [
        { userId: user.id, provider: "GITHUB", externalHandle: "ghuser", verified: true },
        { userId: user.id, provider: "HTB", externalHandle: "4935", verified: true },
        { userId: user.id, provider: "THM", externalHandle: "legacy", verified: true },
      ],
    });
    await prisma.profileSync.createMany({
      data: [
        {
          userId: user.id,
          provider: "GITHUB",
          status: "SYNCED",
          rawSnapshot: {},
          parsedStats: { publicRepos: 5, calendar: { "2026-06-01": 3 } },
        },
        {
          userId: user.id,
          provider: "HTB",
          status: "SYNCED",
          rawSnapshot: {},
          parsedStats: { userOwns: 10, systemOwns: 8, challengeSolves: 4 },
        },
        {
          userId: user.id,
          provider: "THM",
          status: "SYNCED",
          rawSnapshot: {},
          parsedStats: { points: 50, calendar: { "2026-06-02": 9 } },
        },
        {
          userId: user.id,
          provider: "LEETCODE",
          status: "SYNCED",
          rawSnapshot: {},
          parsedStats: { totalSolved: 20, calendar: { "2026-06-03": 2 } },
        },
      ],
    });

    const res = await request(app).get(`/api/users/${user.id}/profile`);
    expect(res.status).toBe(200);
    expect(res.body.activePlatforms).toEqual(["GITHUB"]);
    expect(res.body.heatmap).toEqual([
      {
        date: "2026-06-01",
        points: 3,
        summary: "3 GitHub Contributions",
        details: { GITHUB: 3 },
      },
    ]);
    expect(res.body.profileLinks.map((l: { provider: string }) => l.provider).sort()).toEqual([
      "GITHUB",
      "HTB",
    ]);
  });

  it("keeps ProfileSync SYNCED when Redis write-through fails and scores HTB monotonically", async () => {
    const user = await prisma.user.create({
      data: {
        email: "htb_redis@sece.ac.in",
        name: "HTB Operative",
        passwordHash: "hash",
        house: "GREEN",
        role: "STUDENT",
      },
    });
    await prisma.profileLink.create({
      data: { userId: user.id, provider: "HTB", externalHandle: "4935" },
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith("/profile/4935")) {
          return jsonResponse({
            profile: {
              id: 4935,
              name: "0xdf",
              rank: "Omniscient",
              ranking: 969,
              points: 13,
              user_owns: 10,
              system_owns: 5,
              respects: 100,
            },
          });
        }
        return jsonResponse({
          profile: { challenge_owns: { solved: 7 } },
        });
      })
    );

    const pipelineSpy = vi.spyOn(redis, "pipeline").mockImplementation(() => {
      throw new Error("Redis temporarily unavailable");
    });

    await processSyncJob({
      data: { userId: user.id, provider: "HTB", handle: "4935" },
    });

    pipelineSpy.mockRestore();

    const sync = await prisma.profileSync.findUnique({
      where: { userId_provider: { userId: user.id, provider: "HTB" } },
    });
    expect(sync?.status).toBe("SYNCED");
    expect(sync?.lastError).toBeNull();

    // Monotonic HTB score = 10*2 + 5*3 + 7 = 42
    const updatedUser = await prisma.user.findUnique({ where: { id: user.id } });
    expect(updatedUser?.points).toBe(42);
  });

  it("syncAll skips legacy THM links", async () => {
    const user = await prisma.user.create({
      data: {
        email: "legacy_thm@sece.ac.in",
        name: "Legacy THM",
        passwordHash: "hash",
        house: "PURPLE",
        role: "STUDENT",
      },
    });
    await prisma.profileLink.create({
      data: { userId: user.id, provider: "THM", externalHandle: "darkstar7471" },
    });

    const result = await syncAll({ delayMs: 0 });
    expect(result).toEqual({ ok: 0, failed: 0 });
  });

  it("sets ProfileSync status to PENDING immediately when enqueuing to BullMQ", async () => {
    const prevDisable = process.env.DISABLE_INLINE_WORKER;
    const prevExternal = process.env.USE_EXTERNAL_WORKER;
    process.env.DISABLE_INLINE_WORKER = "true";
    process.env.USE_EXTERNAL_WORKER = "true";

    try {
      const user = await prisma.user.create({
        data: {
          email: "pending_sync@sece.ac.in",
          name: "Pending Sync",
          passwordHash: "hash",
          house: "RED",
          role: "STUDENT",
        },
      });
      await prisma.profileLink.create({
        data: { userId: user.id, provider: "GITHUB", externalHandle: "octocat" },
      });
      const token = generateAccessToken(user.id, "STUDENT");

      const res = await request(app)
        .post("/api/integrations/sync/github")
        .set("Cookie", `access_token=${token}`);
      expect(res.status).toBe(200);

      const sync = await prisma.profileSync.findUnique({
        where: { userId_provider: { userId: user.id, provider: "GITHUB" } },
      });
      expect(sync?.status).toBe("PENDING");
      expect(sync?.lastError).toBeNull();
    } finally {
      if (prevDisable !== undefined) process.env.DISABLE_INLINE_WORKER = prevDisable;
      else delete process.env.DISABLE_INLINE_WORKER;
      if (prevExternal !== undefined) process.env.USE_EXTERNAL_WORKER = prevExternal;
      else delete process.env.USE_EXTERNAL_WORKER;
    }
  });
});
