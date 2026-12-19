export interface LeetCodeRaw {
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  contestRating: number;
  contestGlobalRanking: number | null;
  contestsAttended: number;
  streak: number;
  submissionCalendar: Record<string, number>;
}

const REQUEST_TIMEOUT_MS = 15_000;
const USER_AGENT = "Cryptid-Platform/1.0 (+https://cryptid.sece.ac.in)";

const LEETCODE_GRAPHQL_QUERY = `
  query getUserProfile($username: String!) {
    matchedUser(username: $username) {
      submitStatsGlobal {
        acSubmissionNum {
          difficulty
          count
        }
      }
      userCalendar {
        streak
        submissionCalendar
      }
    }
    userContestRanking(username: $username) {
      attendedContestsCount
      rating
      globalRanking
      topPercentage
    }
  }
`;

function parseSubmissionCalendar(rawCal: unknown): Record<string, number> {
  if (!rawCal) return {};
  try {
    const parsed = typeof rawCal === "string" ? JSON.parse(rawCal) : rawCal;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, number>;
    }
  } catch {
    // Ignore malformed calendar JSON
  }
  return {};
}

export const fetchLeetCode = async (handle: string): Promise<LeetCodeRaw> => {
  const cleanHandle = handle.trim();
  if (!/^[a-zA-Z0-9_-]{3,30}$/.test(cleanHandle)) {
    throw new Error("Invalid LeetCode username format");
  }

  const res = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": USER_AGENT,
      Referer: "https://leetcode.com/",
    },
    body: JSON.stringify({
      query: LEETCODE_GRAPHQL_QUERY,
      variables: { username: cleanHandle },
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (res.status === 429) {
    throw new Error("LeetCode API rate limit exceeded; please try again shortly");
  }
  if (!res.ok) {
    throw new Error(`LeetCode API returned HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    data?: {
      matchedUser?: {
        submitStatsGlobal?: {
          acSubmissionNum?: Array<{ difficulty?: string; count?: number }>;
        };
        userCalendar?: {
          streak?: number;
          submissionCalendar?: string | Record<string, number>;
        };
      } | null;
      userContestRanking?: {
        attendedContestsCount?: number;
        rating?: number;
        globalRanking?: number;
        topPercentage?: number;
      } | null;
    };
  };

  const matched = json?.data?.matchedUser;
  if (matched == null) {
    throw new Error("LeetCode user not found");
  }

  const acNums = matched.submitStatsGlobal?.acSubmissionNum ?? [];
  const findCount = (diff: string) =>
    Number(acNums.find((item) => item.difficulty === diff)?.count) || 0;

  const contest = json?.data?.userContestRanking ?? null;
  const rawContestRating = Number(contest?.rating);
  const contestRating =
    contest && Number.isFinite(rawContestRating) && rawContestRating > 0
      ? Math.round(rawContestRating)
      : 0;
  const rawGlobalRanking = Number(contest?.globalRanking);
  const contestGlobalRanking =
    contest && Number.isFinite(rawGlobalRanking) && rawGlobalRanking > 0
      ? Math.floor(rawGlobalRanking)
      : null;

  return {
    totalSolved: findCount("All"),
    easySolved: findCount("Easy"),
    mediumSolved: findCount("Medium"),
    hardSolved: findCount("Hard"),
    contestRating,
    contestGlobalRanking,
    contestsAttended: Number(contest?.attendedContestsCount) || 0,
    streak: Number(matched.userCalendar?.streak) || 0,
    submissionCalendar: parseSubmissionCalendar(matched.userCalendar?.submissionCalendar),
  };
};

export const parseLeetCode = (raw: LeetCodeRaw) => {
  const calendar: Record<string, number> = {};

  for (const [timestampStr, count] of Object.entries(raw.submissionCalendar || {})) {
    const ts = parseInt(timestampStr, 10);
    const numCount = Number(count) || 0;
    if (!Number.isNaN(ts) && numCount > 0) {
      const d = new Date(ts * 1000);
      const dateStr = d.toISOString().split("T")[0]!;
      calendar[dateStr] = (calendar[dateStr] || 0) + numCount;
    }
  }

  return {
    totalSolved: Number(raw.totalSolved) || 0,
    easySolved: Number(raw.easySolved) || 0,
    mediumSolved: Number(raw.mediumSolved) || 0,
    hardSolved: Number(raw.hardSolved) || 0,
    contestRating: Number(raw.contestRating) || 0,
    contestGlobalRanking: raw.contestGlobalRanking ?? null,
    contestsAttended: Number(raw.contestsAttended) || 0,
    streak: Number(raw.streak) || 0,
    calendar,
  };
};
