import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth, requirePermission } from "../middlewares/requireAuth.js";
import { z } from "zod";
import { deriveStudentBatch, isSafeHttpUrl, isSafeImageSource } from "shared";
import { ensureDefaultSpotlightsSeeded } from "../lib/defaultSpotlights.js";

const router = Router();

function formatPublicStudent<
  T extends {
    id: string;
    name: string;
    house: string;
    avatar: string | null;
    rollNo: string | null;
    email: string;
    role: string;
  },
>(student: T) {
  const batch = deriveStudentBatch({
    rollNo: student.rollNo,
    email: student.email,
    role: student.role,
  });
  return {
    id: student.id,
    name: student.name,
    house: student.house,
    avatar: student.avatar,
    yearOfStudy: batch.yearOfStudy,
    yearLabel: batch.yearLabel,
    batchLabel: batch.batchLabel,
  };
}

const SpotlightLinkSchema = z.object({
  label: z.string().trim().min(1).max(120),
  url: z
    .string()
    .trim()
    .url()
    .max(2048)
    .refine(isSafeHttpUrl, "Link URL must use http:// or https://"),
});

const SpotlightSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(5000),
  image: z
    .string()
    .max(750_000, "Spotlight image exceeds 750KB limit")
    .refine(
      (val) => !val.trim() || isSafeImageSource(val),
      "Image must be a sanitized base64 image, local path, or HTTPS URL"
    )
    .nullable()
    .optional(),
  cashPrize: z.string().max(200).nullable().optional(),
  department: z.string().max(200).nullable().optional(),
  year: z.string().max(100).nullable().optional(),
  links: z.array(SpotlightLinkSchema).max(20).nullable().optional(),
  taggedStudentIds: z.array(z.string()).max(50).optional().default([]),
});

const MAX_SPOTLIGHT_RESPONSE_IMAGE_CHARS = 3_000_000;

router.get("/", async (_req: Request, res: Response) => {
  try {
    await ensureDefaultSpotlightsSeeded();
    const spotlights = await prisma.spotlight.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        author: { select: { name: true, house: true, role: true } },
        taggedStudents: {
          select: {
            id: true,
            name: true,
            house: true,
            avatar: true,
            rollNo: true,
            email: true,
            role: true,
          },
        },
      },
    });
    let cumulativeImageChars = 0;
    res.json({
      spotlights: spotlights.map((s) => {
        let image = s.image;
        if (image) {
          if (cumulativeImageChars + image.length > MAX_SPOTLIGHT_RESPONSE_IMAGE_CHARS) {
            image = null;
          } else {
            cumulativeImageChars += image.length;
          }
        }
        return {
          ...s,
          image,
          taggedStudents: s.taggedStudents.map(formatPublicStudent),
        };
      }),
    });
  } catch {
    res.status(500).json({ error: "Failed to fetch spotlights" });
  }
});

router.get(
  "/students",
  requireAuth,
  requirePermission("spotlights:manage"),
  async (_req: Request, res: Response) => {
    try {
      const students = await prisma.user.findMany({
        where: { role: "STUDENT" },
        select: {
          id: true,
          name: true,
          house: true,
          avatar: true,
          rollNo: true,
          email: true,
          role: true,
        },
        orderBy: { name: "asc" },
      });
      res.json({ students: students.map(formatPublicStudent) });
    } catch {
      res.status(500).json({ error: "Failed to fetch students" });
    }
  }
);

router.post(
  "/",
  requireAuth,
  requirePermission("spotlights:manage"),
  async (req: Request, res: Response) => {
    try {
      const data = SpotlightSchema.parse(req.body);
      const uniqueStudentIds = Array.from(new Set(data.taggedStudentIds));

      const spotlight = await prisma.spotlight.create({
        data: {
          title: data.title,
          description: data.description,
          image: data.image || null,
          cashPrize: data.cashPrize || null,
          department: data.department || null,
          year: data.year || null,
          links: (data.links as any) ?? undefined,
          authorId: req.user!.userId,
          taggedStudents: {
            connect: uniqueStudentIds.map((id) => ({ id })),
          },
        },
        include: {
          author: { select: { name: true, house: true, role: true } },
          taggedStudents: {
            select: {
              id: true,
              name: true,
              house: true,
              avatar: true,
              rollNo: true,
              email: true,
              role: true,
            },
          },
        },
      });
      res.status(201).json({
        ...spotlight,
        taggedStudents: spotlight.taggedStudents.map(formatPublicStudent),
      });
    } catch (error: any) {
      if (error?.name === "ZodError" || error?.issues) {
        res.status(400).json({
          error:
            error.issues?.[0]?.message ||
            "Invalid spotlight payload",
        });
        return;
      }
      res.status(500).json({ error: "Failed to create spotlight" });
    }
  }
);

router.delete(
  "/:id",
  requireAuth,
  requirePermission("spotlights:manage"),
  async (req: Request, res: Response) => {
    try {
      await prisma.spotlight.delete({ where: { id: req.params.id as string } });
      res.json({ success: true });
    } catch (error: any) {
      if (error?.code === "P2025") {
        res.status(404).json({ error: "Spotlight not found" });
        return;
      }
      res.status(500).json({ error: "Failed to delete spotlight" });
    }
  }
);

export default router;
