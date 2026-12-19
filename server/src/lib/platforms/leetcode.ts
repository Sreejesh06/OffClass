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

const LEETCODE_PROFILE_QUERY = `
  query getUserProfile($username: String!) {
    matchedUser(username: $username) {
      username
      submitStatsGlobal {
        acSubmissionNum {
          difficulty
          count
        }
      }
      submissionCalendar
    }
    userContestRanking(username: $username) {
      attendedContestsCount
      rating
      globalRanking
      topPercentage
    }
  }
`;

const LEETCODE_STREAK_QUERY = `
  query getUserCalendarStreak($username: String!) {
    matchedUser(username: $username) {
      userCalendar {
        streak
      }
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

function computeStreakFromCalendar(calendar: Record<string, number>): number {
  const activeDays = new Set<number>();
  for (const [tsStr, count] of Object.entries(calendar)) {
    const ts = parseInt(tsStr, 10);
    if (!Number.isNaN(ts) && Number(count) > 0) {
      activeDays.add(Math.floor(ts / 86_400));
    }
  }
  if (activeDays.size === 0) return 0;

  const todayDay = Math.floor(Date.now() / 86_400_000);
  // Count consecutive UTC days ending today or yesterday
  let cursor = activeDays.has(todayDay)
    ? todayDay
    : activeDays.has(todayDay - 1)
      ? todayDay - 1
      : -1;
  if (cursor === -1) return 0;

  let streak = 0;
  while (activeDays.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }
  return streak;
}

export const fetchLeetCode = async (handle: string): Promise<LeetCodeRaw> => {
  const cleanHandle = handle.trim();
  if (!/^[a-zA-Z0-9_.-]{2,35}$/.test(cleanHandle)) {
    throw new Error("Invalid LeetCode username format");
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": USER_AGENT,
    Referer: "https://leetcode.com/",
  };

  const res = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers,
    body: JSON.stringify({
      query: LEETCODE_PROFILE_QUERY,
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
        username?: string;
        submitStatsGlobal?: {
          acSubmissionNum?: Array<{ difficulty?: string; count?: number }>;
        };
        submissionCalendar?: string | Record<string, number>;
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

  const submissionCalendar = parseSubmissionCalendar(
    matched.submissionCalendar ?? matched.userCalendar?.submissionCalendar
  );

  // `userCalendar` is permission-gated for some LeetCode accounts and nulls out `matchedUser`
  // when queried inline. Query it separately as an optional enhancement and fall back to
  // computing the active streak directly from `submissionCalendar`.
  let streak = Number(matched.userCalendar?.streak) || 0;
  if (streak === 0 && matched.userCalendar === undefined) {
    try {
      const streakRes = await fetch("https://leetcode.com/graphql", {
        method: "POST",
        headers,
        body: JSON.stringify({
          query: LEETCODE_STREAK_QUERY,
          variables: { username: cleanHandle },
        }),
        signal: AbortSignal.timeout(8_000),
      });
      if (streakRes.ok) {
        const streakJson = (await streakRes.json()) as {
          data?: {
            matchedUser?: {
              userCalendar?: { streak?: number } | null;
            } | null;
          };
        };
        const remoteStreak = Number(streakJson?.data?.matchedUser?.userCalendar?.streak) || 0;
        if (remoteStreak > 0) {
          streak = remoteStreak;
        }
      }
    } catch {
      // Ignore permission or timeout errors on optional streak query
    }
  }
  if (streak === 0) {
    streak = computeStreakFromCalendar(submissionCalendar);
  }

  return {
    totalSolved: findCount("All"),
    easySolved: findCount("Easy"),
    mediumSolved: findCount("Medium"),
    hardSolved: findCount("Hard"),
    contestRating,
    contestGlobalRanking,
    contestsAttended: Number(contest?.attendedContestsCount) || 0,
    streak,
    submissionCalendar,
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
