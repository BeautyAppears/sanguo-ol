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
  activeStoryId: string | null;
  toast: { id: number; text: string; tone: 'info' | 'success' | 'warn' } | null;

  // 战斗相关状态
  battle: BattleState | null;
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
  setSelectedTarget: (uid: string | null) => void;
  toggleBattleSpeed: () => void;
  toggleAutoBattle: () => void;
  dispatchBattleCommand: (command: BattleCommand) => void;
  stepEnemyTurn: () => void;
  closeBattleAndReturnTown: () => void;
  retryCurrentStage: () => void;
}

let toastSeq = 1;

function persistAutoSave(state: GameState): void {
  void storageAdapter.save(AUTO_SAVE_SLOT, state);
}

function pickDefaultEnemyTarget(battle: BattleState | null): string | null {
  if (!battle) return null;
  const boss = battle.units.find((u) => u.side === 'enemy' && u.alive && u.isBoss);
  if (boss) return boss.uid;
  const firstEnemy = battle.units.find((u) => u.side === 'enemy' && u.alive);
  return firstEnemy?.uid ?? null;
}

export const useGameStore = create<GameStore>((set, get) => ({
  screen: 'title',
  townTab: 'stages',
  gameState: null,
  saveSlots: [],
  activeStoryId: null,
  toast: null,

  battle: null,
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
    }, 3200);
  },

  refreshSlots: async () => {
    const slots = await storageAdapter.listSlots();
    set({ saveSlots: slots });
  },

  startNewGame: async (playerName, heroClassId) => {
    const fresh = createNewGameState(playerName, heroClassId);
    await storageAdapter.save(AUTO_SAVE_SLOT, fresh);
    await get().refreshSlots();
    set({
      gameState: fresh,
      screen: 'town',
      townTab: 'stages',
      activeStoryId: 'prologue_mentor',
      battle: null,
      battleSummary: null,
    });
  },

  loadFromSlot: async (slotId) => {
    const loaded = await storageAdapter.load(slotId);
    if (!loaded) {
      get().notify('未能读取该存档槽位。', 'warn');
      return;
    }
    set({
      gameState: loaded,
      screen: 'town',
      townTab: 'stages',
      activeStoryId: loaded.flags.prologueCompleted ? null : 'prologue_mentor',
      battle: null,
      battleSummary: null,
    });
    get().notify(`欢迎回来，${loaded.playerName}！`, 'success');
  },

  saveToSlot: async (slotId) => {
    const gs = get().gameState;
    if (!gs) return;
    const stamped: GameState = { ...gs, updatedAt: Date.now() };
    await storageAdapter.save(slotId, stamped);
    set({ gameState: stamped });
    await get().refreshSlots();
    get().notify('存档已保存！', 'success');
  },

  deleteSlot: async (slotId) => {
    await storageAdapter.remove(slotId);
    await get().refreshSlots();
    get().notify('已删除该存档。', 'info');
  },

  importSaveFromText: async (rawJson) => {
    try {
      const imported = importSaveJson(rawJson);
      await storageAdapter.save(AUTO_SAVE_SLOT, imported);
      await get().refreshSlots();
      set({
        gameState: imported,
        screen: 'town',
        townTab: 'stages',
        activeStoryId: null,
        battle: null,
        battleSummary: null,
      });
      get().notify(`成功导入存档：${imported.playerName}！`, 'success');
    } catch (err) {
      get().notify(err instanceof Error ? err.message : '存档导入失败', 'warn');
    }
  },

  exportCurrentSave: () => {
    const gs = get().gameState;
    return gs ? exportSaveJson(gs) : '';
  },

  returnToTitle: () => {
    set({ screen: 'title', battle: null, battleSummary: null, isAnimating: false });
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
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'success');
    return res.epilogueText;
  },

  finishStory: (rematchAfterStrangerGift = false) => {
    const { activeStoryId, gameState } = get();
    if (activeStoryId === 'prologue_mentor' && gameState && !gameState.flags.prologueCompleted) {
      const started = completePrologueOnly(gameState);
      persistAutoSave(started);
      set({ gameState: started, activeStoryId: null });
      get().notify('孤身仗剑踏入乱世！先去【出征】挑战城郊「官道破贼」吧！', 'info');
      return;
    }
    if (activeStoryId === 'hidden_stranger_gift') {
      set({ activeStoryId: null });
      if (rematchAfterStrangerGift) {
        get().startStageBattle('ch1_stage1');
      } else {
        set({ screen: 'town', battle: null, battleSummary: null, isAnimating: false });
      }
      return;
    }
    set({ activeStoryId: null });
  },

  doRestAtTavern: () => {
    const gs = get().gameState;
    if (!gs) return;
    const next = restAtTavern(gs);
    persistAutoSave(next);
    set({ gameState: next });
    get().notify('全员已在驿馆休整完毕，生命与真气全部回满！', 'success');
  },

  doToggleParty: (uid) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = togglePartyMember(gs, uid);
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'info');
  },

  doEquipItem: (uid, itemId) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = equipItemOnUnit(gs, uid, itemId);
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'success');
  },

  doUnequipSlot: (uid, slot) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = unequipSlotFromUnit(gs, uid, slot);
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'info');
  },

  doRefineQuality: (uid) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = refineUnitQuality(gs, uid);
    if (!res.ok) {
      get().notify(res.message, 'warn');
      return;
    }
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, res.upgraded ? 'success' : 'info');
  },

  doLearnSkillBook: (uid, itemId, replaceSkillId) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = learnSkillBook(gs, uid, itemId, replaceSkillId);
    if (!res.ok) {
      get().notify(res.message, 'warn');
      return;
    }
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'success');
  },

  doStudySkill: (uid, skillId, materialItemId) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = studySkillWithMaterial(gs, uid, skillId, materialItemId);
    if (!res.ok) {
      get().notify(res.message, 'warn');
      return;
    }
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'success');
  },

  doBreakthroughSkill: (uid, skillId) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = breakthroughSkillTier(gs, uid, skillId);
    if (!res.ok) {
      get().notify(res.message, 'warn');
      return;
    }
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'success');
  },

  doRefreshMarket: () => {
    const gs = get().gameState;
    if (!gs) return;
    const next = refreshMarket(gs);
    persistAutoSave(next);
    set({ gameState: next });
    get().notify('集市已换上一批新摊位，逛摊记得核对数量与单价！', 'info');
  },

  doPurchaseListing: (listingId) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = purchaseMarketListing(gs, listingId);
    if (!res.ok) {
      get().notify(res.message, 'warn');
      return;
    }
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, res.wasScam ? 'warn' : 'success');
  },

  doExposeScam: (listingId) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = exposeScamMerchant(gs, listingId);
    if (!res.ok) {
      get().notify(res.message, 'warn');
      return;
    }
    persistAutoSave(res.state);
    set({ gameState: res.state, activeStoryId: 'scam_exposed_easter_egg' });
    get().notify(res.message, 'success');
  },

  doBuyFromShop: (itemId, quantity = 1) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = buyFromRegionShop(gs, itemId, quantity);
    if (!res.ok) {
      get().notify(res.message, 'warn');
      return;
    }
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'success');
  },

  doSellItem: (itemId, quantity = 1) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = sellInventoryItem(gs, itemId, quantity);
    if (!res.ok) {
      get().notify(res.message, 'warn');
      return;
    }
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'success');
  },

  doBuyFromWanderingMerchant: (offerId) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = buyFromWanderingMerchant(gs, offerId);
    if (!res.ok) {
      get().notify(res.message, 'warn');
      return;
    }
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'success');
  },

  doClaimMentorLetter: (letterId) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = claimMentorLetterGift(gs, letterId);
    if (!res.ok) {
      get().notify(res.message, 'warn');
      return;
    }
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'success');
  },

  doSwitchRegion: (regionId) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = switchCurrentRegion(gs, regionId);
    if (!res.ok) {
      get().notify(res.message, 'warn');
      return;
    }
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'info');
  },

  doClaimSideQuest: (questId) => {
    const gs = get().gameState;
    if (!gs) return;
    const res = claimSideQuestReward(gs, questId);
    if (!res.ok) {
      get().notify(res.message, 'warn');
      return;
    }
    persistAutoSave(res.state);
    set({ gameState: res.state });
    get().notify(res.message, 'success');
  },

  startStageBattle: (stageId) => {
    const gs = get().gameState;
    if (!gs) return;
    const party = getActivePartyUnits(gs);
    if (party.length === 0) {
      get().notify('请先在驿馆编入出战角色！', 'warn');
      return;
    }
    const { state } = createBattle(party, stageId, gs.inventory);
    const defaultTarget = pickDefaultEnemyTarget(state);
    set({
      screen: 'battle',
      battle: state,
      isAnimating: false,
      selectedTargetId: defaultTarget,
      battleSummary: null,
    });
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
    // 爬塔每层开战前帮队伍休整至满态，聚焦纯策略构筑考验
    const rested = restAtTavern(gs);
    persistAutoSave(rested);
    const { state } = createTowerBattle(getActivePartyUnits(rested), floor, rested.inventory);
    const defaultTarget = pickDefaultEnemyTarget(state);
    set({
      gameState: rested,
      screen: 'battle',
      battle: state,
      isAnimating: false,
      selectedTargetId: defaultTarget,
      battleSummary: null,
    });
    battleBus.emit('battle:sync', state);
    battleBus.emit('battle:selectTarget', defaultTarget);
    if (state.phase === 'enemy_turn') {
      window.setTimeout(() => get().stepEnemyTurn(), 260);
    } else if (state.phase === 'player_input' && get().autoBattle) {
      scheduleAutoPlayerAction(get, state.battleId);
    }
  },

  onPhaserBattleReady: () => {
    const { battle, selectedTargetId, autoBattle } = get();
    if (!battle) return;
    battleBus.emit('battle:sync', battle);
    battleBus.emit('battle:selectTarget', selectedTargetId);
    if (battle.phase === 'enemy_turn') {
      window.setTimeout(() => get().stepEnemyTurn(), 260);
    } else if (battle.phase === 'player_input' && autoBattle) {
      scheduleAutoPlayerAction(get, battle.battleId);
    }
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
    const { battle, isAnimating } = get();
    if (next && battle && !isAnimating && battle.phase === 'player_input') {
      scheduleAutoPlayerAction(get, battle.battleId);
    }
  },

  dispatchBattleCommand: (command) => {
    const { battle, isAnimating, battleSpeed } = get();
    if (!battle || isAnimating || battle.phase !== 'player_input') return;

    let result;
    try {
      result = executeBattleCommand(battle, command);
    } catch (err) {
      get().notify(err instanceof Error ? err.message : '操作无效', 'warn');
      return;
    }

    const battleId = battle.battleId;
    set({ isAnimating: true });
    battleBus.emit('battle:playBatch', {
      events: result.events,
      nextState: result.state,
      speedMultiplier: battleSpeed,
      onComplete: () => {
        if (get().battle?.battleId !== battleId) return;
        const nextBattle = result.state;
        let nextTarget = get().selectedTargetId;
        if (!nextBattle.units.some((u) => u.uid === nextTarget && u.alive)) {
          nextTarget = pickDefaultEnemyTarget(nextBattle);
        }
        set({ battle: nextBattle, isAnimating: false, selectedTargetId: nextTarget });
        battleBus.emit('battle:selectTarget', nextTarget);
        finalizeOrContinueBattle(get, set, nextBattle);
      },
    });
  },

  stepEnemyTurn: () => {
    const { battle, isAnimating, battleSpeed } = get();
    if (!battle || isAnimating || battle.phase !== 'enemy_turn') return;

    const result = advanceEnemyTurn(battle);
    const battleId = battle.battleId;
    set({ isAnimating: true });
    battleBus.emit('battle:playBatch', {
      events: result.events,
      nextState: result.state,
      speedMultiplier: battleSpeed,
      onComplete: () => {
        if (get().battle?.battleId !== battleId) return;
        const nextBattle = result.state;
        let nextTarget = get().selectedTargetId;
        if (!nextBattle.units.some((u) => u.uid === nextTarget && u.alive)) {
          nextTarget = pickDefaultEnemyTarget(nextBattle);
        }
        set({ battle: nextBattle, isAnimating: false, selectedTargetId: nextTarget });
        battleBus.emit('battle:selectTarget', nextTarget);
        finalizeOrContinueBattle(get, set, nextBattle);
      },
    });
  },

  closeBattleAndReturnTown: () => {
    const summary = get().battleSummary;
    const postStory = summary?.outcome === 'victory' ? summary.postStoryId : undefined;
    set({
      screen: 'town',
      battle: null,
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
    const currentStageId = currentBattle.stageId;
    const rested = restAtTavern(gs);
    persistAutoSave(rested);
    set({ gameState: rested });
    const { state } = createBattle(getActivePartyUnits(rested), currentStageId, rested.inventory);
    const defaultTarget = pickDefaultEnemyTarget(state);
    set({
      battle: state,
      battleSummary: null,
      isAnimating: false,
      selectedTargetId: defaultTarget,
    });
    battleBus.emit('battle:sync', state);
    battleBus.emit('battle:selectTarget', defaultTarget);
    if (state.phase === 'enemy_turn') {
      window.setTimeout(() => get().stepEnemyTurn(), 260);
    } else if (state.phase === 'player_input' && get().autoBattle) {
      scheduleAutoPlayerAction(get, state.battleId);
    }
  },
}));

/** 若开启自动打怪且轮到我方操作，延迟一拍触发智能指令 */
function scheduleAutoPlayerAction(get: () => GameStore, battleId: string): void {
  const delay = get().battleSpeed === 2 ? 120 : 240;
  window.setTimeout(() => {
    const { battle, isAnimating, autoBattle, dispatchBattleCommand } = get();
    if (!autoBattle || isAnimating || !battle || battle.battleId !== battleId) return;
    if (battle.phase !== 'player_input' || !battle.activeUnitId) return;
    const cmd = chooseAutoBattleCommand(battle, battle.activeUnitId);
    if (cmd) {
      dispatchBattleCommand(cmd);
    }
  }, delay);
}

function finalizeOrContinueBattle(
  get: () => GameStore,
  set: (partial: Partial<GameStore>) => void,
  nextBattle: BattleState,
): void {
  if (nextBattle.phase === 'enemy_turn') {
    const delay = get().battleSpeed === 2 ? 90 : 180;
    window.setTimeout(() => get().stepEnemyTurn(), delay);
    return;
  }

  if (nextBattle.phase === 'player_input' && get().autoBattle) {
    scheduleAutoPlayerAction(get, nextBattle.battleId);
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
    persistAutoSave(settled.state);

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
  } else if (nextBattle.phase === 'defeat') {
    const gs = get().gameState;
    if (gs && nextBattle.mode === 'stage') {
      const defeatRes = recordStageDefeat(gs, nextBattle.stageId);
      persistAutoSave(defeatRes.state);
      set({ gameState: defeatRes.state });
      // 在城郊「官道破贼」接连第 2 次落败时，直接切入《陌路赠贼》无名侠客隐藏奇遇替代普通战败弹窗！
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
}
