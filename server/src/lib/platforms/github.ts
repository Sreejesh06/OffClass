import axios from "axios";

interface GitHubRaw {
  public_repos: number;
  followers: number;
  public_gists: number;
  contributions: { date: string; count: number }[];
}

const REQUEST_TIMEOUT_MS = 12_000;
const USER_AGENT = "Cryptid-Platform/1.0 (+https://cryptid.sece.ac.in)";

export const fetchGithub = async (handle: string): Promise<GitHubRaw> => {
  const cleanHandle = handle.trim();
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(cleanHandle)) {
    throw new Error("Invalid GitHub username format");
  }
  const encodedHandle = encodeURIComponent(cleanHandle);

  const apiHeaders: Record<string, string> = {
    "User-Agent": USER_AGENT,
    Accept: "application/vnd.github+json",
  };
  if (process.env.GITHUB_TOKEN) {
    apiHeaders["Authorization"] = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const [profileRes, contribRes] = await Promise.all([
    axios.get(`https://api.github.com/users/${encodedHandle}`, {
      headers: apiHeaders,
      timeout: REQUEST_TIMEOUT_MS,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      validateStatus: (status) => status < 500,
    }),
    axios.get(`https://github.com/users/${encodedHandle}/contributions`, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html",
      },
      timeout: REQUEST_TIMEOUT_MS,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      validateStatus: (status) => status < 500,
    }),
  ]);

  if (profileRes.status === 404) {
    throw new Error("GitHub user not found");
  }
  if (profileRes.status === 403 || profileRes.status === 429) {
    throw new Error("GitHub API rate limit exceeded; please try again shortly");
  }
  if (profileRes.status >= 400 || !profileRes.data) {
    throw new Error(`GitHub API returned HTTP ${profileRes.status}`);
  }

  const contributions: { date: string; count: number }[] = [];
  if (contribRes.status < 400 && typeof contribRes.data === "string") {
    const regex =
      /data-date="(\d{4}-\d{2}-\d{2})"[^>]*id="([^"]+)"[\s\S]*?<tool-tip[^>]*for="\2"[^>]*>([^<]+)<\/tool-tip>/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(contribRes.data)) !== null) {
      const date = match[1];
      const text = match[3]?.trim();
      let count = 0;
      if (text && !text.startsWith("No ")) {
        const firstToken = text.split(/\s+/)[0]?.replace(/,/g, "") ?? "0";
        const parsed = parseInt(firstToken, 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          count = parsed;
        }
      }
      if (count > 0 && date) {
        contributions.push({ date, count });
      }
    }
  }

  return {
    public_repos: Number(profileRes.data.public_repos) || 0,
    followers: Number(profileRes.data.followers) || 0,
    public_gists: Number(profileRes.data.public_gists) || 0,
    contributions,
  };
};

export const parseGithub = (raw: GitHubRaw) => {
  const score =
    (Number(raw.public_repos) || 0) * 10 +
    (Number(raw.followers) || 0) * 5 +
    (Number(raw.public_gists) || 0) * 2;

  const calendar: Record<string, number> = {};
  for (const day of raw.contributions || []) {
    if (day.date && day.count > 0) {
      calendar[day.date] = day.count;
    }
  }

  return {
    public_repos: raw.public_repos,
    followers: raw.followers,
    public_gists: raw.public_gists,
    score,
    calendar,
  };
};
