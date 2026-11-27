import axios from "axios";

interface ThmRaw {
  username: string;
  rank: number;
  points: number;
  rooms: number;
  badges: number;
}

const REQUEST_TIMEOUT_MS = 12_000;
const USER_AGENT = "Cryptid-Platform/1.0 (+https://cryptid.sece.ac.in)";

// aislop-ignore: ai-slop/hardcoded-url — public TryHackMe API
export const fetchThm = async (handle: string): Promise<ThmRaw> => {
  const cleanHandle = handle.trim();
  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(cleanHandle)) {
    throw new Error("Invalid TryHackMe username format");
  }
  const encodedHandle = encodeURIComponent(cleanHandle);

  const res = await axios.get(
    `https://tryhackme.com/api/user/rank/${encodedHandle}`,
    {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      timeout: REQUEST_TIMEOUT_MS,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      validateStatus: (s) => s < 500,
    }
  );

  if (res.status === 404 || res.status >= 400 || !res.data || typeof res.data !== "object") {
    throw new Error("TryHackMe user not found");
  }

  const data = res.data;
  const userRank = Number(data.userRank) || 0;
  const points = Number(data.points) || 0;
  const rooms = Number(data.rooms) || 0;
  const badges = Number(data.badges) || 0;

  if (userRank === 0 && points === 0 && rooms === 0) {
    throw new Error("TryHackMe user not found or has no public rank yet");
  }

  return {
    username: cleanHandle,
    rank: userRank,
    points,
    rooms,
    badges,
  };
};

export const parseThm = (raw: ThmRaw) => ({
  rank: raw.rank,
  points: raw.points,
  rooms: raw.rooms,
  badges: raw.badges,
});
