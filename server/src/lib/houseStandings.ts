import { House } from "@prisma/client";
import { deriveStudentBatch, type YearOfStudyFilter } from "shared";
import { prisma } from "./db.js";

const ALL_HOUSES: readonly House[] = ["RED", "BLUE", "GREEN", "PURPLE"];

const HOUSE_DISPLAY_NAME: Record<House, "Red" | "Blue" | "Green" | "Purple"> = {
  RED: "Red",
  BLUE: "Blue",
  GREEN: "Green",
  PURPLE: "Purple",
};

export interface RawHouseRosterStat {
  house: House;
  memberCount: number;
  activeMemberCount: number;
  rawPoints: number;
}

export interface FairHouseStanding {
  house: House;
  name: "Red" | "Blue" | "Green" | "Purple";
  rank: number;
  isTied: boolean;
  points: number;
  rawPoints: number;
  memberCount: number;
  activeMemberCount: number;
  participationRate: number;
  avgPointsPerMember: number;
  multiplier: number;
}

export interface FairHouseStandingsResult {
  totalStudents: number;
  populatedHouses: number;
  avgHouseSize: number;
  method: "roster_proportional";
  bestHouse: FairHouseStanding | null;
  standings: FairHouseStanding[];
}

interface InternalStanding extends FairHouseStanding {
  exactAvg: number;
  exactParticipation: number;
}

function samePerformance(
  a: InternalStanding,
  b: InternalStanding,
  hasAnyPoints: boolean
): boolean {
  if (!hasAnyPoints) {
    return true;
  }
  return (
    a.points === b.points &&
    Math.abs(a.exactAvg - b.exactAvg) < 1e-9 &&
    Math.abs(a.exactParticipation - b.exactParticipation) < 1e-9 &&
    (a.memberCount > 0) === (b.memberCount > 0)
  );
}

/**
 * Normalizes house point totals proportionally to each house's exact student headcount.
 *
 * A smaller house (for example Purple with 2 members) receives a higher multiplier than a larger
 * house (for example Blue with 27 members) so equal per-student effort produces the exact same
 * Cup score across all four houses, with no artificial headcount floor penalizing small houses.
 * Ties in per-student average are broken by participation rate (share of members with > 0 points).
 */
export function calculateFairHouseStandings(
  stats: RawHouseRosterStat[]
): FairHouseStandingsResult {
  const byHouse = new Map<House, RawHouseRosterStat>();
  for (const house of ALL_HOUSES) {
    byHouse.set(house, {
      house,
      memberCount: 0,
      activeMemberCount: 0,
      rawPoints: 0,
    });
  }

  for (const stat of stats) {
    if (ALL_HOUSES.includes(stat.house)) {
      const memberCount = Math.max(0, Math.floor(Number(stat.memberCount) || 0));
      const activeMemberCount = Math.min(
        memberCount,
        Math.max(0, Math.floor(Number(stat.activeMemberCount) || 0))
      );
      const rawPoints = Math.max(0, Number(stat.rawPoints) || 0);
      byHouse.set(stat.house, {
        house: stat.house,
        memberCount,
        activeMemberCount,
        rawPoints,
      });
    }
  }

  const allHouses = ALL_HOUSES.map((h) => byHouse.get(h)!);
  const populated = allHouses.filter((h) => h.memberCount > 0);
  const populatedHouses = populated.length;
  const totalStudents = populated.reduce((sum, h) => sum + h.memberCount, 0);
  const avgHouseSize = populatedHouses > 0 ? totalStudents / populatedHouses : 0;

  const computed: InternalStanding[] = allHouses.map((h) => {
    if (h.memberCount === 0 || avgHouseSize === 0) {
      return {
        house: h.house,
        name: HOUSE_DISPLAY_NAME[h.house],
        rank: 1,
        isTied: false,
        points: 0,
        rawPoints: h.rawPoints,
        memberCount: h.memberCount,
        activeMemberCount: h.activeMemberCount,
        participationRate: 0,
        avgPointsPerMember: 0,
        multiplier: 1,
        exactAvg: 0,
        exactParticipation: 0,
      };
    }

    const exactAvg = h.rawPoints / h.memberCount;
    const exactParticipation = h.activeMemberCount / h.memberCount;
    const rawMultiplier = avgHouseSize / h.memberCount;
    const points = Math.round((h.rawPoints * avgHouseSize) / h.memberCount);
    const avgPointsPerMember = Math.round(exactAvg * 10) / 10;
    const participationRate = Math.round(exactParticipation * 1000) / 10;

    return {
      house: h.house,
      name: HOUSE_DISPLAY_NAME[h.house],
      rank: 1,
      isTied: false,
      points,
      rawPoints: h.rawPoints,
      memberCount: h.memberCount,
      activeMemberCount: h.activeMemberCount,
      participationRate,
      avgPointsPerMember,
      multiplier: Math.round(rawMultiplier * 100) / 100,
      exactAvg,
      exactParticipation,
    };
  });

  const hasAnyPoints = computed.some((h) => h.rawPoints > 0);

  computed.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (Math.abs(b.exactAvg - a.exactAvg) >= 1e-9) return b.exactAvg - a.exactAvg;
    if (Math.abs(b.exactParticipation - a.exactParticipation) >= 1e-9) {
      return b.exactParticipation - a.exactParticipation;
    }
    const popDiff = (b.memberCount > 0 ? 1 : 0) - (a.memberCount > 0 ? 1 : 0);
    if (popDiff !== 0) return popDiff;
    return ALL_HOUSES.indexOf(a.house) - ALL_HOUSES.indexOf(b.house);
  });

  // Assign standard competition ranks (1, 1, 3, 4) and detect ties.
  for (let i = 0; i < computed.length; i++) {
    if (!hasAnyPoints) {
      computed[i]!.rank = 1;
      computed[i]!.isTied = true;
    } else if (i === 0) {
      computed[i]!.rank = 1;
    } else if (samePerformance(computed[i]!, computed[i - 1]!, hasAnyPoints)) {
      computed[i]!.rank = computed[i - 1]!.rank;
    } else {
      computed[i]!.rank = i + 1;
    }
  }

  if (hasAnyPoints) {
    const rankCounts = new Map<number, number>();
    for (const entry of computed) {
      rankCounts.set(entry.rank, (rankCounts.get(entry.rank) ?? 0) + 1);
    }
    for (const entry of computed) {
      entry.isTied = (rankCounts.get(entry.rank) ?? 0) > 1;
    }
  }

  const standings: FairHouseStanding[] = computed.map(
    ({ exactAvg: _ea, exactParticipation: _ep, ...publicFields }) => publicFields
  );

  return {
    totalStudents,
    populatedHouses,
    avgHouseSize: Math.round(avgHouseSize * 100) / 100,
    method: "roster_proportional",
    bestHouse: hasAnyPoints ? (standings[0] ?? null) : null,
    standings,
  };
}

/**
 * Fetches live student counts and current-term earned points per house.
 *
 * Spending points on perks decrements User.points (the student's wallet balance),
 * so active current-term redemptions (PENDING or FULFILLED after the last term reset)
 * are added back here. Rejected/refunded redemptions are excluded so they are never
 * double-counted, and disciplinary deductions stay subtracted from the house score.
 */
export async function getFairHouseStandings(options?: {
  year?: YearOfStudyFilter;
}): Promise<FairHouseStandingsResult> {
  if (!options?.year) {
    const rows = await prisma.$queryRaw<
      Array<{
        house: string;
        memberCount: number;
        activeMemberCount: number;
        rawPoints: number;
      }>
    >`
      WITH last_reset AS (
        SELECT GREATEST(
          COALESCE((SELECT MAX("snapshotDate") FROM "LeaderboardSnapshot"), '1970-01-01'::timestamptz),
          COALESCE((SELECT MAX("createdAt") FROM "AuditLog" WHERE action = 'TERM_RESET'), '1970-01-01'::timestamptz)
        ) AS cutoff
      ),
      active_redemptions AS (
        SELECT
          r."userId" AS "userId",
          COALESCE(SUM(p.cost), 0)::int AS spent
        FROM "Redemption" r
        JOIN "PerkItem" p ON p.id = r."perkItemId"
        CROSS JOIN last_reset lr
        WHERE r.status::text IN ('PENDING', 'FULFILLED')
          AND r."createdAt" > lr.cutoff
        GROUP BY r."userId"
      ),
      student_earned AS (
        SELECT
          u.house::text AS house,
          GREATEST(0, u.points + COALESCE(ar.spent, 0))::int AS "earnedPoints"
        FROM "User" u
        LEFT JOIN active_redemptions ar ON ar."userId" = u.id
        WHERE u.role::text = 'STUDENT'
      )
      SELECT
        house,
        COUNT(*)::int AS "memberCount",
        COUNT(*) FILTER (WHERE "earnedPoints" > 0)::int AS "activeMemberCount",
        COALESCE(SUM("earnedPoints"), 0)::int AS "rawPoints"
      FROM student_earned
      GROUP BY house
    `;

    return calculateFairHouseStandings(
      rows.map((r) => ({
        house: r.house as House,
        memberCount: Number(r.memberCount) || 0,
        activeMemberCount: Number(r.activeMemberCount) || 0,
        rawPoints: Number(r.rawPoints) || 0,
      }))
    );
  }

  const [students, redemptionRows] = await Promise.all([
    prisma.user.findMany({
      where: { role: "STUDENT" },
      select: {
        id: true,
        house: true,
        points: true,
        rollNo: true,
        email: true,
        role: true,
      },
    }),
    prisma.$queryRaw<Array<{ userId: string; spent: number }>>`
      WITH last_reset AS (
        SELECT GREATEST(
          COALESCE((SELECT MAX("snapshotDate") FROM "LeaderboardSnapshot"), '1970-01-01'::timestamptz),
          COALESCE((SELECT MAX("createdAt") FROM "AuditLog" WHERE action = 'TERM_RESET'), '1970-01-01'::timestamptz)
        ) AS cutoff
      )
      SELECT
        r."userId" AS "userId",
        COALESCE(SUM(p.cost), 0)::int AS spent
      FROM "Redemption" r
      JOIN "PerkItem" p ON p.id = r."perkItemId"
      CROSS JOIN last_reset lr
      WHERE r.status::text IN ('PENDING', 'FULFILLED')
        AND r."createdAt" > lr.cutoff
      GROUP BY r."userId"
    `,
  ]);

  const spentByUser = new Map(
    redemptionRows.map((row) => [row.userId, Math.max(0, Number(row.spent) || 0)])
  );

  const statsByHouse = new Map<House, RawHouseRosterStat>();
  for (const house of ALL_HOUSES) {
    statsByHouse.set(house, {
      house,
      memberCount: 0,
      activeMemberCount: 0,
      rawPoints: 0,
    });
  }

  for (const student of students) {
    const batch = deriveStudentBatch({
      rollNo: student.rollNo,
      email: student.email,
      role: student.role,
    });
    if (batch.yearOfStudy !== options.year) continue;

    const bucket = statsByHouse.get(student.house)!;
    const earnedPoints = Math.max(0, student.points + (spentByUser.get(student.id) ?? 0));
    bucket.memberCount += 1;
    if (earnedPoints > 0) bucket.activeMemberCount += 1;
    bucket.rawPoints += earnedPoints;
  }

  return calculateFairHouseStandings(Array.from(statsByHouse.values()));
}
