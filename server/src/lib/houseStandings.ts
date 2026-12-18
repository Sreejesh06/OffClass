import { House } from "@prisma/client";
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
  points: number;
  rawPoints: number;
  memberCount: number;
  activeMemberCount: number;
  avgPointsPerMember: number;
  multiplier: number;
}

export interface FairHouseStandingsResult {
  totalStudents: number;
  avgHouseSize: number;
  method: "roster_proportional";
  standings: FairHouseStanding[];
}

/**
 * Normalizes house point totals proportionally to each house's student headcount.
 *
 * A smaller house (e.g. Purple with 21 members) receives a higher multiplier than a larger
 * house (e.g. Blue with 74 members) so equal per-student effort produces the exact same
 * Cup score across all four houses. A 25% anti-outlier floor prevents a 1-student house
 * from skewing early-term standings right after signup opens.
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
      byHouse.set(stat.house, {
        house: stat.house,
        memberCount: Math.max(0, Number(stat.memberCount) || 0),
        activeMemberCount: Math.max(0, Number(stat.activeMemberCount) || 0),
        rawPoints: Math.max(0, Number(stat.rawPoints) || 0),
      });
    }
  }

  const allHouses = ALL_HOUSES.map((h) => byHouse.get(h)!);
  const populated = allHouses.filter((h) => h.memberCount > 0);
  const totalStudents = populated.reduce((sum, h) => sum + h.memberCount, 0);
  const avgHouseSize = populated.length > 0 ? totalStudents / populated.length : 0;
  const minEffectiveSize = Math.max(1, Math.floor(avgHouseSize * 0.25));

  const standings: FairHouseStanding[] = allHouses.map((h) => {
    if (h.memberCount === 0 || avgHouseSize === 0) {
      return {
        house: h.house,
        name: HOUSE_DISPLAY_NAME[h.house],
        points: 0,
        rawPoints: h.rawPoints,
        memberCount: h.memberCount,
        activeMemberCount: h.activeMemberCount,
        avgPointsPerMember: 0,
        multiplier: 1,
      };
    }

    const effectiveSize = Math.max(h.memberCount, minEffectiveSize);
    const rawMultiplier = avgHouseSize / effectiveSize;
    const normalizedPoints = Math.round(h.rawPoints * rawMultiplier);
    const avgPointsPerMember = Math.round((h.rawPoints / h.memberCount) * 10) / 10;

    return {
      house: h.house,
      name: HOUSE_DISPLAY_NAME[h.house],
      points: normalizedPoints,
      rawPoints: h.rawPoints,
      memberCount: h.memberCount,
      activeMemberCount: h.activeMemberCount,
      avgPointsPerMember,
      multiplier: Math.round(rawMultiplier * 100) / 100,
    };
  });

  standings.sort(
    (a, b) =>
      b.points - a.points ||
      b.avgPointsPerMember - a.avgPointsPerMember ||
      b.rawPoints - a.rawPoints
  );

  return {
    totalStudents,
    avgHouseSize: Math.round(avgHouseSize * 100) / 100,
    method: "roster_proportional",
    standings,
  };
}

/**
 * Fetches live student counts and point totals per house in a single SQL aggregate,
 * then returns roster-normalized standings.
 */
export async function getFairHouseStandings(): Promise<FairHouseStandingsResult> {
  const rows = await prisma.$queryRaw<
    Array<{
      house: string;
      memberCount: number;
      activeMemberCount: number;
      rawPoints: number;
    }>
  >`
    SELECT
      house::text AS house,
      COUNT(*)::int AS "memberCount",
      COUNT(*) FILTER (WHERE points > 0)::int AS "activeMemberCount",
      COALESCE(SUM(points), 0)::int AS "rawPoints"
    FROM "User"
    WHERE role = 'STUDENT'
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
