import {
  advanceEnemyTurn,
  applyBattleVictory,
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
  createBattle,
  createNewGameState,
  createTowerBattle,
  equipItemOnUnit,
  executeBattleCommand,
  exportSaveJson,
  exposeScamMerchant,
  getActivePartyUnits,
  getStageDef,
  importSaveJson,
  learnSkillBook,
  purchaseMarketListing,
  recordStageDefeat,
  refineUnitQuality,
  refreshMarket,
  restAtTavern,
  sellInventoryItem,
  studySkillWithMaterial,
  switchCurrentRegion,
  togglePartyMember,
  unequipSlotFromUnit,
  type BattleCommand,
  type BattleState,
  type EquipSlot,
  type GameState,
  type HeroClassId,
  type RegionId,
  type SaveSlotSummary,
} from '@sanguo/core';
import { create } from 'zustand';
import { AUTO_SAVE_SLOT, storageAdapter } from '../adapters/localAdapters.js';
import { battleBus } from '../game/eventBus.js';

export type MainScreen = 'title' | 'town' | 'battle';
export type TownTab = 'stages' | 'tavern' | 'market' | 'mentor' | 'bag';
export type SaveHealthStatus = 'saved' | 'failed' | 'conflict';

export interface BattleSummaryModal {
  outcome: 'victory' | 'defeat';
  mode: 'stage' | 'tower' | 'pvp';
  towerFloor?: number;
  stageId: string;
  stageName: string;
  gold: number;
  exp: number;
  items: Array<{ itemId: string; quantity: number }>;
  capturedUnits: Array<{ templateId: string; name: string; level: number }>;
  leveledUpNames: string[];
  masteryNotes?: string[];
  merchantNotice?: string;
  postStoryId?: string;
}

interface GameStore {
  screen: MainScreen;
  townTab: TownTab;
  gameState: GameState | null;
  saveSlots: SaveSlotSummary[];
  saveStatus: SaveHealthStatus;
  saveError: string | null;
  autoSaveRevision: number;
  activeStoryId: string | null;
  toast: { id: number; text: string; tone: 'info' | 'success' | 'warn' } | null;

  // 战斗相关状态
  battle: BattleState | null;
  /** 已完成立绘加载并同步至 Phaser 的 battleId，用于彻底杜绝慢加载与复用场景首回合竞态 */
  syncedBattleId: string | null;
  isAnimating: boolean;
  battleSpeed: 1 | 2;
  autoBattle: boolean;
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
  openStory: (storyId: string) => void;
  doStoryChoice: (sceneId: string, optionId: string) => string | undefined;
  finishStory: (rematchAfterStrangerGift?: boolean) => void;

  // 城镇系统操作
  doRestAtTavern: () => void;
  doToggleParty: (uid: string) => void;
  doEquipItem: (uid: string, itemId: string) => void;
  doUnequipSlot: (uid: string, slot: EquipSlot) => void;
  doRefineQuality: (uid: string) => void;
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

  // 战斗控制
  startStageBattle: (stageId: string) => void;
  startTowerBattle: (floor: number) => void;
  onPhaserBattleReady: () => void;
  onPhaserBattleSynced: (battleId: string) => void;
  setSelectedTarget: (uid: string | null) => void;
  toggleBattleSpeed: () => void;
  toggleAutoBattle: () => void;
  dispatchBattleCommand: (command: BattleCommand) => void;
  stepEnemyTurn: () => void;
  closeBattleAndReturnTown: () => void;
  retryCurrentStage: () => void;
}

let toastSeq = 1;
let autoTimerId: number | null = null;
let enemyTimerId: number | null = null;

function clearPendingBattleTimers(): void {
  if (autoTimerId !== null) {
    window.clearTimeout(autoTimerId);
    autoTimerId = null;
  }
  if (enemyTimerId !== null) {
    window.clearTimeout(enemyTimerId);
    enemyTimerId = null;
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
      const delay = st.battleSpeed === 2 ? 90 : 180;
      enemyTimerId = window.setTimeout(() => {
        enemyTimerId = null;
        get().stepEnemyTurn();
      }, delay);
    } else if (battle.phase === 'player_input' && st.autoBattle) {
      clearPendingBattleTimers();
      const delay = st.battleSpeed === 2 ? 120 : 220;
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
        set({
          gameState: towerRes.state,
          battleSummary: {
            outcome: 'victory',
            mode: 'tower',
            towerFloor: nextBattle.towerFloor,
            stageId: nextBattle.stageId,
            stageName: nextBattle.stageName,
            gold: towerRes.gold,
            exp: towerRes.exp,
            items: towerRes.milestoneItems,
            capturedUnits: [],
            leveledUpNames: towerRes.leveledUpNames,
            masteryNotes: towerRes.masteryNotes,
          },
        });
        persistAutoSave(towerRes.state);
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
          exp: nextBattle.reward.exp,
          items: nextBattle.reward.items,
          capturedUnits: nextBattle.reward.capturedUnits,
          leveledUpNames: settled.leveledUpNames,
          masteryNotes: settled.masteryNotes,
          merchantNotice: settled.merchantNotice,
          postStoryId: settled.firstClear ? stageDef.postStoryId : undefined,
        },
      });
      persistAutoSave(settled.state);
    } else if (nextBattle.phase === 'defeat') {
      const gs = get().gameState;
      if (gs && nextBattle.mode === 'stage') {
        const defeatRes = recordStageDefeat(gs, nextBattle.stageId);
        set({ gameState: defeatRes.state });
        persistAutoSave(defeatRes.state);
        if (defeatRes.triggeredStrangerGift) {
          set({ activeStoryId: 'hidden_stranger_gift', battleSummary: null });
          return;
        }
      }

      set({
        battleSummary: {
          outcome: 'defeat',
          mode: nextBattle.mode,
          towerFloor: nextBattle.towerFloor,
          stageId: nextBattle.stageId,
          stageName: nextBattle.stageName,
          gold: 0,
          exp: 0,
          items: [],
          capturedUnits: [],
          leveledUpNames: [],
        },
      });
    }
  };

  return {
    screen: 'title',
    townTab: 'stages',
    gameState: null,
    saveSlots: [],
    saveStatus: 'saved',
    saveError: null,
    autoSaveRevision: storageAdapter.readAutoRevision(),
    activeStoryId: null,
    toast: null,

    battle: null,
    syncedBattleId: null,
    isAnimating: false,
    battleSpeed: 1,
    autoBattle: false,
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
        townTab: 'stages',
        activeStoryId: 'prologue_mentor',
        battle: null,
        syncedBattleId: null,
        battleSummary: null,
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
        townTab: 'stages',
        activeStoryId: nextStory,
        battle: null,
        syncedBattleId: null,
        battleSummary: null,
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
          townTab: 'stages',
          activeStoryId: nextStory,
          battle: null,
          syncedBattleId: null,
          battleSummary: null,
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
      });
      void get().refreshSlots();
    },

    setTownTab: (tab) => set({ townTab: tab }),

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
        get().notify('孤身仗剑踏入乱世！先去【出征】挑战城郊「官道破贼」吧！', 'info');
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
        set({ gameState: cleared, activeStoryId: null });
        persistAutoSave(cleared);
        return;
      }
      set({ activeStoryId: null });
    },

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

    doEquipItem: (uid, itemId) => {
      const gs = get().gameState;
      if (!gs) return;
      const res = equipItemOnUnit(gs, uid, itemId);
      set({ gameState: res.state });
      if (persistAutoSave(res.state)) {
        get().notify(res.message, 'success');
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

    startStageBattle: (stageId) => {
      const gs = get().gameState;
      if (!gs) return;
      const party = getActivePartyUnits(gs);
      if (party.length === 0) {
        get().notify('请先在驿馆编入出战角色！', 'warn');
        return;
      }
      clearPendingBattleTimers();
      const { state } = createBattle(party, stageId, gs.inventory);
      const defaultTarget = pickDefaultEnemyTarget(state);
      set({
        screen: 'battle',
        battle: state,
        syncedBattleId: null,
        isAnimating: false,
        selectedTargetId: defaultTarget,
        battleSummary: null,
      });
      // 若 Phaser 已挂载（如奇遇后直接再战），立即通知同步；同步完成后由 onPhaserBattleSynced 统一调度首回合
      battleBus.emit('battle:sync', state);
      battleBus.emit('battle:selectTarget', defaultTarget);
    },

    startTowerBattle: (floor) => {
      const gs = get().gameState;
      if (!gs) return;
      const party = getActivePartyUnits(gs);
      if (party.length === 0) {
        get().notify('请先在驿馆编入出战角色！', 'warn');
        return;
      }
      clearPendingBattleTimers();
      const rested = restAtTavern(gs);
      persistAutoSave(rested);
      const { state } = createTowerBattle(getActivePartyUnits(rested), floor, rested.inventory);
      const defaultTarget = pickDefaultEnemyTarget(state);
      set({
        gameState: rested,
        screen: 'battle',
        battle: state,
        syncedBattleId: null,
        isAnimating: false,
        selectedTargetId: defaultTarget,
        battleSummary: null,
      });
      // 修复 #6：绝不在场景就绪前提前启动首回合定时器，统一等 Phaser 发 phaser:battleSynced 后再调度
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
      set((s) => ({ battleSpeed: s.battleSpeed === 1 ? 2 : 1 }));
    },

    toggleAutoBattle: () => {
      const next = !get().autoBattle;
      set({ autoBattle: next });
      get().notify(
        next ? '已开启智能自动打怪（自动断 BOSS 大招与回血，不乱用招降符）' : '已切换为手动操作',
        'info',
      );
      const { battle } = get();
      if (next && battle) {
        scheduleTurnIfSynced(battle);
      } else {
        clearPendingBattleTimers();
      }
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

    closeBattleAndReturnTown: () => {
      clearPendingBattleTimers();
      const summary = get().battleSummary;
      const gs = get().gameState;
      const postStory =
        summary?.outcome === 'victory'
          ? (summary.postStoryId ?? gs?.pendingStoryId ?? undefined)
          : undefined;
      set({
        screen: 'town',
        battle: null,
        syncedBattleId: null,
        battleSummary: null,
        isAnimating: false,
        activeStoryId: postStory ?? null,
      });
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
      const { state } = createBattle(getActivePartyUnits(rested), currentStageId, rested.inventory);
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
