import axios from "axios";

interface CodeforcesRaw {
  rating: number;
  maxRating: number;
  rank: string;
  handle: string;
  submissions: Array<{
    problem: { contestId: number; index: string; name: string };
    verdict: string;
    creationTimeSeconds?: number;
  }>;
}

const REQUEST_TIMEOUT_MS = 12_000;
const USER_AGENT = "Cryptid-Platform/1.0 (+https://cryptid.sece.ac.in)";

// aislop-ignore: ai-slop/hardcoded-url — stable public API
export const fetchCodeforces = async (handle: string): Promise<CodeforcesRaw> => {
  const cleanHandle = handle.trim();
  if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(cleanHandle)) {
    throw new Error("Invalid Codeforces handle format");
  }
  const encodedHandle = encodeURIComponent(cleanHandle);

  const reqConfig = {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    timeout: REQUEST_TIMEOUT_MS,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    validateStatus: (status: number) => status < 500,
  };

  const [infoRes, statusRes] = await Promise.all([
    axios.get(`https://codeforces.com/api/user.info?handles=${encodedHandle}`, reqConfig),
    axios.get(
      `https://codeforces.com/api/user.status?handle=${encodedHandle}&from=1&count=500`,
      reqConfig
    ),
  ]);

  if (
    infoRes.status >= 400 ||
    infoRes.data?.status !== "OK" ||
    !Array.isArray(infoRes.data?.result) ||
    !infoRes.data.result[0]
  ) {
    throw new Error(infoRes.data?.comment || "Codeforces user not found");
  }

  if (statusRes.status >= 400 || statusRes.data?.status !== "OK") {
    throw new Error(statusRes.data?.comment || "Codeforces user.status failed");
  }

  const info = infoRes.data.result[0];
  const rawSubs = Array.isArray(statusRes.data.result) ? statusRes.data.result : [];

  return {
    rating: Number(info.rating) || 0,
    maxRating: Number(info.maxRating) || 0,
    rank: info.rank ?? "unrated",
    handle: info.handle ?? cleanHandle,
    submissions: rawSubs.map((s: any) => ({
      problem: {
        contestId: s.problem?.contestId ?? 0,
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
    if (s.creationTimeSeconds) {
      const d = new Date(s.creationTimeSeconds * 1000);
      const dateStr = d.toISOString().split("T")[0]!;
      calendar[dateStr] = (calendar[dateStr] || 0) + 1;
    }

    if (s.verdict === "OK" && s.problem?.index) {
      solved.add(`${s.problem.contestId}-${s.problem.index}`);
    }
  }

  return {
    rating: raw.rating,
    maxRating: raw.maxRating,
    rank: raw.rank,
    solvedCount: solved.size,
    calendar,
  };
};
