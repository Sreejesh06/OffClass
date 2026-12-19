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
const RATE_LIMIT_RETRY_DELAY_MS = 650;

async function fetchCodeforcesJson<T extends { status?: string; comment?: string }>(
  url: string,
  headers: Record<string, string>,
  fallbackError: string
): Promise<{ res: Response; data: T }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (res.status === 429 || res.status === 503) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, RATE_LIMIT_RETRY_DELAY_MS));
        continue;
      }
      throw new Error("Codeforces API rate limit exceeded; please try again shortly");
    }

    let data: T;
    try {
      data = (await res.json()) as T;
    } catch {
      throw new Error(`${fallbackError} (HTTP ${res.status})`);
    }

    const isCallLimit =
      data?.status === "FAILED" &&
      typeof data.comment === "string" &&
      /call limit exceeded/i.test(data.comment);

    if (isCallLimit && attempt === 0) {
      await new Promise((r) => setTimeout(r, RATE_LIMIT_RETRY_DELAY_MS));
      continue;
    }

    return { res, data };
  }

  throw new Error("Codeforces API rate limit exceeded; please try again shortly");
}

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

  type InfoPayload = {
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

  const { res: infoRes, data: infoData } = await fetchCodeforcesJson<InfoPayload>(
    `https://codeforces.com/api/user.info?handles=${encodedHandle}`,
    headers,
    "Codeforces API returned invalid JSON"
  );

  if (
    !infoRes.ok ||
    infoData?.status !== "OK" ||
    !Array.isArray(infoData?.result) ||
    !infoData.result[0]
  ) {
    throw new Error(infoData?.comment || "Codeforces user not found");
  }

  const info = infoData.result[0];
  const canonicalHandle = encodeURIComponent(info.handle ?? cleanHandle);

  type StatusPayload = {
    status?: string;
    comment?: string;
    result?: Array<{
      problem?: { contestId?: number; index?: string; name?: string };
      verdict?: string;
      creationTimeSeconds?: number;
    }>;
  };

  const { res: statusRes, data: statusData } = await fetchCodeforcesJson<StatusPayload>(
    `https://codeforces.com/api/user.status?handle=${canonicalHandle}&from=1&count=10000`,
    headers,
    "Codeforces user.status returned invalid JSON"
  );

  if (!statusRes.ok || statusData?.status !== "OK") {
    throw new Error(statusData?.comment || "Codeforces user.status failed");
  }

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
