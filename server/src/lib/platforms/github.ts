export interface GitHubRaw {
  publicRepos: number;
  followers: number;
  publicGists: number;
  totalContributions: number;
  contributions: { date: string; count: number }[];
  // Optional legacy snake_case support for any stored raw snapshots
  public_repos?: number;
  public_gists?: number;
}

const REQUEST_TIMEOUT_MS = 15_000;
const USER_AGENT = "Cryptid-Platform/1.0 (+https://cryptid.sece.ac.in)";

const GITHUB_GRAPHQL_QUERY = `
  query getGitHubProfile($login: String!) {
    user(login: $login) {
      repositories(privacy: PUBLIC) {
        totalCount
      }
      followers {
        totalCount
      }
      gists(privacy: PUBLIC) {
        totalCount
      }
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
            }
          }
        }
      }
    }
  }
`;

function parseContributionsHtml(html: string): {
  contributions: { date: string; count: number }[];
  totalContributions: number;
} {
  // 1. Map each contribution cell's element ID to its ISO date (attribute-order independent)
  const idToDate = new Map<string, string>();
  const tdRegex = /<td\b([^>]*)>/gi;
  let tdMatch: RegExpExecArray | null;
  while ((tdMatch = tdRegex.exec(html)) !== null) {
    const attrs = tdMatch[1] ?? "";
    const dateMatch = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(attrs);
    const idMatch = /\bid="([^"]+)"/.exec(attrs);
    if (dateMatch?.[1] && idMatch?.[1]) {
      idToDate.set(idMatch[1], dateMatch[1]);
    }
  }

  // 2. Match <tool-tip for="...">text</tool-tip> against mapped cell IDs
  const contributions: { date: string; count: number }[] = [];
  let totalContributions = 0;
  const tooltipRegex = /<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/gi;
  let tipMatch: RegExpExecArray | null;
  while ((tipMatch = tooltipRegex.exec(html)) !== null) {
    const forId = tipMatch[1];
    const text = tipMatch[2]?.trim() ?? "";
    if (!forId) continue;
    const date = idToDate.get(forId);
    if (!date || !text || text.startsWith("No ")) continue;

    const firstToken = text.split(/\s+/)[0]?.replace(/,/g, "") ?? "0";
    const count = parseInt(firstToken, 10);
    if (Number.isFinite(count) && count > 0) {
      contributions.push({ date, count });
      totalContributions += count;
    }
  }

  return { contributions, totalContributions };
}

async function fetchGithubAuthenticated(
  cleanHandle: string,
  token: string
): Promise<GitHubRaw> {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    body: JSON.stringify({
      query: GITHUB_GRAPHQL_QUERY,
      variables: { login: cleanHandle },
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (res.status === 401) {
    throw new Error("GitHub API token is invalid or expired");
  }
  if (res.status === 403 || res.status === 429) {
    throw new Error("GitHub API rate limit exceeded; please try again shortly");
  }
  if (!res.ok) {
    throw new Error(`GitHub GraphQL API returned HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    data?: {
      user?: {
        repositories?: { totalCount?: number };
        followers?: { totalCount?: number };
        gists?: { totalCount?: number };
        contributionsCollection?: {
          contributionCalendar?: {
            totalContributions?: number;
            weeks?: Array<{
              contributionDays?: Array<{
                date?: string;
                contributionCount?: number;
              }>;
            }>;
          };
        };
      } | null;
    };
    errors?: Array<{ type?: string; message?: string }>;
  };

  const user = json.data?.user;
  if (!user) {
    const notFound = json.errors?.some((e) => e.type === "NOT_FOUND");
    if (notFound || !json.errors?.length) {
      throw new Error("GitHub user not found");
    }
    throw new Error(json.errors[0]?.message || "GitHub GraphQL query failed");
  }

  const cal = user.contributionsCollection?.contributionCalendar;
  const contributions: { date: string; count: number }[] = [];
  let summed = 0;

  for (const week of cal?.weeks ?? []) {
    for (const day of week.contributionDays ?? []) {
      const count = Number(day.contributionCount) || 0;
      if (day.date && count > 0) {
        contributions.push({ date: day.date, count });
        summed += count;
      }
    }
  }

  const totalContributions =
    typeof cal?.totalContributions === "number" && Number.isFinite(cal.totalContributions)
      ? cal.totalContributions
      : summed;

  return {
    publicRepos: Number(user.repositories?.totalCount) || 0,
    followers: Number(user.followers?.totalCount) || 0,
    publicGists: Number(user.gists?.totalCount) || 0,
    totalContributions,
    contributions,
  };
}

async function fetchGithubUnauthenticated(cleanHandle: string): Promise<GitHubRaw> {
  const encodedHandle = encodeURIComponent(cleanHandle);

  const [profileRes, contribRes] = await Promise.all([
    fetch(`https://api.github.com/users/${encodedHandle}`, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/vnd.github+json",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }),
    fetch(`https://github.com/users/${encodedHandle}/contributions`, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }).catch(() => null),
  ]);

  if (profileRes.status === 404) {
    throw new Error("GitHub user not found");
  }
  if (profileRes.status === 403 || profileRes.status === 429) {
    throw new Error("GitHub API rate limit exceeded; please try again shortly");
  }
  if (!profileRes.ok) {
    throw new Error(`GitHub API returned HTTP ${profileRes.status}`);
  }

  const profileData = (await profileRes.json()) as {
    public_repos?: number;
    followers?: number;
    public_gists?: number;
  };

  let contributions: { date: string; count: number }[] = [];
  let totalContributions = 0;

  if (contribRes && contribRes.ok) {
    const html = await contribRes.text();
    const parsed = parseContributionsHtml(html);
    contributions = parsed.contributions;
    totalContributions = parsed.totalContributions;
  }

  return {
    publicRepos: Number(profileData.public_repos) || 0,
    followers: Number(profileData.followers) || 0,
    publicGists: Number(profileData.public_gists) || 0,
    totalContributions,
    contributions,
  };
}

export const fetchGithub = async (handle: string): Promise<GitHubRaw> => {
  const cleanHandle = handle.trim();
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(cleanHandle)) {
    throw new Error("Invalid GitHub username format");
  }

  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    try {
      return await fetchGithubAuthenticated(cleanHandle, token);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      // Preserve true 404 errors, but fall back to public REST + HTML if the token expired or hit rate limits
      if (msg === "GitHub user not found") {
        throw err;
      }
      return fetchGithubUnauthenticated(cleanHandle);
    }
  }
  return fetchGithubUnauthenticated(cleanHandle);
};

export const parseGithub = (raw: GitHubRaw) => {
  const publicRepos = Number(raw.publicRepos ?? raw.public_repos) || 0;
  const followers = Number(raw.followers) || 0;
  const publicGists = Number(raw.publicGists ?? raw.public_gists) || 0;

  const calendar: Record<string, number> = {};
  let calendarTotal = 0;
  for (const day of raw.contributions || []) {
    const count = Number(day.count) || 0;
    if (day.date && count > 0) {
      calendar[day.date] = count;
      calendarTotal += count;
    }
  }

  const totalContributions =
    typeof raw.totalContributions === "number" && Number.isFinite(raw.totalContributions)
      ? Math.max(0, Math.floor(raw.totalContributions))
      : calendarTotal;

  const score =
    publicRepos * 10 +
    followers * 5 +
    publicGists * 2 +
    Math.floor(totalContributions / 5);

  return {
    publicRepos,
    followers,
    publicGists,
    totalContributions,
    score,
    calendar,
  };
};
