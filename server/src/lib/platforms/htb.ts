export interface HtbRaw {
  id: number;
  name: string;
  userOwns: number;
  systemOwns: number;
  challengeSolves: number;
  rank: string;
  ranking: number | null;
  points: number;
  respects: number;
}

const REQUEST_TIMEOUT_MS = 15_000;
const USER_AGENT = "Cryptid-Platform/1.0 (+https://cryptid.sece.ac.in)";

const PRIVATE_OR_NOT_FOUND_MSG =
  "HackTheBox profile not found or is set to Private. Enable 'Public Profile' in HTB settings and enter your numeric User ID.";

export const fetchHtb = async (numericId: string): Promise<HtbRaw> => {
  const cleanId = numericId.trim();
  if (!/^\d{1,10}$/.test(cleanId)) {
    throw new Error("Invalid HackTheBox ID: must be a numeric User ID (digits only)");
  }
  const encodedId = encodeURIComponent(cleanId);

  const headers: Record<string, string> = {
    "User-Agent": USER_AGENT,
    Accept: "application/json",
  };

  const [profileRes, challengesRes] = await Promise.all([
    fetch(`https://labs.hackthebox.com/api/v4/profile/${encodedId}`, {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }),
    fetch(`https://labs.hackthebox.com/api/v4/profile/progress/challenges/${encodedId}`, {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }).catch(() => null),
  ]);

  if (profileRes.status === 404) {
    throw new Error(PRIVATE_OR_NOT_FOUND_MSG);
  }
  if (profileRes.status === 400) {
    throw new Error(
      "Invalid HackTheBox numeric User ID. Please check your numeric ID in HTB settings."
    );
  }
  if (profileRes.status === 429) {
    throw new Error("HackTheBox API rate limit exceeded; please try again shortly");
  }
  if (!profileRes.ok) {
    throw new Error(`HackTheBox API returned HTTP ${profileRes.status}`);
  }

  let profileJson: {
    profile?: {
      id?: number;
      name?: string;
      user_owns?: number;
      system_owns?: number;
      rank?: string;
      ranking?: number | string | null;
      points?: number;
      respects?: number;
    };
  };
  try {
    profileJson = (await profileRes.json()) as typeof profileJson;
  } catch {
    throw new Error("HackTheBox API returned an invalid response");
  }

  const profile = profileJson?.profile;
  if (!profile) {
    throw new Error(PRIVATE_OR_NOT_FOUND_MSG);
  }

  let challengeSolves = 0;
  if (challengesRes && challengesRes.ok) {
    try {
      const challengesJson = (await challengesRes.json()) as {
        profile?: {
          challenge_owns?: {
            solved?: number;
          };
        };
      };
      challengeSolves = Number(challengesJson?.profile?.challenge_owns?.solved) || 0;
    } catch {
      challengeSolves = 0;
    }
  }

  const rawRanking = Number(profile.ranking);
  const ranking =
    Number.isFinite(rawRanking) && rawRanking > 0 ? Math.floor(rawRanking) : null;

  return {
    id: Number(profile.id) || Number(cleanId) || 0,
    name: String(profile.name ?? ""),
    userOwns: Number(profile.user_owns) || 0,
    systemOwns: Number(profile.system_owns) || 0,
    challengeSolves,
    rank: typeof profile.rank === "string" && profile.rank.trim() ? profile.rank : "Noob",
    ranking,
    points: Number(profile.points) || 0,
    respects: Number(profile.respects) || 0,
  };
};

export const parseHtb = (raw: HtbRaw) => ({
  userOwns: Number(raw.userOwns) || 0,
  systemOwns: Number(raw.systemOwns) || 0,
  challengeSolves: Number(raw.challengeSolves) || 0,
  rank: raw.rank || "Noob",
  ranking: raw.ranking ?? null,
  points: Number(raw.points) || 0,
  respects: Number(raw.respects) || 0,
});
