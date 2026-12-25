/** 四大阵营：魏、蜀、吴、群雄 */
export type Faction = 'wei' | 'shu' | 'wu' | 'qun';

/** 主角可选四大初始职业流派 */
export type HeroClassId = 'warrior' | 'strategist' | 'healer' | 'ranger';

/** 五档角色与装备品质：凡品(白) -> 良品(绿) -> 名将(蓝) -> 无双(紫) -> 神品(金) */
export type QualityTier = 'common' | 'fine' | 'rare' | 'epic' | 'legendary';

/** 技能四重境界：1=入门 2=精通 3=大成 4=化境 */
export type SkillMasteryTier = 1 | 2 | 3 | 4;

export interface SkillMasteryRecord {
  tier: SkillMasteryTier;
  /** 当前境界已积累的实战/研习熟练度 */
  proficiency: number;
}

/** 角色晋升【无双(紫)】解锁的专属被动天赋 */
export interface PassiveTalentDef {
  id: string;
  name: string;
  unlockQuality: 'epic';
  description: string;
  sacrificeSelfCostReduce?: number;
  lowHpDamageReduce?: number;
  interruptTeamMpRestore?: number;
  magicDamageBonus?: number;
  overhealShieldRatio?: number;
  speedBonusPercent?: number;
  basicFollowUpChance?: number;
  defBonusPercent?: number;
  teamAoeDamageReduce?: number;
  debuffedTargetDamageBonus?: number;
}

/** 通用战斗模式：主线关卡 / 过关斩将爬塔 / 未来演武 PK */
export type BattleMode = 'stage' | 'tower' | 'pvp';

export interface BattleModeConfig {
  mode: BattleMode;
  battleTitle: string;
  stageId: string;
  allowCapture: boolean;
  allowItems: boolean;
  towerFloor?: number;
}

/** 玩家江湖性格声望（由多分支剧情选项累积，影响隐藏支线与后续结局） */
export interface PlayerReputation {
  /** 仁义 */
  benevolence: number;
  /** 威望 */
  prestige: number;
  /** 智谋 */
  wisdom: number;
}

/** 过关斩将爬塔持久化进度 */
export interface TowerProgress {
  highestFloor: number;
  claimedMilestones: number[];
}

/** 预留坐骑扩展模型（接入 StatModifierPipeline 即插即用） */
export interface MountDef {
  id: string;
  name: string;
  quality: QualityTier;
  statBonus: Partial<BaseStats>;
  description: string;
}

/** 角色五槽位装备：武器、头饰、衣服、护腕、鞋子 */
export type EquipSlot = 'weapon' | 'helmet' | 'armor' | 'bracer' | 'boots';

/** 状态效果类型 */
export type StatusType =
  | 'stun' // 眩晕：跳过本回合行动，打断任意蓄力
  | 'silence' // 沉默：禁止施放绝技/法术，打断法术/绝技蓄力
  | 'imprison' // 画地成牢：强力禁锢并封锁绝技，附带易伤，打断任意蓄力
  | 'burn' // 灼烧：回合开始按比例/固定火伤扣血
  | 'defenseDown' // 破防：受到伤害提升 30%
  | 'attackUp' // 鼓舞：攻击力提升 25%
  | 'shield'; // 护盾：吸收一定伤害

/** 技能目标范围 */
export type SkillTargetType =
  | 'single_enemy'
  | 'all_enemies'
  | 'single_ally'
  | 'all_allies'
  | 'self';

/** 技能分类 */
export type SkillKind = 'basic' | 'physical' | 'magic' | 'heal' | 'control' | 'sacrifice';

/** 技能特效标识（供 Phaser VFX 模块映射演出） */
export type SkillVfxId =
  | 'slash'
  | 'twin_strike'
  | 'blood_sacrifice'
  | 'fire_storm'
  | 'earth_prison'
  | 'silence_seal'
  | 'thunder_stun'
  | 'heal_light'
  | 'heal_wave'
  | 'shield_aura'
  | 'boss_cleave'
  | 'boss_inferno'
  | 'capture_seal';

/** Q版外观配置（用于高分程序化纹理生成；后续替换为精灵表只需保持 textureKey 一致） */
export interface ChibiAppearance {
  textureKey: string;
  bodyColor: string;
  capeColor: string;
  accentColor: string;
  headgear: 'helmet' | 'scholar' | 'taoist' | 'bandit_mask' | 'headband' | 'straw_hat' | 'boss_horns' | 'crown';
  weapon: 'spear' | 'fan' | 'gourd' | 'daggers' | 'blade' | 'staff' | 'halberd';
  scale?: number;
}

export interface StatusEffect {
  type: StatusType;
  remainingTurns: number;
  /** 灼烧每回合伤害 / 护盾吸收值 */
  value?: number;
  sourceId?: string;
  /** 本回合行动新施加给自身的增益，行动结束时不立即扣减首回合持续时间 */
  freshThisTurn?: boolean;
}

export interface SkillEffectConfig {
  /** 附加状态类型 */
  status: StatusType;
  /** 持续回合数 */
  duration: number;
  /** 基础命中概率（0~1） */
  chance: number;
  /** 状态附加值（如灼烧单回合威力倍率或护盾倍率） */
  valueScale?: number;
}

export interface SkillDef {
  id: string;
  name: string;
  kind: SkillKind;
  faction?: Faction;
  mpCost: number;
  cooldown: number;
  targetType: SkillTargetType;
  /** 伤害/治疗攻击力倍率 */
  power: number;
  /** 连击段数（如绿林盗贼双匕首连击） */
  hits?: number;
  /** 舍命一击：目标最大生命百分比伤害（普通目标） */
  targetMaxHpPercent?: number;
  /** 舍命一击：对 BOSS 生效的最大生命百分比伤害 */
  bossMaxHpPercent?: number;
  /** 舍命一击：自身扣除的最大生命百分比（保底留 1 HP） */
  selfMaxHpCostPercent?: number;
  /** 附加状态列表 */
  effects?: SkillEffectConfig[];
  /** 可打断 BOSS 蓄力大招的标签说明 */
  interruptTags?: Array<'physical' | 'magic' | 'any'>;
  /** 化境质变等附带的施放后额外回蓝 */
  bonusMpRestore?: number;
  vfx: SkillVfxId;
  description: string;
}

export interface BaseStats {
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  spd: number;
}

export interface HeroClassDef {
  id: HeroClassId;
  name: string;
  title: string;
  faction: Faction;
  summary: string;
  recommendedRole: string;
  baseStats: BaseStats;
  growthPerLevel: BaseStats;
  starterSkillIds: string[];
  appearance: ChibiAppearance;
}

/** BOSS 蓄力大招脚本 */
export interface BossChargeSkillDef {
  skillId: string;
  name: string;
  /** 蓄力类型：决定哪些控制能打断 */
  chargeKind: 'physical' | 'magic';
  /** 蓄力所需回合（通常为 1，意味着本回合预警、下回合爆发） */
  chargeTurns: number;
  /** 触发周期（每 N 回合触发一次蓄力） */
  intervalTurns: number;
  /** 可打断它的控制状态列表 */
  interruptibleBy: StatusType[];
  /** 面向玩家的清晰预警提示 */
  warningText: string;
}

export interface UnitTemplate {
  id: string;
  name: string;
  title: string;
  faction: Faction;
  /** 招降/初始默认品质 */
  defaultQuality?: QualityTier;
  isBoss?: boolean;
  isElite?: boolean;
  /** 是否允许在战斗中招降 */
  capturable: boolean;
  /** 基础招降难度系数（越大越容易，默认 0.45） */
  captureBaseRate?: number;
  baseStats: BaseStats;
  growthPerLevel: BaseStats;
  skillIds: string[];
  appearance: ChibiAppearance;
  bossChargeSkills?: BossChargeSkillDef[];
  lore: string;
}

/** 单个装备槽位的强化等级（0~10）与精炼词条（换更强装备时自动免费继承） */
export interface EquipSlotEnhancement {
  level: number;
  affixId?: string;
}

/** 玩家拥有的角色/随从持久化实例 */
export interface RosterUnit {
  uid: string;
  templateId: string;
  name: string;
  title: string;
  faction: Faction;
  isHero: boolean;
  heroClassId?: HeroClassId;
  /** 角色品质（可通过洗髓丹升品，影响全局属性倍率） */
  quality: QualityTier;
  /** 同名合魄星级（0~5 星，每星永久提升属性成长） */
  star?: number;
  /** 洗髓失败积累的保底灵气值（0~100，满 100 下次必定升品成功） */
  refinementLuck: number;
  level: number;
  exp: number;
  maxExp: number;
  hp: number;
  mp: number;
  baseStats: BaseStats;
  growthPerLevel: BaseStats;
  skillIds: string[];
  /** 每个技能的境界与熟练度：skillId -> { tier, proficiency } */
  skillMastery?: Record<string, SkillMasteryRecord>;
  /** 五槽位装备映射（武器/头饰/衣服/护腕/鞋子） */
  equipment: Partial<Record<EquipSlot, string>>;
  /** 五槽位强化等级与精炼词条（换装备不丢失） */
  slotEnhancements?: Partial<Record<EquipSlot, EquipSlotEnhancement>>;
  /** 野外招降随机觉醒的先天特性 ID（珍品 / 奇才 / 天命奇才） */
  innateTraitId?: string;
  /** 预留坐骑槽位 ID */
  mountId?: string;
  /** @deprecated 保留兼容旧存档迁移 */
  weaponId?: string;
  /** @deprecated 保留兼容旧存档迁移 */
  armorId?: string;
  appearance: ChibiAppearance;
  /** 来源标签（如“师父赠予”、“战阵招降”） */
  originTag?: string;
}

/** 战场内的实时单位状态 */
export interface BattleUnit {
  uid: string;
  templateId: string;
  name: string;
  title: string;
  faction: Faction;
  quality: QualityTier;
  /** 随从觉醒的先天特性 ID（供战斗内每回合回气等特效读取） */
  innateTraitId?: string;
  side: 'ally' | 'enemy';
  slotIndex: number;
  isHero: boolean;
  heroClassId?: HeroClassId;
  isBoss: boolean;
  isElite: boolean;
  capturable: boolean;
  captureBaseRate: number;
  level: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  def: number;
  spd: number;
  alive: boolean;
  captured?: boolean;
  skillIds: string[];
  /** 战场内每个技能对应的境界（1=入门 2=精通 3=大成 4=化境） */
  skillMastery?: Record<string, SkillMasteryTier>;
  cooldowns: Record<string, number>;
  statuses: StatusEffect[];
  /** BOSS 专属控制韧性：被控打断后获得短暂减免，避免无脑永控 */
  controlResilience: number;
  /** BOSS 当前已行动回合计数 */
  bossTurnCount: number;
  /** BOSS 当前蓄力大招状态 */
  charging?: {
    skillId: string;
    name: string;
    chargeKind: 'physical' | 'magic';
    remainingTurns: number;
    interruptibleBy: StatusType[];
    warningText: string;
  };
  bossChargeSkills?: BossChargeSkillDef[];
  appearance: ChibiAppearance;
}

export type BattlePhase = 'player_input' | 'enemy_turn' | 'victory' | 'defeat';

export interface BattleReward {
  gold: number;
  exp: number;
  items: Array<{ itemId: string; quantity: number }>;
  capturedUnits: Array<{ templateId: string; name: string; level: number }>;
}

export interface BattleState {
  battleId: string;
  /** 战斗模式：主线关卡 / 爬塔试炼 / 演武 PK */
  mode: BattleMode;
  allowCapture: boolean;
  allowItems: boolean;
  towerFloor?: number;
  stageId: string;
  stageName: string;
  round: number;
  phase: BattlePhase;
  /** 本回合按速度排好的行动队列（存放 uid） */
  turnOrder: string[];
  turnCursor: number;
  activeUnitId: string | null;
  units: BattleUnit[];
  /** 战斗内同步消耗的道具库存镜像 */
  inventory: Record<string, number>;
  logs: string[];
  reward?: BattleReward;
  /** 本场招降成功的模板列表 */
  capturedTemplates: Array<{ templateId: string; level: number; name: string }>;
  /** 本场我方各单位释放主动技能的次数统计，战后自动转化为技能熟练度 */
  skillUsageCounts: Record<string, Record<string, number>>;
  /** 本场战斗已使用的元宝原地复活次数（每场上限 2 次） */
  reviveCount?: number;
}

export type BattleCommand =
  | { type: 'skill'; actorId: string; skillId: string; targetId?: string }
  | { type: 'item'; actorId: string; itemId: string; targetId?: string }
  | { type: 'capture'; actorId: string; targetId: string; itemId?: string }
  | { type: 'defend'; actorId: string };

/** 确定性战报事件（供 Phaser 播放 Q 版动画与特效、UI 渲染战报） */
export type BattleEvent =
  | { type: 'round_start'; round: number }
  | { type: 'turn_start'; actorId: string; actorName: string; side: 'ally' | 'enemy' }
  | { type: 'turn_skipped'; actorId: string; reason: 'stun' | 'imprison'; message: string }
  | { type: 'skill_cast'; actorId: string; skillId: string; skillName: string; vfx: SkillVfxId; targetIds: string[] }
  | { type: 'damage'; actorId: string; targetId: string; amount: number; isPercent?: boolean; isCrit?: boolean; killed?: boolean }
  | { type: 'self_damage'; actorId: string; amount: number; reason: string }
  | { type: 'heal'; actorId: string; targetId: string; amount: number }
  | { type: 'status_applied'; targetId: string; status: StatusType; duration: number; resisted?: boolean }
  | { type: 'status_tick'; targetId: string; status: StatusType; amount: number; killed?: boolean }
  | { type: 'boss_charge_start'; actorId: string; skillName: string; warningText: string; interruptibleBy: StatusType[] }
  | { type: 'boss_interrupted'; actorId: string; byActorId: string; status: StatusType; skillName: string }
  | { type: 'item_used'; actorId: string; targetId: string; itemId: string; itemName: string; healHp?: number; healMp?: number; revived?: boolean; cleansed?: boolean }
  | { type: 'capture_attempt'; actorId: string; targetId: string; chance: number; success: boolean; targetName: string }
  | { type: 'defend'; actorId: string }
  | { type: 'battle_end'; outcome: 'victory' | 'defeat'; reward?: BattleReward }
  | { type: 'log'; text: string };

/** 道具分类 */
export type ItemCategory =
  | 'consumable'
  | 'talisman'
  | 'skill_book'
  | 'material'
  | 'weapon'
  | 'helmet'
  | 'armor'
  | 'bracer'
  | 'boots';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  /** 装备/稀有材料品质色 */
  quality?: QualityTier;
  /** 若为装备，对应的 5 槽位之一 */
  equipSlot?: EquipSlot;
  price: number;
  description: string;
  healHp?: number;
  /** 按目标最大生命百分比回复（与固定 healHp 取较大值，防止后期大血量药效贬值） */
  healHpPercent?: number;
  healMp?: number;
  /** 按目标最大真气百分比回复（与固定 healMp 取较大值） */
  healMpPercent?: number;
  /** 是否作用于我方全体存活角色 */
  targetAllAllies?: boolean;
  /** 是否同步净化灼烧/破防/沉默等负面状态 */
  cleanseDebuffs?: boolean;
  revive?: boolean;
  /** 招降符成功率加成 */
  captureBonus?: number;
  /** 技能书对应技能 ID */
  teachesSkillId?: string;
  /** 装备属性加成 */
  statBonus?: Partial<BaseStats>;
}

/** 集市防骗告警结果 */
export interface FraudAlert {
  level: 'safe' | 'warning' | 'danger';
  declaredQuantity?: number;
  actualQuantity: number;
  unitPrice: number;
  referenceUnitPrice: number;
  reasons: string[];
}

/** 集市摊位 */
export interface MarketListing {
  id: string;
  sellerName: string;
  /** 摊位标题（黑心商人可能故意虚标数量！） */
  title: string;
  itemId: string;
  /** 真实上架数量 */
  quantity: number;
  /** 摊位总价（铜钱） */
  totalPrice: number;
  /** 是否为“黑心摊主钱多宝”青春致敬彩蛋摊位 */
  isScamEasterEgg?: boolean;
  sold?: boolean;
  exposed?: boolean;
}

export interface MentorLetter {
  id: string;
  title: string;
  sender: string;
  /** 解锁条件标签 */
  unlockCondition: string;
  body: string[];
  tacticalTip?: string;
  giftGold?: number;
  giftItems?: Array<{ itemId: string; quantity: number }>;
}

export interface StoryDialogueLine {
  speaker: string;
  speakerTitle?: string;
  avatarKey?: string;
  side?: 'left' | 'right' | 'center';
  text: string;
}

export interface StoryChoiceOption {
  id: string;
  label: string;
  subtitle: string;
  /** 抉择后的简短收尾台词 */
  epilogueText: string;
  reputationDelta?: Partial<PlayerReputation>;
  rewardGold?: number;
  rewardItems?: Array<{ itemId: string; quantity: number }>;
  rewardTitle?: string;
}

export interface StoryChoiceDef {
  /** 写入 GameState.flags.storyChoices 的键名 */
  choiceKey: string;
  prompt: string;
  options: StoryChoiceOption[];
}

export interface StorySceneDef {
  id: string;
  title: string;
  chapterLabel: string;
  /** 16:9 过场 CG 插画路径（位于 public/assets/cg/） */
  backdropImage?: string;
  lines: StoryDialogueLine[];
  /** 可选剧情分支抉择（在台词末尾触发，记录性格声望与差异奖励） */
  choice?: StoryChoiceDef;
}

/** 三国九章大地图城池区域 ID（一至九章完整打通直抵九天玄女终章） */
export type RegionId =
  | 'heifeng'
  | 'xiaopei'
  | 'hulao'
  | 'xuchang'
  | 'guandu'
  | 'chibi'
  | 'jingxiang'
  | 'wuzhang'
  | 'jiutian';

export interface RegionDef {
  id: RegionId;
  order: number;
  name: string;
  subtitle: string;
  levelRange: string;
  description: string;
  /** 古风 SVG 大地图卷轴上的百分比坐标（0~100） */
  mapX: number;
  mapY: number;
  /** 解锁所需前置通关关卡 ID（黑风山默认解锁） */
  unlockRequiresStageId?: string;
  /** 城池特色特产/掉落说明 */
  specialty: string;
}

/** 支线任务目标类型 */
export type QuestGoalType =
  | 'clear_stage_count' // 通关指定关卡达到次数（剿匪悬赏）
  | 'clear_region_boss' // 击败指定城池守关 BOSS
  | 'capture_count' // 累计招降随从数量
  | 'refine_count' // 累计执行或成功洗髓次数
  | 'expose_scam'; // 集市揭穿黑心摊主彩蛋

export interface SideQuestDef {
  id: string;
  regionId: RegionId;
  title: string;
  giver: string;
  description: string;
  goalType: QuestGoalType;
  /** 当 goalType === 'clear_stage_count' 或 'clear_region_boss' 时的目标关卡 ID */
  targetStageId?: string;
  targetCount: number;
  rewardGold: number;
  rewardItems: Array<{ itemId: string; quantity: number }>;
  rewardTitle?: string;
}

/** 玩家支线与奇遇进度追踪统计 */
export interface QuestProgressStats {
  /** 每个关卡的累计胜利次数：stageId -> count */
  stageClearCounts: Record<string, number>;
  /** 每个关卡的累计战败次数：stageId -> count（用于触发城郊落败奇遇等） */
  stageDefeatCounts: Record<string, number>;
  /** 累计战阵招降成功次数 */
  totalCaptures: number;
  /** 累计洗髓升品成功次数 */
  totalRefineUpgrades: number;
}

export interface StageEnemySpawn {
  templateId: string;
  level: number;
}

export interface StageDef {
  id: string;
  regionId: RegionId;
  chapter: number;
  order: number;
  name: string;
  subtitle: string;
  recommendedLevel: number;
  isBossStage?: boolean;
  isRepeatable?: boolean;
  description: string;
  tacticalHint?: string;
  enemies: StageEnemySpawn[];
  rewardGold: number;
  rewardExp: number;
  dropItems?: Array<{ itemId: string; quantity: number; chance: number }>;
  /** 首次挑战本关前触发的战前对峙或中段抉择奇遇剧情 ID */
  preStoryId?: string;
  /** 首次通关触发的剧情场景 ID */
  postStoryId?: string;
}

/** 随机云游商人的单条限量打折货品 */
export interface WanderingMerchantOffer {
  offerId: string;
  itemId: string;
  unitPrice: number;
  originalUnitPrice: number;
  stock: number;
}

/** 当前在某座城池限时停留的随机云游奇遇商人 */
export interface WanderingMerchantState {
  id: string;
  name: string;
  title: string;
  greeting: string;
  regionId: RegionId;
  /** 剩余停留战斗场数，归零后离开 */
  remainingBattles: number;
  offers: WanderingMerchantOffer[];
}

/** 玩家完整存档结构 */
export interface GameState {
  version: number;
  createdAt: number;
  updatedAt: number;
  playerName: string;
  heroClassId: HeroClassId;
  gold: number;
  /** 第二稀有货币【元宝】（首通/支线/爬塔/图鉴免费产出，用于原地复活、天命十连抽、洗特性与洗词条） */
  yuanbao: number;
  /** 天命抽奖距离保底金色天命的累计抽数（0~29） */
  gachaPity?: number;
  /** 当前编入出战队的 uid（最多 4 人，主角始终在队中） */
  partyIds: string[];
  /** 所有已拥有角色（主角 + 随从，含驿馆寄存） */
  roster: RosterUnit[];
  /** 道具背包：itemId -> quantity */
  inventory: Record<string, number>;
  /** 当前所在大地图城池区域 */
  currentRegionId: RegionId;
  /** 已通关关卡 ID 列表 */
  clearedStageIds: string[];
  /** 已领取奖励的支线任务 ID 列表 */
  completedQuestIds: string[];
  /** 支线与奇遇自动追踪计数 */
  questStats: QuestProgressStats;
  /** 江湖性格声望（仁义 / 威望 / 智谋） */
  reputation: PlayerReputation;
  /** 过关斩将爬塔进度 */
  tower: TowerProgress;
  /** 剧情标记 */
  flags: {
    prologueCompleted: boolean;
    mentorAdopted: boolean;
    /** 新手村隐藏奇遇《陌路赠贼》是否已触发 */
    strangerGiftTriggered: boolean;
    scamMerchantExposed: boolean;
    chapterOneCleared: boolean;
    /** 多分支剧情选择记录：choiceKey -> optionId */
    storyChoices: Record<string, string>;
    /** 已阅览过的战前/奇遇剧情 ID（防止反复刷图时重复弹出） */
    seenStoryIds?: string[];
  };
  /** 玩家解锁的称号列表 */
  titles: string[];
  /** 已读/已领奖的师父书信 ID */
  claimedLetterIds: string[];
  /** 当前市场刷新出的摊位列表 */
  marketListings: MarketListing[];
  /** 市场刷新次数（用于动态变化） */
  marketRefreshCount: number;
  /** 当前随机刷出的云游奇遇商人（为 null 表示暂未偶遇） */
  wanderingMerchant?: WanderingMerchantState | null;
  /** 尚未完成抉择/阅读的待处理首通剧情 ID（持久化防刷新丢失分支奖励） */
  pendingStoryId?: string | null;
  /** 【群雄名将谱】已点亮收服过的随从模板 ID 列表（遣散后依然永久保留图鉴加成） */
  unlockedCodexIds?: string[];
  /** 尚未处理的随机江湖微奇遇 ID */
  pendingEncounterId?: string | null;
  /** 当前积累的免费主动游历江湖次数（胜仗累积，上限 3 次） */
  encounterCharges?: number;
  /** 最近触发过的奇遇 ID 历史（用于避重保鲜） */
  recentEncounterIds?: string[];
}
