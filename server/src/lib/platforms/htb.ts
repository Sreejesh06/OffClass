import axios from "axios";

interface HtbRaw {
  id: number;
  name: string;
  user_owns: number;
  system_owns: number;
  rank: string;
  rank_id: number;
  points: number;
  respects: number;
}

const REQUEST_TIMEOUT_MS = 12_000;
const USER_AGENT = "Cryptid-Platform/1.0 (+https://cryptid.sece.ac.in)";

// aislop-ignore: ai-slop/hardcoded-url — HackTheBox v4 API
export const fetchHtb = async (numericId: string): Promise<HtbRaw> => {
  const token = process.env.HTB_APP_TOKEN;
  if (!token) throw new Error("HTB_APP_TOKEN not configured");

  const cleanId = numericId.trim();
  if (!/^\d{1,10}$/.test(cleanId)) {
    throw new Error("Invalid HackTheBox ID: must be digits only");
  }
  const encodedId = encodeURIComponent(cleanId);

  const res = await axios.get(
    `https://app.hackthebox.com/api/v4/user/profile/basic/${encodedId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      timeout: REQUEST_TIMEOUT_MS,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      validateStatus: (s) => s < 500,
    }
  );

  if (res.status === 401 || res.status === 403) {
    throw new Error("HackTheBox API token unauthorized or expired");
  }
  if (res.status === 429) {
    throw new Error("HackTheBox API rate limit exceeded; try again shortly");
  }

  const profile = res.data?.profile;
  if (res.status === 404 || !profile) {
    throw new Error(
      "HTB profile not found — ensure your numeric ID is accurate and profile is Public"
    );
  }

  return {
    id: Number(profile.id) || 0,
    name: String(profile.name ?? ""),
    user_owns: Number(profile.user_owns) || 0,
    system_owns: Number(profile.system_owns) || 0,
    rank: String(profile.rank ?? "Noob"),
    rank_id: Number(profile.rank_id) || 0,
    points: Number(profile.points) || 0,
    respects: Number(profile.respects) || 0,
  };
};

export const parseHtb = (raw: HtbRaw) => ({
  userOwns: raw.user_owns,
  systemOwns: raw.system_owns,
  rank: raw.rank,
  points: raw.points,
});
