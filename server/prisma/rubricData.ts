import { AchievementCategory } from '@prisma/client';
import { CORE_RUBRIC_DEFINITIONS } from 'shared';

const coreRows = CORE_RUBRIC_DEFINITIONS.map((def) => ({
  category: def.category as AchievementCategory,
  activityKey: def.activityKey,
  description: def.description,
  points: def.points,
  isBonus: def.isBonus ?? false,
  capPerTerm: def.capPerTerm ?? null,
}));

export const rubricData = [
  ...coreRows,

  // Google Sheets & batch-import compatibility keys (aligned to Tier 2 levels)
  { category: AchievementCategory.COMPETITION, activityKey: 'COMP_ATTEND', description: 'Sheet import: College-level competition participation', points: 20, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.COMPETITION, activityKey: 'COMP_WIN', description: 'Sheet import: College-level competition winner / podium', points: 70, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.COMPETITION, activityKey: 'COMP_NAT_ATTEND', description: 'Sheet import: National-level competition participation', points: 35, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.COMPETITION, activityKey: 'COMP_NAT_WIN', description: 'Sheet import: National-level prize bonus', points: 65, isBonus: true, capPerTerm: null },
  { category: AchievementCategory.COMPETITION, activityKey: 'COMP_IND_ATTEND', description: 'Sheet import: Industry / corporate competition participation', points: 50, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.COMPETITION, activityKey: 'COMP_IND_WIN', description: 'Sheet import: Industry / corporate prize bonus', points: 75, isBonus: true, capPerTerm: null },
  { category: AchievementCategory.COMPETITION, activityKey: 'COMP_INT_ATTEND', description: 'Sheet import: International competition participation', points: 65, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.COMPETITION, activityKey: 'COMP_INT_WIN', description: 'Sheet import: International prize bonus', points: 85, isBonus: true, capPerTerm: null },
  { category: AchievementCategory.COMPETITION, activityKey: 'COMP_HOUSE_WIN', description: 'Bonus: House or team wins a CTF', points: 25, isBonus: true, capPerTerm: null },

  // Auxiliary department lab & badge keys
  { category: AchievementCategory.SKILL_BADGES, activityKey: 'BADGE_FOUNDATION', description: 'Foundation / Explorer badge', points: 10, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.SKILL_BADGES, activityKey: 'BADGE_PRACTITIONER', description: 'Practitioner badge', points: 15, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.SKILL_BADGES, activityKey: 'BADGE_SPECIALIST', description: 'Specialist badge', points: 20, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.SKILL_BADGES, activityKey: 'BADGE_EXPERT', description: 'Expert badge', points: 30, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.SKILL_BADGES, activityKey: 'BADGE_ELITE', description: 'Elite badge', points: 40, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.CYBER_RANGE, activityKey: 'RANGE_CHALLENGE', description: 'Cyber Range challenge completed', points: 10, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.CYBER_RANGE, activityKey: 'RANGE_ADVANCED', description: 'Advanced Cyber Range scenario completed', points: 20, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.CYBER_RANGE, activityKey: 'RANGE_WINNER', description: 'Cyber Range challenge winner', points: 40, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.SOC_CSIRT, activityKey: 'SOC_TRAINING', description: 'SOC training completed', points: 10, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.SOC_CSIRT, activityKey: 'SOC_INVESTIGATION', description: 'Incident investigation completed', points: 25, isBonus: false, capPerTerm: null },
  { category: AchievementCategory.SOC_CSIRT, activityKey: 'SOC_RULE', description: 'Detection rule created and verified', points: 25, isBonus: false, capPerTerm: null },
];
