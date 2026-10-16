import type { Skill, SkillType } from "@super-world/shared";
import { SKILL_XP_BASE, SKILL_XP_EXPONENT, SKILL_MAX_LEVEL } from "@super-world/shared";

export function getXpForLevel(level: number): number {
  return Math.floor(SKILL_XP_BASE * Math.pow(level, SKILL_XP_EXPONENT));
}

/** Grant XP to a skill. Returns true if leveled up. */
export function grantXP(skill: Skill, amount: number): boolean {
  if (skill.level >= SKILL_MAX_LEVEL) return false;

  skill.currentXp += amount;
  let leveledUp = false;

  while (skill.currentXp >= skill.xpToNextLevel && skill.level < SKILL_MAX_LEVEL) {
    skill.currentXp -= skill.xpToNextLevel;
    skill.level++;
    skill.xpToNextLevel = getXpForLevel(skill.level + 1);
    leveledUp = true;
  }

  if (skill.level >= SKILL_MAX_LEVEL) {
    skill.currentXp = 0;
  }

  return leveledUp;
}

export function checkLevelUp(skill: Skill): boolean {
  return skill.currentXp >= skill.xpToNextLevel && skill.level < SKILL_MAX_LEVEL;
}

export function createSkill(type: SkillType): Skill {
  return {
    type,
    level: 1,
    currentXp: 0,
    xpToNextLevel: getXpForLevel(2),
  };
}
