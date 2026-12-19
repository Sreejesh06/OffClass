import { z } from "zod";

export const SUPPORTED_PROVIDERS = [
  "GITHUB",
  "HTB",
  "CODEFORCES",
  "LEETCODE",
  "GFG",
] as const;

export type SupportedProvider = (typeof SUPPORTED_PROVIDERS)[number];

export const ProviderSchema = z.enum(SUPPORTED_PROVIDERS);
