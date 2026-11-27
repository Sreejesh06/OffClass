import axios from "axios";

interface GfgRaw {
  totalProblemsSolved: number;
  currentStreak: number;
  maxStreak: number;
  codingScore: number;
  instituteRank: string;
  heatmap: Array<{ date: string; count: number }>;
}

const REQUEST_TIMEOUT_MS = 12_000;
const USER_AGENT = "Cryptid-Platform/1.0 (+https://cryptid.sece.ac.in)";

// aislop-ignore: ai-slop/hardcoded-url — third-party hosted wrapper
export const fetchGfg = async (handle: string): Promise<GfgRaw> => {
  const cleanHandle = handle.trim();
  if (!/^[a-zA-Z0-9_-]{3,50}$/.test(cleanHandle)) {
    throw new Error("Invalid GeeksforGeeks username format");
  }
  const encodedHandle = encodeURIComponent(cleanHandle);

  const reqConfig = {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    timeout: REQUEST_TIMEOUT_MS,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    validateStatus: (s: number) => s < 500,
  };

  const [profileRes, heatmapRes] = await Promise.all([
    axios.get(`https://gfg-stats.tashif.codes/${encodedHandle}/profile`, reqConfig),
    axios.get(`https://gfg-stats.tashif.codes/${encodedHandle}/heatmap`, reqConfig),
  ]);

  if (profileRes.status === 404) {
    throw new Error("GFG profile not found");
  }
  if (profileRes.status >= 400) {
    throw new Error(`GFG API returned HTTP ${profileRes.status}`);
  }

  const profile = profileRes.data?.data;
  if (!profile) throw new Error("GFG profile not found");

  return {
    totalProblemsSolved: Number(profile.totalProblemsSolved) || 0,
    currentStreak: Number(profile.currentStreak) || 0,
    maxStreak: Number(profile.maxStreak) || 0,
    codingScore: Number(profile.codingScore) || 0,
    instituteRank: String(profile.instituteRank ?? "N/A"),
    heatmap: Array.isArray(heatmapRes.data?.data) ? heatmapRes.data.data : [],
  };
};

export const parseGfg = (raw: GfgRaw) => {
  const calendar: Record<string, number> = {};

  if (Array.isArray(raw.heatmap)) {
    for (const item of raw.heatmap) {
      const count = Number(item?.count) || 0;
      if (item?.date && count > 0) {
        calendar[item.date] = count;
      }
    }
  }

  return {
    totalProblemsSolved: raw.totalProblemsSolved,
    currentStreak: raw.currentStreak,
    maxStreak: raw.maxStreak,
    codingScore: raw.codingScore,
    calendar,
  };
};
