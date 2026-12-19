export interface GfgRaw {
  codingScore: number;
  totalProblemsSolved: number;
  instituteRank: number | null;
  currentStreak: number;
  maxStreak: number;
  basicSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
}

const REQUEST_TIMEOUT_MS = 15_000;
const USER_AGENT = "Cryptid-Platform/1.0 (+https://cryptid.sece.ac.in)";

function normalizeInstituteRank(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const parsed = typeof val === "number" ? val : Number(String(val).trim());
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.floor(parsed);
}

function countDifficultyBucket(bucket: unknown): number {
  if (!bucket) return 0;
  if (Array.isArray(bucket)) return bucket.length;
  if (typeof bucket === "object") return Object.keys(bucket as Record<string, unknown>).length;
  const num = Number(bucket);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

export const fetchGfg = async (handle: string): Promise<GfgRaw> => {
  const cleanHandle = handle.trim();
  if (!/^[a-zA-Z0-9_.-]{2,50}$/.test(cleanHandle)) {
    throw new Error("Invalid GeeksforGeeks username format");
  }
  const encodedHandle = encodeURIComponent(cleanHandle);

  const profileRes = await fetch(
    `https://authapi.geeksforgeeks.org/api-get/user-profile-info/?handle=${encodedHandle}`,
    {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }
  );

  if (profileRes.status === 400 || profileRes.status === 404) {
    throw new Error("GeeksforGeeks user not found");
  }
  if (profileRes.status === 429) {
    throw new Error("GeeksforGeeks API rate limit exceeded; please try again shortly");
  }
  if (!profileRes.ok) {
    throw new Error(`GeeksforGeeks API returned HTTP ${profileRes.status}`);
  }

  let profileJson: {
    message?: string;
    data?: {
      score?: number | string;
      total_problems_solved?: number | string;
      institute_rank?: number | string | null;
      pod_solved_current_streak?: number | string;
      pod_solved_longest_streak?: number | string;
    };
  };
  try {
    profileJson = (await profileRes.json()) as typeof profileJson;
  } catch {
    throw new Error("GeeksforGeeks API returned an invalid response");
  }

  const profile = profileJson?.data;
  if (
    !profile ||
    typeof profile !== "object" ||
    (typeof profileJson?.message === "string" && /not found/i.test(profileJson.message))
  ) {
    throw new Error("GeeksforGeeks user not found");
  }

  // Optional difficulty breakdown from first-party practice API
  let basicSolved = 0;
  let easySolved = 0;
  let mediumSolved = 0;
  let hardSolved = 0;

  try {
    const subsRes = await fetch(
      "https://practiceapi.geeksforgeeks.org/api/v1/user/problems/submissions/",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": USER_AGENT,
          Accept: "application/json",
        },
        body: JSON.stringify({
          handle: cleanHandle,
          requestType: "",
          year: "",
          month: "",
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );

    if (subsRes.ok) {
      const subsJson = (await subsRes.json()) as {
        status?: string;
        result?: Record<string, unknown>;
      };
      if (subsJson?.status === "success" && subsJson.result && typeof subsJson.result === "object") {
        basicSolved = countDifficultyBucket(subsJson.result.Basic);
        easySolved = countDifficultyBucket(subsJson.result.Easy);
        mediumSolved = countDifficultyBucket(subsJson.result.Medium);
        hardSolved = countDifficultyBucket(subsJson.result.Hard);
      }
    }
  } catch {
    // Gracefully continue with profile stats when practice API is slow or unavailable
  }

  return {
    codingScore: Number(profile.score) || 0,
    totalProblemsSolved: Number(profile.total_problems_solved) || 0,
    instituteRank: normalizeInstituteRank(profile.institute_rank),
    currentStreak: Number(profile.pod_solved_current_streak) || 0,
    maxStreak: Number(profile.pod_solved_longest_streak) || 0,
    basicSolved,
    easySolved,
    mediumSolved,
    hardSolved,
  };
};

export const parseGfg = (raw: GfgRaw) => ({
  codingScore: Number(raw.codingScore) || 0,
  totalProblemsSolved: Number(raw.totalProblemsSolved) || 0,
  instituteRank: normalizeInstituteRank(raw.instituteRank),
  currentStreak: Number(raw.currentStreak) || 0,
  maxStreak: Number(raw.maxStreak) || 0,
  basicSolved: Number(raw.basicSolved) || 0,
  easySolved: Number(raw.easySolved) || 0,
  mediumSolved: Number(raw.mediumSolved) || 0,
  hardSolved: Number(raw.hardSolved) || 0,
});
