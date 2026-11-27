import axios from "axios";

interface LeetCodeRaw {
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  streak?: number;
  submissionCalendar: Record<string, number>;
}

const REQUEST_TIMEOUT_MS = 12_000;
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
  const encodedHandle = encodeURIComponent(cleanHandle);

  // 1. Primary: Official LeetCode public GraphQL API (single fast request, parameterized variables)
  try {
    const gqlRes = await axios.post(
      "https://leetcode.com/graphql",
      {
        query: LEETCODE_GRAPHQL_QUERY,
        variables: { username: cleanHandle },
      },
      {
        headers: {
          "Content-Type": "application/json",
          "User-Agent": USER_AGENT,
          Referer: "https://leetcode.com",
        },
        timeout: REQUEST_TIMEOUT_MS,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        validateStatus: (s) => s < 500,
      }
    );

    if (gqlRes.status === 200 && gqlRes.data?.data) {
      const matched = gqlRes.data.data.matchedUser;
      if (!matched) {
        throw new Error("LeetCode user not found");
      }

      const acNums: Array<{ difficulty: string; count: number }> =
        matched.submitStatsGlobal?.acSubmissionNum ?? [];
      const findCount = (diff: string) =>
        Number(acNums.find((item) => item.difficulty === diff)?.count) || 0;

      return {
        totalSolved: findCount("All"),
        easySolved: findCount("Easy"),
        mediumSolved: findCount("Medium"),
        hardSolved: findCount("Hard"),
        streak: Number(matched.userCalendar?.streak) || 0,
        submissionCalendar: parseSubmissionCalendar(
          matched.userCalendar?.submissionCalendar
        ),
      };
    }
  } catch (err) {
    if (err instanceof Error && err.message === "LeetCode user not found") {
      throw err;
    }
    // Otherwise fall through to community wrapper fallback
  }

  // 2. Fallback: alfa-leetcode-api wrapper
  const reqConfig = {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    timeout: REQUEST_TIMEOUT_MS,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    validateStatus: (s: number) => s < 500,
  };

  const [solvedRes, calendarRes] = await Promise.all([
    axios.get(`https://alfa-leetcode-api.onrender.com/${encodedHandle}/solved`, reqConfig),
    axios.get(`https://alfa-leetcode-api.onrender.com/${encodedHandle}/calendar`, reqConfig),
  ]);

  if (solvedRes.status === 404 || solvedRes.data?.errors) {
    throw new Error("LeetCode user not found");
  }
  if (solvedRes.status === 429) {
    throw new Error("LeetCode API rate limit exceeded; try again shortly");
  }
  if (solvedRes.status >= 400 || !solvedRes.data) {
    throw new Error(`LeetCode API returned HTTP ${solvedRes.status}`);
  }

  const data = solvedRes.data;
  const calendarData =
    calendarRes.status < 400
      ? parseSubmissionCalendar(calendarRes.data?.submissionCalendar)
      : {};

  return {
    totalSolved: Number(data.solvedProblem) || 0,
    easySolved: Number(data.easySolved) || 0,
    mediumSolved: Number(data.mediumSolved) || 0,
    hardSolved: Number(data.hardSolved) || 0,
    streak: Number(calendarRes.data?.streak) || 0,
    submissionCalendar: calendarData,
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
    totalSolved: raw.totalSolved,
    easySolved: raw.easySolved,
    mediumSolved: raw.mediumSolved,
    hardSolved: raw.hardSolved,
    streak: raw.streak ?? 0,
    calendar,
  };
};
