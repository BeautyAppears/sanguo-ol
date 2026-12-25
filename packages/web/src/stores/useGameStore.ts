import {
  accumulateAutoTowerRun,
  advanceEnemyTurn,
  applyBattleVictory,
  applyEncounterChoice,
  applyPartyDefeatInjury,
  applyStoryChoice,
  applyTowerVictory,
  breakthroughSkillTier,
  buyFromRegionShop,
  buyFromWanderingMerchant,
  chooseAutoBattleCommand,
  claimMentorLetterGift,
  claimSideQuestReward,
  clearPendingStory,
  completePrologueOnly,
  confirmSlotAffix,
  confirmUnitInnateTrait,
  createBattle,
  createNewGameState,
  createTowerBattle,
  dismissFollower,
  enhanceUnitEquipSlot,
  EQUIP_SLOTS,
  equipItemOnUnit,
  executeBattleCommand,
  executeGachaPull,
  exportSaveJson,
  exposeScamMerchant,
  fuseDuplicateUnit,
  getActivePartyUnits,
  getStageDef,
  hasCriticallyInjuredParty,
  importSaveJson,
  isEquipmentItem,
  ITEMS,
  learnSkillBook,
  markStorySeen,
  movePartyMember,
  purchaseMarketListing,
  recordStageDefeat,
  refineUnitQuality,
  refreshMarket,
  restAtTavern,
  reviveBattlePartyInPlace,
  rollSlotAffixPreview,
  rollUnitInnateTraitPreview,
  sellInventoryItem,
  spendYuanbaoForBattleRevive,
  studySkillWithMaterial,
  swapPartySlots,
  switchCurrentRegion,
  togglePartyMember,
  triggerManualEncounter,
  unequipSlotFromUnit,
  type AutoTowerRunSummary,
  type BattleCommand,
  type BattleState,
  type EquipSlot,
  type GachaRewardItem,
  type GameState,
  type HeroClassId,
  type PlayerReputation,
  type RegionId,
  type SaveSlotSummary,
} from '@sanguo/core';
import { create } from 'zustand';
import { AUTO_SAVE_SLOT, storageAdapter } from '../adapters/localAdapters.js';
import { battleBus } from '../game/eventBus.js';

export type MainScreen = 'title' | 'town' | 'battle';
export type TownTab = 'home' | 'stages' | 'tavern' | 'market' | 'mentor' | 'bag';
export type StageSubTab = 'main' | 'quests' | 'shop';
export type TownSubPage = 'none' | 'worldMap' | 'tower' | 'save' | 'train' | 'bonds' | 'gm' | 'gacha';
export type BattleSpeed = 1 | 2 | 3 | 5;
export type SaveHealthStatus = 'saved' | 'failed' | 'conflict';

/** 评估单件五槽装备的综合战力分，用于「一键最优穿装」与培养红点提示 */
export function scoreEquipmentItem(itemId?: string | null): number {
  if (!itemId) return 0;
  const item = ITEMS[itemId];
  const b = item?.statBonus;
  if (!b) return 0;
  return (
    (b.maxHp ?? 0) * 0.25 +
    (b.maxMp ?? 0) * 0.2 +
    (b.atk ?? 0) * 2.2 +
    (b.def ?? 0) * 2.0 +
    (b.spd ?? 0) * 2.5
  );
}

export interface BattleSummaryModal {
  outcome: 'victory' | 'defeat';
  mode: 'stage' | 'tower' | 'pvp';
  towerFloor?: number;
  stageId: string;
  stageName: string;
  gold: number;
  yuanbaoGained?: number;
  exp: number;
  items: Array<{ itemId: string; quantity: number }>;
  capturedUnits: Array<{
    templateId: string;
    name: string;
    level: number;
    innateTraitId?: string;
  }>;
  leveledUpNames: string[];
  masteryNotes?: string[];
  merchantNotice?: string;
  postStoryId?: string;
  /** 战后随机触发的江湖微奇遇 ID */
  pendingEncounterId?: string;
  /** 自动连爬结束时的多层累计汇总 */
  autoTowerRun?: AutoTowerRunSummary;
  /** 自动连爬停止原因，便于提示玩家下一步操作 */
  autoTowerStopReason?: 'injured' | 'manual' | 'defeat';
}

interface GameStore {
  screen: MainScreen;
  townTab: TownTab;
  stageSubTab: StageSubTab;
  townSubPage: TownSubPage;
  trainUnitUid: string | null;
  gameState: GameState | null;
  saveSlots: SaveSlotSummary[];
  saveStatus: SaveHealthStatus;
  saveError: string | null;
  autoSaveRevision: number;
  activeStoryId: string | null;
  /** 当前弹出的动态江湖微奇遇 ID */
  activeEncounterId: string | null;
  /** 战前对峙/奇遇剧情结束后自动衔接开战的关卡 ID */
  pendingBattleStageId: string | null;
  toast: { id: number; text: string; tone: 'info' | 'success' | 'warn' } | null;

  // 战斗相关状态
  battle: BattleState | null;
  /** 已完成立绘加载并同步至 Phaser 的 battleId，用于彻底杜绝慢加载与复用场景首回合竞态 */
  syncedBattleId: string | null;
  isAnimating: boolean;
  battleSpeed: BattleSpeed;
  autoBattle: boolean;
  /** 爬塔自动连爬开关：开启后自动战斗并在每层获胜后自动进入下一层 */
  autoTower: boolean;
  /** 当前自动连爬累计战果 */
  autoTowerRun: AutoTowerRunSummary | null;
  /** 层间短暂过渡时即将自动进入的下一层编号 */
  autoTowerNextFloor: number | null;
  selectedTargetId: string | null;
  battleSummary: BattleSummaryModal | null;

  // 动作方法
  notify: (text: string, tone?: 'info' | 'success' | 'warn') => void;
  refreshSlots: () => Promise<void>;
  startNewGame: (playerName: string, heroClassId: HeroClassId) => Promise<void>;
  loadFromSlot: (slotId: string) => Promise<void>;
  saveToSlot: (slotId: string) => Promise<void>;
  deleteSlot: (slotId: string) => Promise<void>;
  retryAutoSave: (forceOverwrite?: boolean) => void;
  reloadLatestAutoSave: () => Promise<void>;
  importSaveFromText: (rawJson: string) => Promise<void>;
  exportCurrentSave: () => string;
  returnToTitle: () => void;

  setTownTab: (tab: TownTab) => void;
  setStageSubTab: (subTab: StageSubTab) => void;
  openSubPage: (subPage: TownSubPage, trainUnitUid?: string | null) => void;
  closeSubPage: () => void;
  openStory: (storyId: string) => void;
  doStoryChoice: (sceneId: string, optionId: string) => string | undefined;
  finishStory: (rematchAfterStrangerGift?: boolean) => void;
  doTriggerRoamingEncounter: () => void;
  doResolveEncounterChoice: (
    encounterId: string,
    optionId: string,
  ) =>
    | {
        epilogue: string;
        goldDelta?: number;
        items?: Array<{ itemId: string; quantity: number }>;
        reputationDelta?: Partial<PlayerReputation>;
      }
    | undefined;
  closeEncounter: () => void;

  // 城镇系统操作
  doRestAtTavern: () => void;
  doToggleParty: (uid: string) => void;
  doMovePartySlot: (uid: string, delta: -1 | 1) => void;
  doSwapPartySlots: (indexA: number, indexB: number) => void;
  doFuseDuplicateUnit: (targetUid: string, fodderUid: string) => void;
  doDismissFollower: (uid: string) => void;
  doEquipItem: (uid: string, itemId: string) => void;
  doAutoEquipUnit: (uid: string) => void;
  doUnequipSlot: (uid: string, slot: EquipSlot) => void;
  doRefineQuality: (uid: string) => void;
  doRollUnitTraitPreview: (uid: string, payBy: 'pill' | 'yuanbao') => string | null;
  doConfirmUnitTrait: (uid: string, traitId: string) => void;
  doEnhanceEquipSlot: (uid: string, slot: EquipSlot) => void;
  doRollSlotAffixPreview: (uid: string, slot: EquipSlot, payBy: 'stone' | 'yuanbao') => string | null;
  doConfirmSlotAffix: (uid: string, slot: EquipSlot, affixId: string) => void;
  doGachaPull: (count: 1 | 10) => GachaRewardItem[] | null;
  doReviveInBattleWithYuanbao: () => void;
  doLearnSkillBook: (uid: string, itemId: string, replaceSkillId?: string) => void;
  doStudySkill: (uid: string, skillId: string, materialItemId: string) => void;
  doBreakthroughSkill: (uid: string, skillId: string) => void;
  doRefreshMarket: () => void;
  doPurchaseListing: (listingId: string) => void;
  doExposeScam: (listingId: string) => void;
  doBuyFromShop: (itemId: string, quantity?: number) => void;
  doSellItem: (itemId: string, quantity?: number) => void;
  doBuyFromWanderingMerchant: (offerId: string) => void;
  doClaimMentorLetter: (letterId: string) => void;
  doSwitchRegion: (regionId: RegionId) => void;
  doClaimSideQuest: (questId: string) => void;
  /** GM 调试专用：直接应用自定义存档变更并自动保存提示 */
  applyGmMutation: (mutator: (state: GameState) => GameState, notice: string) => void;

  // 战斗控制
  startStageBattle: (stageId: string, skipPreStory?: boolean) => void;
  startTowerBattle: (
    floor: number,
    options?: { autoClimb?: boolean; continueRun?: boolean },
  ) => void;
  onPhaserBattleReady: () => void;
  onPhaserBattleSynced: (battleId: string) => void;
  setSelectedTarget: (uid: string | null) => void;
  toggleBattleSpeed: () => void;
  toggleAutoBattle: () => void;
  toggleAutoTower: () => void;
  stopAutoTowerAndShowSummary: () => void;
  dispatchBattleCommand: (command: BattleCommand) => void;
  stepEnemyTurn: () => void;
  closeBattleAndReturnTown: (targetTab?: TownTab) => void;
  retryCurrentStage: () => void;
}

let toastSeq = 1;
let autoTimerId: number | null = null;
let enemyTimerId: number | null = null;
let nextTowerTimerId: number | null = null;

function clearTurnTimers(): void {
  if (autoTimerId !== null) {
    window.clearTimeout(autoTimerId);
    autoTimerId = null;
  }
  if (enemyTimerId !== null) {
    window.clearTimeout(enemyTimerId);
    enemyTimerId = null;
  }
}

function clearPendingBattleTimers(): void {
  clearTurnTimers();
  if (nextTowerTimerId !== null) {
    window.clearTimeout(nextTowerTimerId);
    nextTowerTimerId = null;
  }
}

function pickDefaultEnemyTarget(battle: BattleState | null): string | null {
  if (!battle) return null;
  const boss = battle.units.find((u) => u.side === 'enemy' && u.alive && u.isBoss);
  if (boss) return boss.uid;
  const firstEnemy = battle.units.find((u) => u.side === 'enemy' && u.alive);
  return firstEnemy?.uid ?? null;
}

export const useGameStore = create<GameStore>((set, get) => {
  /** 统一自动保存：捕获存储配额/禁用异常与跨标签冲突，如实反馈保存状态 */
  const persistAutoSave = (state: GameState, force = false): boolean => {
    const res = storageAdapter.saveAutoWithGuard(state, get().autoSaveRevision, force);
    if (res.ok) {
      set({ saveStatus: 'saved', saveError: null, autoSaveRevision: res.revision });
      return true;
    }
    set({
      saveStatus: res.reason === 'conflict' ? 'conflict' : 'failed',
      saveError: res.errorMessage,
    });
    get().notify(res.errorMessage, 'warn');
    return false;
  };

  /** 根据当前战局与同步状态，统一且唯一一次调度敌方或自动打怪回合 */
  const scheduleTurnIfSynced = (battle: BattleState) => {
    const st = get();
    if (st.battle?.battleId !== battle.battleId) return;
    if (st.syncedBattleId !== battle.battleId || st.isAnimating) return;

    if (battle.phase === 'enemy_turn') {
      clearPendingBattleTimers();
      const delay = Math.max(28, Math.round(180 / st.battleSpeed));
      enemyTimerId = window.setTimeout(() => {
        enemyTimerId = null;
        get().stepEnemyTurn();
      }, delay);
    } else if (battle.phase === 'player_input' && st.autoBattle) {
      clearPendingBattleTimers();
      const delay = Math.max(36, Math.round(220 / st.battleSpeed));
      autoTimerId = window.setTimeout(() => {
        autoTimerId = null;
        const cur = get();
        if (
          !cur.autoBattle ||
          cur.isAnimating ||
          !cur.battle ||
          cur.battle.battleId !== battle.battleId ||
          cur.syncedBattleId !== battle.battleId
        ) {
          return;
        }
        if (cur.battle.phase !== 'player_input' || !cur.battle.activeUnitId) return;
        const cmd = chooseAutoBattleCommand(cur.battle, cur.battle.activeUnitId);
        if (cmd) {
          cur.dispatchBattleCommand(cmd);
        }
      }, delay);
    }
  };

  const completeBattleStep = (nextBattle: BattleState, battleId: string) => {
    if (get().battle?.battleId !== battleId) return;
    let nextTarget = get().selectedTargetId;
    if (!nextBattle.units.some((u) => u.uid === nextTarget && u.alive)) {
      nextTarget = pickDefaultEnemyTarget(nextBattle);
    }
    set({ battle: nextBattle, isAnimating: false, selectedTargetId: nextTarget });
    battleBus.emit('battle:selectTarget', nextTarget);

    if (nextBattle.phase === 'enemy_turn' || nextBattle.phase === 'player_input') {
      scheduleTurnIfSynced(nextBattle);
      return;
    }

    if (nextBattle.phase === 'victory' && nextBattle.reward) {
      const gs = get().gameState;
      if (!gs) return;
      const survivingAllies = nextBattle.units
        .filter((u) => u.side === 'ally')
        .map((u) => ({ uid: u.uid, hp: u.alive ? u.hp : 1, mp: u.mp }));

      if (nextBattle.mode === 'tower' && nextBattle.towerFloor) {
        const towerRes = applyTowerVictory(
          gs,
          nextBattle.towerFloor,
          nextBattle.inventory,
          survivingAllies,
          nextBattle.skillUsageCounts,
        );
        persistAutoSave(towerRes.state);

        const curState = get();
        const trackingAutoRun = curState.autoTower || curState.autoTowerRun !== null;
        const nextRun = trackingAutoRun
          ? accumulateAutoTowerRun(curState.autoTowerRun, {
              floor: nextBattle.towerFloor,
              gold: towerRes.gold,
              exp: towerRes.exp,
              items: towerRes.milestoneItems,
              leveledUpNames: towerRes.leveledUpNames,
              masteryNotes: towerRes.masteryNotes,
            })
          : null;

        const hasInjured = hasCriticallyInjuredParty(towerRes.state);
        if (curState.autoTower && !hasInjured) {
          const nextFloor = nextBattle.towerFloor + 1;
          set({
            gameState: towerRes.state,
            autoTowerRun: nextRun,
            autoTowerNextFloor: nextFloor,
            battleSummary: null,
          });
          clearPendingBattleTimers();
          const transitionMs = Math.max(180, Math.round(950 / curState.battleSpeed));
          nextTowerTimerId = window.setTimeout(() => {
            nextTowerTimerId = null;
            const latest = get();
            if (
              !latest.autoTower ||
              latest.screen !== 'battle' ||
              latest.autoTowerNextFloor !== nextFloor
            ) {
              return;
            }
            latest.startTowerBattle(nextFloor, { autoClimb: true, continueRun: true });
          }, transitionMs);
          return;
        }

        // 重伤拦截或玩家手动关闭连爬：自动结束连爬并展示完整汇总战果
        const stopReason: 'injured' | 'manual' | undefined = curState.autoTower
          ? 'injured'
          : nextRun && nextRun.floorsCleared > 1
            ? 'manual'
            : undefined;
        set({
          gameState: towerRes.state,
          autoTower: false,
          autoTowerRun: null,
          autoTowerNextFloor: null,
          battleSummary: {
            outcome: 'victory',
            mode: 'tower',
            towerFloor: nextBattle.towerFloor,
            stageId: nextBattle.stageId,
            stageName: nextBattle.stageName,
            gold: nextRun ? nextRun.gold : towerRes.gold,
            yuanbaoGained: towerRes.yuanbaoGained || undefined,
            exp: nextRun ? nextRun.exp : towerRes.exp,
            items: nextRun ? nextRun.items : towerRes.milestoneItems,
            capturedUnits: [],
            leveledUpNames: nextRun ? nextRun.leveledUpNames : towerRes.leveledUpNames,
            masteryNotes: nextRun ? nextRun.masteryNotes : towerRes.masteryNotes,
            autoTowerRun: nextRun ?? undefined,
            autoTowerStopReason: stopReason,
          },
        });
        return;
      }

      const settled = applyBattleVictory(
        gs,
        nextBattle.stageId,
        nextBattle.reward,
        nextBattle.inventory,
        survivingAllies,
        nextBattle.skillUsageCounts,
      );
      const stageDef = getStageDef(nextBattle.stageId);
      set({
        gameState: settled.state,
        battleSummary: {
          outcome: 'victory',
          mode: 'stage',
          stageId: nextBattle.stageId,
          stageName: nextBattle.stageName,
          gold: nextBattle.reward.gold,
          yuanbaoGained: settled.yuanbaoGained || undefined,
          exp: nextBattle.reward.exp,
          items: nextBattle.reward.items,
          capturedUnits: settled.capturedWithTraits,
          leveledUpNames: settled.leveledUpNames,
          masteryNotes: settled.masteryNotes,
          merchantNotice: settled.merchantNotice,
          postStoryId: settled.firstClear ? stageDef.postStoryId : undefined,
          pendingEncounterId: settled.triggeredEncounterId,
        },
      });
      persistAutoSave(settled.state);
    } else if (nextBattle.phase === 'defeat') {
      const gs = get().gameState;
      if (gs) {
        if (nextBattle.mode === 'stage') {
          const defeatRes = recordStageDefeat(gs, nextBattle.stageId);
          set({ gameState: defeatRes.state });
          persistAutoSave(defeatRes.state);
          if (defeatRes.triggeredStrangerGift) {
            set({ activeStoryId: 'hidden_stranger_gift', battleSummary: null });
            return;
          }
        } else {
          // 爬塔/演武战败同样重伤撤回，必须回驿馆免费休整
          const injured = applyPartyDefeatInjury(gs);
          set({ gameState: injured });
          persistAutoSave(injured);
        }
      }

      const priorRun = nextBattle.mode === 'tower' ? get().autoTowerRun : null;
      const hadAutoTower = nextBattle.mode === 'tower' && (get().autoTower || priorRun !== null);
      set({
        autoTower: false,
        autoTowerRun: null,
        autoTowerNextFloor: null,
        battleSummary: {
          outcome: 'defeat',
          mode: nextBattle.mode,
          towerFloor: nextBattle.towerFloor,
          stageId: nextBattle.stageId,
          stageName: nextBattle.stageName,
          gold: priorRun?.gold ?? 0,
          exp: priorRun?.exp ?? 0,
          items: priorRun?.items ?? [],
          capturedUnits: [],
          leveledUpNames: priorRun?.leveledUpNames ?? [],
          masteryNotes: priorRun?.masteryNotes,
          autoTowerRun: priorRun ?? undefined,
          autoTowerStopReason: hadAutoTower ? 'defeat' : undefined,
        },
      });
    }
  };

  return {
    screen: 'title',
    townTab: 'home',
    stageSubTab: 'main',
    townSubPage: 'none',
    trainUnitUid: null,
    gameState: null,
    saveSlots: [],
    saveStatus: 'saved',
    saveError: null,
    autoSaveRevision: storageAdapter.readAutoRevision(),
    activeStoryId: null,
    activeEncounterId: null,
    pendingBattleStageId: null,
    toast: null,

    battle: null,
    syncedBattleId: null,
    isAnimating: false,
    battleSpeed: 1,
    autoBattle: false,
    autoTower: false,
    autoTowerRun: null,
    autoTowerNextFloor: null,
    selectedTargetId: null,
    battleSummary: null,

    notify: (text, tone = 'info') => {
      const id = ++toastSeq;
      set({ toast: { id, text, tone } });
      window.setTimeout(() => {
        if (get().toast?.id === id) {
          set({ toast: null });
        }
      }, 3600);
    },

    refreshSlots: async () => {
      const slots = await storageAdapter.listSlots();
      set({ saveSlots: slots });
    },

    startNewGame: async (playerName, heroClassId) => {
      clearPendingBattleTimers();
      const fresh = createNewGameState(playerName, heroClassId);
      set({
        gameState: fresh,
        screen: 'town',
        townTab: 'home',
        activeStoryId: 'prologue_mentor',
        battle: null,
        syncedBattleId: null,
        battleSummary: null,
        autoTower: false,
        autoTowerRun: null,
        autoTowerNextFloor: null,
      });
      persistAutoSave(fresh, true);
      await get().refreshSlots();
    },

    loadFromSlot: async (slotId) => {
      clearPendingBattleTimers();
      const loaded = await storageAdapter.load(slotId);
      if (!loaded) {
        get().notify('未能读取该存档槽位（数据为空或格式已损坏）。', 'warn');
        return;
      }
      const nextStory = !loaded.flags.prologueCompleted
        ? 'prologue_mentor'
        : loaded.pendingStoryId ?? null;

      set({
        gameState: loaded,
        screen: 'town',
        townTab: 'home',
        activeStoryId: nextStory,
        battle: null,
        syncedBattleId: null,
        battleSummary: null,
        autoTower: false,
        autoTowerRun: null,
        autoTowerNextFloor: null,
        saveStatus: 'saved',
        saveError: null,
        autoSaveRevision: storageAdapter.readAutoRevision(),
      });
      get().notify(`欢迎回来，${loaded.playerName}！`, 'success');
    },

    saveToSlot: async (slotId) => {
      const gs = get().gameState;
      if (!gs) return;
      const stamped: GameState = { ...gs, updatedAt: Date.now() };
      try {
        await storageAdapter.save(slotId, stamped);
        set({ gameState: stamped });
        await get().refreshSlots();
        get().notify('手动存档已保存！', 'success');
      } catch (err) {
        get().notify(err instanceof Error ? err.message : '手动存档保存失败', 'warn');
      }
    },

    deleteSlot: async (slotId) => {
      try {
        await storageAdapter.remove(slotId);
        await get().refreshSlots();
        get().notify('已删除该存档。', 'info');
      } catch (err) {
        get().notify(err instanceof Error ? err.message : '删除存档失败', 'warn');
      }
    },

    retryAutoSave: (forceOverwrite = false) => {
      const gs = get().gameState;
      if (!gs) return;
      const ok = persistAutoSave(gs, forceOverwrite);
      if (ok) {
        get().notify('自动存档已重新保存成功！', 'success');
      }
    },

    reloadLatestAutoSave: async () => {
      await get().loadFromSlot(AUTO_SAVE_SLOT);
    },

    importSaveFromText: async (rawJson) => {
      try {
        // 先完成全量结构、版本与属性校验，不通过绝不覆盖原自动档或当前会话
        const imported = importSaveJson(rawJson);
        const saveRes = storageAdapter.saveAutoWithGuard(imported, get().autoSaveRevision, true);
        const nextStory = !imported.flags.prologueCompleted
          ? 'prologue_mentor'
          : imported.pendingStoryId ?? null;

        set({
          gameState: imported,
          screen: 'town',
          townTab: 'home',
          activeStoryId: nextStory,
          battle: null,
          syncedBattleId: null,
          battleSummary: null,
          autoTower: false,
          autoTowerRun: null,
          autoTowerNextFloor: null,
          saveStatus: saveRes.ok ? 'saved' : 'failed',
          saveError: saveRes.ok ? null : saveRes.errorMessage,
          autoSaveRevision: saveRes.ok ? saveRes.revision : get().autoSaveRevision,
        });
        await get().refreshSlots();
        if (saveRes.ok) {
          get().notify(`成功导入存档：${imported.playerName}！`, 'success');
        } else {
          get().notify(`存档已载入内存，但写入本地失败：${saveRes.errorMessage}`, 'warn');
        }
      } catch (err) {
        get().notify(err instanceof Error ? err.message : '存档导入失败', 'warn');
      }
    },

    exportCurrentSave: () => {
      const gs = get().gameState;
      return gs ? exportSaveJson(gs) : '';
    },

    returnToTitle: () => {
      clearPendingBattleTimers();
      set({
        screen: 'title',
        battle: null,
        syncedBattleId: null,
        battleSummary: null,
        isAnimating: false,
        autoTower: false,
        autoTowerRun: null,
        autoTowerNextFloor: null,
      });
      void get().refreshSlots();
    },

    setTownTab: (tab) =>
      set((s) => ({
        townTab: tab,
        townSubPage: 'none',
        stageSubTab: tab === 'stages' ? 'main' : s.stageSubTab,
      })),

    setStageSubTab: (subTab) => set({ stageSubTab: subTab }),

    openSubPage: (subPage, trainUnitUid) =>
      set((s) => ({
        townSubPage: subPage,
        trainUnitUid: trainUnitUid !== undefined ? trainUnitUid : s.trainUnitUid,
      })),

    closeSubPage: () => set({ townSubPage: 'none' }),

    openStory: (storyId) => set({ activeStoryId: storyId }),

    doStoryChoice: (sceneId, optionId) => {
      const gs = get().gameState;
      if (!gs) return undefined;
      const res = applyStoryChoice(gs, sceneId, optionId);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return undefined;
      }
      set({ gameState: res.state });
      persistAutoSave(res.state);
      get().notify(res.message, 'success');
      return res.epilogueText;
    },

    finishStory: (rematchAfterStrangerGift = false) => {
      const { activeStoryId, gameState } = get();
      if (activeStoryId === 'prologue_mentor' && gameState && !gameState.flags.prologueCompleted) {
        const started = clearPendingStory(completePrologueOnly(gameState), activeStoryId);
        set({ gameState: started, activeStoryId: null });
        persistAutoSave(started);
        get().startStageBattle('ch1_stage1', true);
        get().notify('初战「官道破贼」！善用底部【绝技】与【丹药】破敌！', 'info');
        return;
      }
      if (activeStoryId === 'hidden_stranger_gift') {
        if (gameState) {
          const cleared = clearPendingStory(gameState, activeStoryId);
          set({ gameState: cleared, activeStoryId: null });
          persistAutoSave(cleared);
        } else {
          set({ activeStoryId: null });
        }
        if (rematchAfterStrangerGift) {
          get().startStageBattle('ch1_stage1');
        } else {
          clearPendingBattleTimers();
          set({
            screen: 'town',
            battle: null,
            syncedBattleId: null,
            battleSummary: null,
            isAnimating: false,
          });
        }
        return;
      }
      if (gameState && activeStoryId && gameState.pendingStoryId === activeStoryId) {
        const cleared = clearPendingStory(gameState, activeStoryId);
        set({ gameState: cleared, activeStoryId: null, pendingBattleStageId: null });
        persistAutoSave(cleared);
        return;
      }

      const queuedStageId = get().pendingBattleStageId;
      if (gameState && activeStoryId && queuedStageId) {
        const seenState = markStorySeen(gameState, activeStoryId);
        set({ gameState: seenState, activeStoryId: null, pendingBattleStageId: null });
        persistAutoSave(seenState);
        get().startStageBattle(queuedStageId, true);
        return;
      }
      set({ activeStoryId: null, pendingBattleStageId: null });
    },

    doTriggerRoamingEncounter: () => {
      const gs = get().gameState;
      if (!gs) return;
      const res = triggerManualEncounter(gs);
      if (!res.ok || !res.encounterId) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state, activeEncounterId: res.encounterId });
      persistAutoSave(res.state);
    },

    doResolveEncounterChoice: (encounterId, optionId) => {
      const gs = get().gameState;
      if (!gs) return undefined;
      const res = applyEncounterChoice(gs, encounterId, optionId);
      if (!res.ok || !res.epilogue) {
        get().notify(res.message, 'warn');
        return undefined;
      }
      set({ gameState: res.state });
      persistAutoSave(res.state);
      return {
        epilogue: res.epilogue,
        goldDelta: res.goldDelta,
        items: res.items,
        reputationDelta: res.reputationDelta,
      };
    },

    closeEncounter: () => set({ activeEncounterId: null }),

    doRestAtTavern: () => {
      const gs = get().gameState;
      if (!gs) return;
      const next = restAtTavern(gs);
      set({ gameState: next });
      if (persistAutoSave(next)) {
        get().notify('全员已在驿馆休整完毕，生命与真气全部回满！', 'success');
      }
    },

    doToggleParty: (uid) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = togglePartyMember(gs, uid);
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'info');
      }
    },

    doMovePartySlot: (uid, delta) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = movePartyMember(gs, uid, delta);
      if (!res.ok) return;
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'info');
      }
    },

    doSwapPartySlots: (indexA, indexB) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = swapPartySlots(gs, indexA, indexB);
      if (!res.ok) return;
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'info');
      }
    },

    doFuseDuplicateUnit: (targetUid, fodderUid) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = fuseDuplicateUnit(gs, targetUid, fodderUid);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doDismissFollower: (uid) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = dismissFollower(gs, uid);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doEquipItem: (uid, itemId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = equipItemOnUnit(gs, uid, itemId);
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doAutoEquipUnit: (uid) => {
      const gs = get().gameState;
      if (!gs) return;
      let cur = gs;
      let changedCount = 0;

      for (const { slot } of EQUIP_SLOTS) {
        const unit = cur.roster.find((u) => u.uid === uid);
        if (!unit) break;
        const currentId = unit.equipment?.[slot];
        let bestId: string | null = null;
        let bestScore = scoreEquipmentItem(currentId);

        for (const [itemId, qty] of Object.entries(cur.inventory)) {
          if (qty <= 0 || itemId === currentId) continue;
          const def = ITEMS[itemId];
          if (!def || !isEquipmentItem(def) || def.equipSlot !== slot) continue;
          const score = scoreEquipmentItem(itemId);
          if (score > bestScore) {
            bestScore = score;
            bestId = itemId;
          }
        }

        if (bestId) {
          const res = equipItemOnUnit(cur, uid, bestId);
          const updatedUnit = res.state.roster.find((u) => u.uid === uid);
          if (updatedUnit?.equipment?.[slot] === bestId) {
            cur = res.state;
            changedCount += 1;
          }
        }
      }

      if (changedCount === 0) {
        get().notify('当前五槽已是背包内的最优装备搭配！', 'info');
        return;
      }

      const targetName = cur.roster.find((u) => u.uid === uid)?.name ?? '角色';
      set({ gameState: cur });
      if (persistAutoSave(cur)) {
        get().notify(`已为【${targetName}】一键换上 ${changedCount} 件更强装备！`, 'success');
      }
    },

    doUnequipSlot: (uid, slot) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = unequipSlotFromUnit(gs, uid, slot);
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'info');
      }
    },

    doRefineQuality: (uid) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = refineUnitQuality(gs, uid);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, res.upgraded ? 'success' : 'info');
      }
    },

    doRollUnitTraitPreview: (uid, payBy) => {
      const gs = get().gameState;
      if (!gs) return null;
      const res = rollUnitInnateTraitPreview(gs, uid, payBy);
      if (!res.ok || !res.candidateTraitId) {
        get().notify(res.message, 'warn');
        return null;
      }
      set({ gameState: res.state });
      persistAutoSave(res.state);
      get().notify(res.message, 'info');
      return res.candidateTraitId;
    },

    doConfirmUnitTrait: (uid, traitId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = confirmUnitInnateTrait(gs, uid, traitId);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doEnhanceEquipSlot: (uid, slot) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = enhanceUnitEquipSlot(gs, uid, slot);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doRollSlotAffixPreview: (uid, slot, payBy) => {
      const gs = get().gameState;
      if (!gs) return null;
      const res = rollSlotAffixPreview(gs, uid, slot, payBy);
      if (!res.ok || !res.candidateAffixId) {
        get().notify(res.message, 'warn');
        return null;
      }
      set({ gameState: res.state });
      persistAutoSave(res.state);
      get().notify(res.message, 'info');
      return res.candidateAffixId;
    },

    doConfirmSlotAffix: (uid, slot, affixId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = confirmSlotAffix(gs, uid, slot, affixId);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doGachaPull: (count) => {
      const gs = get().gameState;
      if (!gs) return null;
      const res = executeGachaPull(gs, count);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return null;
      }
      set({ gameState: res.state });
      persistAutoSave(res.state);
      get().notify(res.message, 'success');
      return res.rewards;
    },

    doReviveInBattleWithYuanbao: () => {
      const { gameState, battle } = get();
      if (!gameState || !battle) return;
      const pay = spendYuanbaoForBattleRevive(gameState, battle.reviveCount ?? 0);
      if (!pay.ok) {
        get().notify(pay.message, 'warn');
        return;
      }
      clearPendingBattleTimers();
      const { state: revivedBattle } = reviveBattlePartyInPlace(battle);
      // 同时帮大世界队伍解除刚写入的重伤 1 血，避免中途撤退误判重伤
      const healedTownState = restAtTavern(pay.state);
      const nextTarget = pickDefaultEnemyTarget(revivedBattle);
      set({
        gameState: healedTownState,
        battle: revivedBattle,
        battleSummary: null,
        isAnimating: false,
        selectedTargetId: nextTarget,
      });
      persistAutoSave(healedTownState);
      battleBus.emit('battle:sync', revivedBattle);
      battleBus.emit('battle:selectTarget', nextTarget);
      get().notify(pay.message, 'success');
      scheduleTurnIfSynced(revivedBattle);
    },

    doLearnSkillBook: (uid, itemId, replaceSkillId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = learnSkillBook(gs, uid, itemId, replaceSkillId);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doStudySkill: (uid, skillId, materialItemId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = studySkillWithMaterial(gs, uid, skillId, materialItemId);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doBreakthroughSkill: (uid, skillId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = breakthroughSkillTier(gs, uid, skillId);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doRefreshMarket: () => {
      const gs = get().gameState;
      if (!gs) return;
      const next = refreshMarket(gs);
      set({ gameState: next });
      if (persistAutoSave(next)) {
        get().notify('集市已换上一批新摊位，逛摊记得核对数量与单价！', 'info');
      }
    },

    doPurchaseListing: (listingId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = purchaseMarketListing(gs, listingId);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, res.wasScam ? 'warn' : 'success');
      }
    },

    doExposeScam: (listingId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = exposeScamMerchant(gs, listingId);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state, activeStoryId: 'scam_exposed_easter_egg' });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doBuyFromShop: (itemId, quantity = 1) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = buyFromRegionShop(gs, itemId, quantity);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doSellItem: (itemId, quantity = 1) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = sellInventoryItem(gs, itemId, quantity);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doBuyFromWanderingMerchant: (offerId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = buyFromWanderingMerchant(gs, offerId);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doClaimMentorLetter: (letterId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = claimMentorLetterGift(gs, letterId);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    doSwitchRegion: (regionId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = switchCurrentRegion(gs, regionId);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'info');
      }
    },

    doClaimSideQuest: (questId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = claimSideQuestReward(gs, questId);
      if (!res.ok) {
        get().notify(res.message, 'warn');
        return;
      }
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
      }
    },

    applyGmMutation: (mutator, notice) => {
      const gs = get().gameState;
      if (!gs) return;
      const next = mutator(gs);
      next.updatedAt = Date.now();
      set({ gameState: next });
      persistAutoSave(next);
      get().notify(`[GM] ${notice}`, 'success');
    },

    startStageBattle: (stageId, skipPreStory = false) => {
      const gs = get().gameState;
      if (!gs) return;
      const party = getActivePartyUnits(gs);
      if (party.length === 0) {
        get().notify('请先在驿馆编入出战角色！', 'warn');
        return;
      }
      // 重伤拦截：战败后未回驿馆免费休整则一键引导前往驿馆
      if (hasCriticallyInjuredParty(gs)) {
        set({ screen: 'town', townTab: 'tavern', townSubPage: 'none' });
        get().notify('全队尚处战败重伤（1血），请先在【驿馆】点击免费休整后再出征！', 'warn');
        return;
      }
      // 首次挑战配置了战前对峙/中段抉择奇遇的关卡时，先播放沉浸式战前剧场再自动无缝开战
      const stageDef = getStageDef(stageId);
      const seenList = gs.flags.seenStoryIds ?? [];
      if (!skipPreStory && stageDef.preStoryId && !seenList.includes(stageDef.preStoryId)) {
        set({
          activeStoryId: stageDef.preStoryId,
          pendingBattleStageId: stageId,
          townSubPage: 'none',
        });
        return;
      }
      clearPendingBattleTimers();
      const { state } = createBattle(
        party,
        stageId,
        gs.inventory,
        undefined,
        gs.unlockedCodexIds,
        gs.reputation,
      );
      const defaultTarget = pickDefaultEnemyTarget(state);
      set({
        screen: 'battle',
        townSubPage: 'none',
        pendingBattleStageId: null,
        battle: state,
        syncedBattleId: null,
        isAnimating: false,
        selectedTargetId: defaultTarget,
        battleSummary: null,
        autoTower: false,
        autoTowerRun: null,
        autoTowerNextFloor: null,
      });
      battleBus.emit('battle:sync', state);
      battleBus.emit('battle:selectTarget', defaultTarget);
    },

    startTowerBattle: (floor, options) => {
      const gs = get().gameState;
      if (!gs) return;
      const party = getActivePartyUnits(gs);
      if (party.length === 0) {
        get().notify('请先在驿馆编入出战角色！', 'warn');
        return;
      }
      if (hasCriticallyInjuredParty(gs)) {
        clearPendingBattleTimers();
        set({
          screen: 'town',
          townTab: 'tavern',
          townSubPage: 'none',
          autoTower: false,
          autoTowerRun: null,
          autoTowerNextFloor: null,
        });
        get().notify('全队尚处战败重伤，请先在【驿馆】免费休整后再来爬塔！', 'warn');
        return;
      }
      clearPendingBattleTimers();
      const autoClimb = Boolean(options?.autoClimb);
      const continueRun = Boolean(options?.continueRun);
      const { state } = createTowerBattle(
        party,
        floor,
        gs.inventory,
        undefined,
        gs.unlockedCodexIds,
        gs.reputation,
      );
      const defaultTarget = pickDefaultEnemyTarget(state);
      set((s) => ({
        screen: 'battle',
        townSubPage: 'none',
        battle: state,
        syncedBattleId: null,
        isAnimating: false,
        selectedTargetId: defaultTarget,
        battleSummary: null,
        autoTower: autoClimb,
        autoBattle: autoClimb ? true : s.autoBattle,
        autoTowerRun: continueRun ? s.autoTowerRun : null,
        autoTowerNextFloor: null,
      }));
      battleBus.emit('battle:sync', state);
      battleBus.emit('battle:selectTarget', defaultTarget);
    },

    onPhaserBattleReady: () => {
      const { battle, selectedTargetId } = get();
      if (!battle) return;
      battleBus.emit('battle:sync', battle);
      battleBus.emit('battle:selectTarget', selectedTargetId);
    },

    onPhaserBattleSynced: (battleId) => {
      const { battle } = get();
      if (!battle || battle.battleId !== battleId) return;
      set({ syncedBattleId: battleId });
      scheduleTurnIfSynced(battle);
    },

    setSelectedTarget: (uid) => {
      set({ selectedTargetId: uid });
      battleBus.emit('battle:selectTarget', uid);
    },

    toggleBattleSpeed: () => {
      const cycle: BattleSpeed[] = [1, 2, 3, 5];
      set((s) => {
        const next = cycle[(cycle.indexOf(s.battleSpeed) + 1) % cycle.length];
        return { battleSpeed: next };
      });
    },

    toggleAutoBattle: () => {
      const next = !get().autoBattle;
      set({ autoBattle: next });
      get().notify(
        next ? '已开启智能自动打怪（自动断 BOSS 大招与回血，不乱用招降符）' : '已切换为手动操作',
        'info',
      );
      const { battle } = get();
      if (battle && (next || battle.phase === 'enemy_turn')) {
        scheduleTurnIfSynced(battle);
      } else {
        clearTurnTimers();
      }
    },

    toggleAutoTower: () => {
      const st = get();
      if (!st.battle || st.battle.mode !== 'tower') return;
      if (st.autoTower) {
        if (st.autoTowerNextFloor !== null) {
          st.stopAutoTowerAndShowSummary();
          return;
        }
        set({ autoTower: false });
        get().notify('已关闭自动连爬，当前层结束后将停留在结算界面', 'info');
        return;
      }
      // 开启自动连爬时同步打开智能自动战斗，真正一键托管攀塔
      set({ autoTower: true, autoBattle: true });
      get().notify('已开启自动连爬（自动战斗并逐层推进，重伤/战败自动停爬汇总）', 'success');
      scheduleTurnIfSynced(st.battle);
    },

    stopAutoTowerAndShowSummary: () => {
      const st = get();
      if (nextTowerTimerId !== null) {
        window.clearTimeout(nextTowerTimerId);
        nextTowerTimerId = null;
      }
      const run = st.autoTowerRun;
      const battle = st.battle;
      if (st.autoTowerNextFloor !== null && run && battle) {
        set({
          autoTower: false,
          autoTowerNextFloor: null,
          autoTowerRun: null,
          battleSummary: {
            outcome: 'victory',
            mode: 'tower',
            towerFloor: run.lastClearedFloor,
            stageId: battle.stageId,
            stageName: battle.stageName,
            gold: run.gold,
            exp: run.exp,
            items: run.items,
            capturedUnits: [],
            leveledUpNames: run.leveledUpNames,
            masteryNotes: run.masteryNotes,
            autoTowerRun: run,
            autoTowerStopReason: 'manual',
          },
        });
        get().notify(`已停止自动连爬，停留在第 ${run.lastClearedFloor} 层战果汇总`, 'info');
        return;
      }
      set({ autoTower: false, autoTowerNextFloor: null });
      get().notify('已停止自动连爬，当前层打完后将暂停', 'info');
    },

    dispatchBattleCommand: (command) => {
      const { battle, syncedBattleId, isAnimating, battleSpeed } = get();
      if (!battle || isAnimating || battle.phase !== 'player_input') return;
      // 修复 #6：战场尚未就绪时禁止发出指令，避免动画回调丢失导致永久卡锁
      if (syncedBattleId !== battle.battleId) return;

      let result;
      try {
        result = executeBattleCommand(battle, command);
      } catch (err) {
        get().notify(err instanceof Error ? err.message : '操作无效', 'warn');
        return;
      }

      clearPendingBattleTimers();
      const battleId = battle.battleId;
      set({ isAnimating: true });
      const delivered = battleBus.emit('battle:playBatch', {
        events: result.events,
        nextState: result.state,
        speedMultiplier: battleSpeed,
        onComplete: () => completeBattleStep(result.state, battleId),
      });
      // 双保险：若舞台意外无监听，立即降级本地完成状态同步，绝不锁死按钮
      if (delivered === 0) {
        completeBattleStep(result.state, battleId);
      }
    },

    stepEnemyTurn: () => {
      const { battle, syncedBattleId, isAnimating, battleSpeed } = get();
      if (!battle || isAnimating || battle.phase !== 'enemy_turn') return;
      if (syncedBattleId !== battle.battleId) return;

      const result = advanceEnemyTurn(battle);
      const battleId = battle.battleId;
      set({ isAnimating: true });
      const delivered = battleBus.emit('battle:playBatch', {
        events: result.events,
        nextState: result.state,
        speedMultiplier: battleSpeed,
        onComplete: () => completeBattleStep(result.state, battleId),
      });
      if (delivered === 0) {
        completeBattleStep(result.state, battleId);
      }
    },

    closeBattleAndReturnTown: (targetTab) => {
      clearPendingBattleTimers();
      const summary = get().battleSummary;
      const gs = get().gameState;
      const postStory =
        summary?.outcome === 'victory'
          ? (summary.postStoryId ?? gs?.pendingStoryId ?? undefined)
          : undefined;
      const pendingEnc =
        !postStory && summary?.outcome === 'victory'
          ? (summary.pendingEncounterId ?? gs?.pendingEncounterId ?? undefined)
          : undefined;
      set((s) => ({
        screen: 'town',
        townTab: targetTab ?? s.townTab,
        townSubPage: 'none',
        battle: null,
        syncedBattleId: null,
        battleSummary: null,
        isAnimating: false,
        autoTower: false,
        autoTowerRun: null,
        autoTowerNextFloor: null,
        activeStoryId: postStory ?? null,
        activeEncounterId: pendingEnc ?? null,
      }));
    },

    retryCurrentStage: () => {
      const currentBattle = get().battle;
      const gs = get().gameState;
      if (!currentBattle || !gs) return;
      if (currentBattle.mode === 'tower' && currentBattle.towerFloor) {
        get().startTowerBattle(currentBattle.towerFloor);
        return;
      }
      clearPendingBattleTimers();
      const currentStageId = currentBattle.stageId;
      const rested = restAtTavern(gs);
      persistAutoSave(rested);
      const { state } = createBattle(
        getActivePartyUnits(rested),
        currentStageId,
        rested.inventory,
        undefined,
        rested.unlockedCodexIds,
        rested.reputation,
      );
      const defaultTarget = pickDefaultEnemyTarget(state);
      set({
        gameState: rested,
        battle: state,
        syncedBattleId: null,
        battleSummary: null,
        isAnimating: false,
        selectedTargetId: defaultTarget,
      });
      battleBus.emit('battle:sync', state);
      battleBus.emit('battle:selectTarget', defaultTarget);
    },
  };
});
