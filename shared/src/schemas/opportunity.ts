import { z } from "zod";
import { HouseEnum } from "./user.js";

export const OpportunityTypeEnum = z.enum([
  "BUG_BOUNTY",
  "HACKATHON",
  "CTF",
  "INTERNSHIP",
  "WORKSHOP",
  "CERT_DISCOUNT",
  "OTHER",
]);
export type OpportunityType = z.infer<typeof OpportunityTypeEnum>;

const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,/i;
const SAFE_LOCAL_PATH_RE = /^\/(?!\/)/;

export function isSafeHttpUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafeImageSource(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (SAFE_DATA_IMAGE_RE.test(trimmed)) return true;
  if (SAFE_LOCAL_PATH_RE.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export const CreateOpportunitySchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(1000),
  externalUrl: z
    .string()
    .url("Must be a valid URL")
    .refine(isSafeHttpUrl, "External URL must use http:// or https://"),
  image: z
    .string()
    .max(500_000, "Opportunity image exceeds 500KB limit")
    .refine(
      isSafeImageSource,
      "Image must be a sanitized base64 image, local path, or HTTPS URL"
    )
    .optional()
    .nullable(),
  type: OpportunityTypeEnum,
  targetHouses: z.array(HouseEnum).min(1, "Pick at least one house"),
  deadline: z.string().datetime().optional().nullable(),
});
export type CreateOpportunityPayload = z.infer<typeof CreateOpportunitySchema>;

export const UpdateOpportunitySchema = CreateOpportunitySchema.partial().extend({
  isActive: z.boolean().optional(),
});
export type UpdateOpportunityPayload = z.infer<typeof UpdateOpportunitySchema>;

export const ToggleBookmarkSchema = z.object({
  lookingForTeammate: z.boolean().optional(),
});
export type ToggleBookmarkPayload = z.infer<typeof ToggleBookmarkSchema>;
