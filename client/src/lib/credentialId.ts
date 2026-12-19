const STANDARD_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function finalizeCandidate(raw: string): string {
  const cleaned = safeDecode(raw)
    .replace(/#.*$/, "")
    .replace(/\/+$/, "")
    .trim();
  if (!cleaned) return "";
  return STANDARD_UUID_RE.test(cleaned) ? cleaned.toLowerCase() : cleaned;
}

function extractFromUrl(parsed: URL): string {
  const queryId = parsed.searchParams.get("id");
  if (queryId && queryId.trim()) {
    return finalizeCandidate(queryId);
  }

  const segments = parsed.pathname
    .split("/")
    .map((seg) => seg.trim())
    .filter(Boolean);

  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i]!.toLowerCase();
    if ((seg === "verify" || seg === "profile") && i + 1 < segments.length) {
      return finalizeCandidate(segments[i + 1]!);
    }
  }

  if (
    segments.length === 1 &&
    (segments[0]!.toLowerCase() === "verify" ||
      segments[0]!.toLowerCase() === "profile")
  ) {
    return "";
  }

  if (segments.length > 0) {
    return finalizeCandidate(segments[segments.length - 1]!);
  }

  return "";
}

/**
 * Extracts and normalizes a credential or student profile ID from raw input,
 * full URLs (`http(s)://...`), scheme-less host URLs (`cryptid.sece.ac.in/verify/...`),
 * or relative app paths (`/verify/...`, `/profile/...`, `/verify?id=...`).
 *
 * Intentionally dependency-free so landing-page components can import it without
 * pulling verification or ethers bundles into the main chunk.
 */
export function extractCredentialId(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return "";

  const candidates = [trimmed];
  const decodedWhole = safeDecode(trimmed).trim();
  if (decodedWhole && decodedWhole !== trimmed) {
    candidates.push(decodedWhole);
  }

  for (const candidate of candidates) {
    if (/^https?:\/\//i.test(candidate)) {
      try {
        return extractFromUrl(new URL(candidate));
      } catch {
        // Fall through
      }
    }

    if (candidate.startsWith("/")) {
      try {
        return extractFromUrl(new URL(candidate, "https://cryptid.local"));
      } catch {
        // Fall through
      }
    }

    // Scheme-less host URLs (`cryptid.sece.ac.in/verify/<id>`, `localhost:5173/verify/<id>`)
    // or relative route fragments (`verify/<id>`, `profile/<id>`, `verify?id=<id>`).
    const firstDelimiterIdx = candidate.search(/[/?#]/);
    if (firstDelimiterIdx !== -1) {
      const prefix = candidate.slice(0, firstDelimiterIdx);
      const looksLikeHost =
        prefix.includes(".") ||
        prefix.includes(":") ||
        prefix.toLowerCase() === "localhost";
      const looksLikeRoutePrefix =
        prefix.toLowerCase() === "verify" || prefix.toLowerCase() === "profile";

      if (looksLikeHost) {
        try {
          return extractFromUrl(new URL(`https://${candidate}`));
        } catch {
          // Fall through
        }
      } else if (looksLikeRoutePrefix) {
        try {
          return extractFromUrl(
            new URL(`/${candidate}`, "https://cryptid.local"),
          );
        } catch {
          // Fall through
        }
      }
    }
  }

  return finalizeCandidate(trimmed);
}
