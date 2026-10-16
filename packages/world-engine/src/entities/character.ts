import type {
  TileCoord,
  TeamColor,
  CharacterStats,
  Skill,
  SkillType,
  Inventory,
} from "@super-world/shared";

const ALL_SKILL_TYPES: SkillType[] = [
  "woodcutting",
  "mining",
  "farming",
  "cooking",
  "smithing",
  "combat",
  "building",
  "trading",
  "exploration",
  "magic",
];

export class Character {
  readonly id: string;
  name: string;
  position: TileCoord;
  stats: CharacterStats;
  skills: Map<SkillType, Skill>;
  inventory: Inventory;
  plotId: string | null;
  agentProfileId: string | null;
  teamColor: TeamColor;

  // Movement
  currentPath: TileCoord[];
  pathIndex: number;

  // State
  alive: boolean;
  spriteId: string;
  animationState: string;

  constructor(
    id: string,
    name: string,
    position: TileCoord,
    teamColor: TeamColor = "blue",
  ) {
    this.id = id;
    this.name = name;
    this.position = { col: position.col, row: position.row };
    this.teamColor = teamColor;
    this.stats = this.initDefaultStats();
    this.skills = this.initDefaultSkills();
    this.inventory = this.initDefaultInventory();
    this.plotId = null;
    this.agentProfileId = null;
    this.currentPath = [];
    this.pathIndex = 0;
    this.alive = true;
    this.spriteId = "Blue/Warrior";
    this.animationState = "idle";
  }

  hasPath(): boolean {
    return this.pathIndex < this.currentPath.length;
  }

  getNextPathTile(): TileCoord | null {
    if (this.pathIndex >= this.currentPath.length) return null;
    return this.currentPath[this.pathIndex];
  }

  advancePath(): void {
    if (this.pathIndex < this.currentPath.length) {
      this.pathIndex++;
    }
  }

  clearPath(): void {
    this.currentPath = [];
    this.pathIndex = 0;
  }

  setPath(path: TileCoord[]): void {
    this.currentPath = path;
    // Skip the first tile (current position) if path includes it
    this.pathIndex = path.length > 0 ? 1 : 0;
  }

  getSkillLevel(type: SkillType): number {
    const skill = this.skills.get(type);
    return skill ? skill.level : 0;
  }

  initDefaultStats(): CharacterStats {
    return {
      maxHp: 100,
      currentHp: 100,
      attack: 10,
      defense: 5,
      speed: 1,
      gatherRate: 1.0,
      craftRate: 1.0,
      buildRate: 1.0,
    };
  }

  initDefaultSkills(): Map<SkillType, Skill> {
    const skills = new Map<SkillType, Skill>();
    for (const type of ALL_SKILL_TYPES) {
      skills.set(type, {
        type,
        level: 1,
        currentXp: 0,
        xpToNextLevel: 100,
      });
    }
    return skills;
  }

  initDefaultInventory(): Inventory {
    return {
      slots: [],
      maxSlots: 20,
    };
  }
}
