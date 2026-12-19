export interface CodeforcesRaw {
  rating: number;
  maxRating: number;
  rank: string;
  maxRank: string;
  handle: string;
  submissions: Array<{
    problem: { contestId?: number; index: string; name: string };
    verdict: string;
    creationTimeSeconds?: number;
  }>;
}

const REQUEST_TIMEOUT_MS = 15_000;
const USER_AGENT = "Cryptid-Platform/1.0 (+https://cryptid.sece.ac.in)";

export const fetchCodeforces = async (handle: string): Promise<CodeforcesRaw> => {
  const cleanHandle = handle.trim();
  if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(cleanHandle)) {
    throw new Error("Invalid Codeforces handle format");
  }
  const encodedHandle = encodeURIComponent(cleanHandle);

  const headers: Record<string, string> = {
    "User-Agent": USER_AGENT,
    Accept: "application/json",
  };

  const infoRes = await fetch(
    `https://codeforces.com/api/user.info?handles=${encodedHandle}`,
    {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }
  );

  if (infoRes.status === 429 || infoRes.status === 503) {
    throw new Error("Codeforces API rate limit exceeded; please try again shortly");
  }

  let infoData: {
    status?: string;
    comment?: string;
    result?: Array<{
      handle?: string;
      rating?: number;
      maxRating?: number;
      rank?: string;
      maxRank?: string;
    }>;
  };
  try {
    infoData = (await infoRes.json()) as typeof infoData;
  } catch {
    throw new Error(`Codeforces API returned HTTP ${infoRes.status}`);
  }

  if (
    !infoRes.ok ||
    infoData?.status !== "OK" ||
    !Array.isArray(infoData?.result) ||
    !infoData.result[0]
  ) {
    throw new Error(infoData?.comment || "Codeforces user not found");
  }

  const statusRes = await fetch(
    `https://codeforces.com/api/user.status?handle=${encodedHandle}&from=1&count=10000`,
    {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }
  );

  if (statusRes.status === 429 || statusRes.status === 503) {
    throw new Error("Codeforces API rate limit exceeded; please try again shortly");
  }

  let statusData: {
    status?: string;
    comment?: string;
    result?: Array<{
      problem?: { contestId?: number; index?: string; name?: string };
      verdict?: string;
      creationTimeSeconds?: number;
    }>;
  };
  try {
    statusData = (await statusRes.json()) as typeof statusData;
  } catch {
    throw new Error(`Codeforces user.status returned HTTP ${statusRes.status}`);
  }

  if (!statusRes.ok || statusData?.status !== "OK") {
    throw new Error(statusData?.comment || "Codeforces user.status failed");
  }

  const info = infoData.result[0];
  const rawSubs = Array.isArray(statusData.result) ? statusData.result : [];

  return {
    rating: Number(info.rating) || 0,
    maxRating: Number(info.maxRating) || 0,
    rank: typeof info.rank === "string" && info.rank.trim() ? info.rank : "unrated",
    maxRank:
      typeof info.maxRank === "string" && info.maxRank.trim() ? info.maxRank : "unrated",
    handle: info.handle ?? cleanHandle,
    submissions: rawSubs.map((s) => ({
      problem: {
        contestId: s.problem?.contestId,
        index: s.problem?.index ?? "",
        name: s.problem?.name ?? "",
      },
      verdict: s.verdict ?? "",
      creationTimeSeconds: s.creationTimeSeconds,
    })),
  };
};

export const parseCodeforces = (raw: CodeforcesRaw) => {
  const solved = new Set<string>();
  const calendar: Record<string, number> = {};

  for (const s of raw.submissions || []) {
    if (typeof s.creationTimeSeconds === "number" && Number.isFinite(s.creationTimeSeconds)) {
      const d = new Date(s.creationTimeSeconds * 1000);
      const dateStr = d.toISOString().split("T")[0]!;
      calendar[dateStr] = (calendar[dateStr] || 0) + 1;
    }

    if (s.verdict === "OK" && s.problem && (s.problem.index || s.problem.name)) {
      solved.add(
        `${s.problem.contestId || "gym"}-${s.problem.index}-${s.problem.name}`
      );
    }
  }

  return {
    rating: Number(raw.rating) || 0,
    maxRating: Number(raw.maxRating) || 0,
    rank: raw.rank || "unrated",
    maxRank: raw.maxRank || "unrated",
    solvedCount: solved.size,
    calendar,
  };
};
