import {
  ALL_STAGES,
  calculateCaptureChance,
  getBattleItemEffect,
  getBattleReviveYuanbaoCost,
  getEffectiveSkillDef,
  getSkillDef,
  getSkillMasteryMeta,
  isStageUnlocked,
  ITEMS,
  MAX_BATTLE_REVIVES,
  type BattleUnit,
  type ItemDef,
  type SkillDef,
} from '@sanguo/core';
import {
  AlertOctagon,
  ArrowRight,
  Bot,
  FastForward,
  Flag,
  Heart,
  Info,
  Repeat,
  RotateCcw,
  ScrollText,
  Shield,
  Sparkles,
  Square,
  Swords,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type Phaser from 'phaser';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { InnateTraitBadge, STATUS_DISPLAY } from '../components/FactionBadge.js';
import { YuanbaoIcon } from '../components/YuanbaoIcon.js';
import { mountBattlePhaser, resizeBattlePhaser } from '../game/config.js';
import { battleBus } from '../game/eventBus.js';
import { useSoundMuted } from '../game/soundEngine.js';
import { useGameStore } from '../stores/useGameStore.js';
import { BattleEnemyInfo } from './BattleEnemyInfo.js';
import { controlHint, targetName } from './BattleTargets.js';

type ActionTab = 'skills' | 'capture' | 'items';

/** 为技能按钮提炼简明完整的中文要点，避免截断成省略号 */
function summarizeSkillBrief(sk: SkillDef): string {
  if (sk.kind === 'sacrifice') {
    const selfPct = Math.round((sk.selfMaxHpCostPercent ?? 0.35) * 100);
    const bossPct = Math.round((sk.bossMaxHpPercent ?? 0.14) * 1000) / 10;
    return `损己${selfPct}% · 伤BOSS ${bossPct}%生命`;
  }
  if (sk.id === 'huo_shao_liao_yuan') return '敌方全体火攻 + 灼烧';
  if (sk.id === 'hua_di_cheng_lao') return '禁锢破防 · 断任意大招';
  if (sk.id === 'feng_yan_chen_mo') return '沉默2回合 · 断法术大招';
  if (sk.id === 'zhen_tian_xuan_yun') return '震晕1回合 · 断任意大招';
  if (sk.id === 'xian_zhen_tie_bi') return '重撞眩晕破防 · 可断大';
  if (sk.id === 'hui_chun_shu') return '单体大回血 · 对绿圈友军';
  if (sk.id === 'qing_nang_ji_shi') return '恢复我方全体生命';
  if (sk.id === 'tie_bi_hu_xin') return '全队护盾 + 攻击鼓舞';
  if (sk.id === 'dao_zei_lian_ji') return '高速连续刺击 2 次';
  if (sk.id === 'qi_jin_qi_chu') return '龙胆三连刺 + 破防';
  if (sk.id === 'chi_bi_huo_hai') return '全体赤壁火海 + 3回合灼烧';
  if (sk.id === 'ba_zhen_qi_men') return '全体八阵沉默 + 破防';
  if (sk.id === 'po_jia_zhan') return '单体斩击 + 破防';
  if (sk.kind === 'basic') return '单体普攻 · 不耗真气';
  if (sk.targetType === 'all_enemies') return '攻击敌方全体';
  if (sk.targetType === 'all_allies') return '作用于我方全体';
  if (sk.targetType === 'single_ally') return '作用于绿圈选中友军';
  return '单体攻击 · 对红圈敌人';
}

export function BattleView() {
  const {
    gameState,
    battle,
    syncedBattleId,
    isAnimating,
    battleSpeed,
    autoBattle,
    autoTower,
    autoTowerRun,
    autoTowerNextFloor,
    selectedTargetId,
    battleSummary,
    onPhaserBattleReady,
    onPhaserBattleSynced,
    setSelectedTarget,
    notify,
    toggleBattleSpeed,
    toggleAutoBattle,
    toggleAutoTower,
    stopAutoTowerAndShowSummary,
    dispatchBattleCommand,
    closeBattleAndReturnTown,
    retryCurrentStage,
    doReviveInBattleWithYuanbao,
    doSwitchRegion,
    startStageBattle,
    startTowerBattle,
  } = useGameStore();

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const phaserRef = useRef<Phaser.Game | null>(null);
  const [mountVersion, setMountVersion] = useState(0);
  const [stageReady, setStageReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [actionTab, setActionTab] = useState<ActionTab>('skills');
  const [selectedAllyId, setSelectedAllyId] = useState<string | null>(null);
  const [lastAllyUid, setLastAllyUid] = useState<string | null>(null);
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [showLogs, setShowLogs] = useState(false);
  const [soundMuted, toggleSoundMute] = useSoundMuted();

  // 挂载 Phaser 3 舞台：等待首帧真实布局尺寸 + 仅按本场角色按需加载 + 监听尺寸变化与上下文丢失/恢复
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    let cancelled = false;
    let game: Phaser.Game | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let canvasEl: HTMLCanvasElement | null = null;

    setStageReady(false);
    setContextLost(false);

    const unsubReady = battleBus.on('phaser:ready', () => {
      if (cancelled) return;
      setStageReady(true);
      onPhaserBattleReady();
    });
    const unsubSynced = battleBus.on('phaser:battleSynced', (battleId) => {
      if (cancelled) return;
      setStageReady(true);
      onPhaserBattleSynced(battleId);
    });

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      if (cancelled) return;
      setContextLost(false);
      onPhaserBattleReady();
    };

    const rafId = window.requestAnimationFrame(() => {
      if (cancelled || !host) return;
      const initialBattle = useGameStore.getState().battle;
      const requiredKeys = Array.from(
        new Set((initialBattle?.units ?? []).map((u) => u.appearance.textureKey)),
      );

      game = mountBattlePhaser(host, requiredKeys);
      phaserRef.current = game;

      canvasEl = host.querySelector('canvas');
      if (canvasEl) {
        canvasEl.addEventListener('webglcontextlost', handleContextLost, false);
        canvasEl.addEventListener('webglcontextrestored', handleContextRestored, false);
      }

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver((entries) => {
          const rect = entries[0]?.contentRect;
          if (!rect || !game) return;
          const w = Math.floor(rect.width);
          const h = Math.floor(rect.height);
          if (w > 40 && h > 40) {
            resizeBattlePhaser(game, w, h);
          }
        });
        resizeObserver.observe(host);
      }
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      unsubReady();
      unsubSynced();
      resizeObserver?.disconnect();
      if (canvasEl) {
        canvasEl.removeEventListener('webglcontextlost', handleContextLost);
        canvasEl.removeEventListener('webglcontextrestored', handleContextRestored);
      }
      if (game) {
        game.destroy(true);
      }
      battleBus.clearSceneListeners();
      phaserRef.current = null;
    };
  }, [mountVersion, onPhaserBattleReady, onPhaserBattleSynced]);

  const activeUnit: BattleUnit | null = useMemo(() => {
    if (!battle || !battle.activeUnitId) return null;
    return battle.units.find((u) => u.uid === battle.activeUnitId) ?? null;
  }, [battle]);

  const aliveEnemies = useMemo(
    () => (battle ? battle.units.filter((u) => u.side === 'enemy' && u.alive) : []),
    [battle],
  );
  const allies = useMemo(
    () => (battle ? battle.units.filter((u) => u.side === 'ally') : []),
    [battle],
  );

  // 红圈敌方目标：优先采用玩家单击选中的敌人，否则自动默认锁定首位存活敌人
  const effectiveEnemyTarget = useMemo(
    () => aliveEnemies.find((e) => e.uid === selectedTargetId) ?? aliveEnemies[0] ?? null,
    [aliveEnemies, selectedTargetId],
  );

  // 是否需要展示我方绿圈（在丹药页、当前行动角色拥有单体友方治疗技、或玩家主动单击选中了友军时）
  const hasAllySkill = Boolean(
    activeUnit?.side === 'ally' &&
      activeUnit.skillIds.some((id) => getSkillDef(id).targetType === 'single_ally'),
  );

  // 绿圈友方目标：优先用玩家单击选中的友军；未选时在需要奶人/用药场景自动对准最需要治疗的友军
  const effectiveAllyTarget = useMemo(() => {
    const explicit = allies.find((a) => a.uid === selectedAllyId);
    if (explicit) return explicit;
    if (actionTab !== 'items' && !hasAllySkill) return null;
    const aliveAllies = allies.filter((a) => a.alive);
    if (aliveAllies.length === 0) return allies[0] ?? null;
    return [...aliveAllies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  }, [allies, selectedAllyId, actionTab, hasAllySkill]);

  const inspectedEnemy = aliveEnemies.find((e) => e.uid === inspectedId);
  const isBattleSynced = stageReady && syncedBattleId === battle?.battleId;
  const canPlayerAct =
    isBattleSynced &&
    !contextLost &&
    !isAnimating &&
    !autoBattle &&
    battle?.phase === 'player_input' &&
    Boolean(activeUnit && activeUnit.side === 'ally');

  // 换场时清理敌情卡和战报抽屉
  useEffect(() => {
    setInspectedId(null);
    setShowLogs(false);
    setSelectedAllyId(null);
    setLastAllyUid(null);
  }, [battle?.battleId]);

  // 记住最近一次行动的我方英雄，敌方回合时保留其置灰技能区以实现视觉零闪烁、零跳动
  useEffect(() => {
    if (activeUnit?.side === 'ally') {
      setLastAllyUid(activeUnit.uid);
    }
  }, [activeUnit?.uid, activeUnit?.side]);

  // 底部技能区实际展示的我方角色（轮到我方显示当前行动者，敌方行动时保留上一位我方置灰）
  const displayAllyUnit: BattleUnit | null = useMemo(() => {
    if (activeUnit?.side === 'ally') return activeUnit;
    if (lastAllyUid) {
      const matched = allies.find((a) => a.uid === lastAllyUid);
      if (matched) return matched;
    }
    return allies.find((a) => a.alive) ?? allies[0] ?? null;
  }, [activeUnit, lastAllyUid, allies]);

  // 计算未来出手顺序预览（最多展示 6 位存活单位：当前行动者 + 后续队列）
  const turnPreviewUnits: BattleUnit[] = useMemo(() => {
    if (!battle) return [];
    const byId = new Map(battle.units.map((u) => [u.uid, u]));
    const result: BattleUnit[] = [];
    const seen = new Set<string>();
    const pushIfAlive = (uid: string | null | undefined) => {
      if (!uid || seen.has(uid)) return;
      const u = byId.get(uid);
      if (!u || !u.alive) return;
      seen.add(uid);
      result.push(u);
    };

    pushIfAlive(battle.activeUnitId);
    const startIdx = Math.max(0, battle.turnCursor);
    for (let i = startIdx; i < battle.turnOrder.length && result.length < 6; i += 1) {
      pushIfAlive(battle.turnOrder[i]);
    }
    // 本回合剩余不足 6 人时，按速度降序补齐下回合预估出手顺序
    if (result.length < 6) {
      const speedSorted = [...battle.units]
        .filter((u) => u.alive)
        .sort((a, b) => b.spd - a.spd);
      for (const u of speedSorted) {
        if (result.length >= 6) break;
        pushIfAlive(u.uid);
      }
    }
    return result;
  }, [battle]);

  // 同步双色选圈：敌方红圈 + 友方绿圈同时清晰呈现在 Phaser 战场上
  useEffect(() => {
    if (!isBattleSynced || contextLost) return;
    battleBus.emit('battle:selectTargets', {
      enemyId: effectiveEnemyTarget?.uid ?? null,
      allyId: effectiveAllyTarget?.uid ?? null,
    });
  }, [effectiveEnemyTarget?.uid, effectiveAllyTarget?.uid, isBattleSynced, contextLost]);

  // 单击战场角色：敌人只切换红圈选中，友军切换绿圈选中（绝不弹遮挡窗口）
  const handleUnitClick = useCallback(
    (unit: BattleUnit) => {
      if (unit.side === 'enemy') {
        if (!unit.alive) return;
        setSelectedTarget(unit.uid);
        setInspectedId(null);
      } else {
        setSelectedAllyId(unit.uid);
        setInspectedId(null);
      }
    },
    [setSelectedTarget],
  );

  // 长按战场敌人：弹出完整清晰的敌人情报卡片
  const handleUnitLongPress = useCallback(
    (unit: BattleUnit) => {
      if (unit.side !== 'enemy' || !unit.alive) return;
      setShowLogs(false);
      setSelectedTarget(unit.uid);
      setInspectedId(unit.uid);
    },
    [setSelectedTarget],
  );

  useEffect(() => {
    const unsubClick = battleBus.on('phaser:unitClicked', (uid) => {
      const unit = battle?.units.find((u) => u.uid === uid);
      if (unit) handleUnitClick(unit);
    });
    const unsubLongPress = battleBus.on('phaser:unitLongPressed', (uid) => {
      const unit = battle?.units.find((u) => u.uid === uid);
      if (unit) handleUnitLongPress(unit);
    });
    return () => {
      unsubClick();
      unsubLongPress();
    };
  }, [battle, handleUnitClick, handleUnitLongPress]);

  if (!battle) return null;

  const chargingBoss = aliveEnemies.find((u) => u.charging);
  const isActorSilenced = Boolean(
    activeUnit?.statuses.some((s) => s.type === 'silence' && s.remainingTurns > 0),
  );

  const usableConsumables = Object.entries(battle.inventory)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ item: ITEMS[id], qty }))
    .filter((e) => e.item && e.item.category === 'consumable');

  const usableTalismans = Object.entries(battle.inventory)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ item: ITEMS[id], qty }))
    .filter((e) => e.item && e.item.category === 'talisman');

  // 点击技能：直接一键施放，彻底告别二次确认弹窗！
  const handleCastSkill = (sk: SkillDef) => {
    if (!canPlayerAct || !activeUnit) return;
    setShowLogs(false);
    setInspectedId(null);

    let targetId: string | undefined;
    if (sk.targetType === 'single_enemy') {
      if (!effectiveEnemyTarget) {
        notify('请先单击战场上的敌人作为目标！', 'warn');
        return;
      }
      targetId = effectiveEnemyTarget.uid;
    } else if (sk.targetType === 'single_ally') {
      // 优先作用于绿色圈圈选中的存活友军，否则自动奶血量比例最低的友军
      const aliveAllies = allies.filter((a) => a.alive);
      const picked =
        effectiveAllyTarget && effectiveAllyTarget.alive
          ? effectiveAllyTarget
          : [...aliveAllies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (!picked) return;
      targetId = picked.uid;
    }

    dispatchBattleCommand({
      type: 'skill',
      actorId: activeUnit.uid,
      skillId: sk.id,
      targetId,
    });
  };

  // 点击丹药：群体丹药一键对全体存活友军生效；单体丹药对绿圈友军一键生效（无二次确认）
  const handleUseItem = (item: ItemDef) => {
    if (!canPlayerAct || !activeUnit) return;
    setShowLogs(false);
    setInspectedId(null);

    if (item.targetAllAllies) {
      const hasValid = allies.some((u) => u.alive && !getBattleItemEffect(item, u).reason);
      if (!hasValid) {
        notify('全队状态已满，暂不需要使用群体丹药。', 'warn');
        return;
      }
      dispatchBattleCommand({
        type: 'item',
        actorId: activeUnit.uid,
        itemId: item.id,
      });
      return;
    }

    let target: BattleUnit | null = effectiveAllyTarget;
    if (!target || getBattleItemEffect(item, target).reason) {
      const validAllies = allies.filter((u) => !getBattleItemEffect(item, u).reason);
      if (validAllies.length === 1) {
        target = validAllies[0];
        setSelectedAllyId(target.uid);
      } else if (validAllies.length === 0) {
        notify(
          item.revive ? '当前无人阵亡，无需使用还魂散。' : '全队状态已满，暂不需要用药。',
          'warn',
        );
        return;
      } else {
        const reason = target ? getBattleItemEffect(item, target).reason : '请先单击要施药的友军（亮绿圈）';
        notify(`${reason}，请先单击场上对应友军！`, 'warn');
        return;
      }
    }

    dispatchBattleCommand({
      type: 'item',
      actorId: activeUnit.uid,
      itemId: item.id,
      targetId: target.uid,
    });
  };

  const hasTopBanner = Boolean(
    (battle.mode === 'tower' && (autoTower || autoTowerNextFloor !== null)) ||
      chargingBoss?.charging,
  );

  // 主线胜利时的下一关推荐（已解锁且无阻塞剧情时提供一键直推）
  const nextMainStage = useMemo(() => {
    if (!battleSummary || battleSummary.outcome !== 'victory' || battleSummary.mode !== 'stage') {
      return null;
    }
    if (!gameState || battleSummary.postStoryId) return null;
    const idx = ALL_STAGES.findIndex((s) => s.id === battleSummary.stageId);
    if (idx < 0 || idx + 1 >= ALL_STAGES.length) return null;
    const candidate = ALL_STAGES[idx + 1];
    return isStageUnlocked(gameState, candidate.id) ? candidate : null;
  }, [battleSummary, gameState]);

  return (
    <div className="battle-view app-full-h flex flex-col overflow-hidden bg-[#131822] text-[#f8f4ec] safe-top safe-bottom">
      {/* 顶部单行高清战况控制条（固定高度，绝不折行） */}
      <header className="col-span-full flex h-11 shrink-0 items-center justify-between gap-1.5 border-b border-[#2c3547] bg-[#161d2b] px-2.5 sm:px-3">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {battle.mode === 'tower' && battle.towerFloor ? (
            <>
              <span className="font-title min-w-0 truncate text-sm text-[#fdf6e3] sm:hidden">
                试炼塔·第{battle.towerFloor}层
              </span>
              <span className="font-title hidden min-w-0 truncate text-base text-[#fdf6e3] sm:inline">
                {battle.stageName}
              </span>
            </>
          ) : (
            <span className="font-title min-w-0 truncate text-sm text-[#fdf6e3] sm:text-base">
              {battle.stageName}
            </span>
          )}
          <span className="shrink-0 whitespace-nowrap rounded bg-[#c68b2c]/25 px-1.5 py-0.5 text-[11px] font-bold text-[#f4d58d] tabular-nums sm:text-xs">
            第{battle.round}回合
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {battle.mode === 'tower' && (
            <button
              type="button"
              onClick={toggleAutoTower}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-1 text-xs font-bold active:scale-95 sm:px-2 ${
                autoTower
                  ? 'border-amber-300 bg-amber-600 text-white shadow-sm'
                  : 'border-[#3a455c] bg-[#212a3d] text-[#cbd5e1]'
              }`}
            >
              <Repeat className="h-3.5 w-3.5 shrink-0" />
              <span>{autoTower ? '连爬中' : '连爬'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleAutoBattle}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-xs font-bold active:scale-95 ${
              autoBattle
                ? 'border-emerald-400 bg-emerald-700 text-white shadow-sm'
                : 'border-[#3a455c] bg-[#212a3d] text-[#cbd5e1]'
            }`}
          >
            <Bot className="h-3.5 w-3.5 shrink-0" />
            <span>{autoBattle ? '自动中' : '自动'}</span>
          </button>
          <button
            type="button"
            onClick={toggleBattleSpeed}
            title="切换战斗倍速（1x / 2x / 3x / 5x）"
            className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-lg border px-2 py-1 text-xs font-bold active:scale-95 tabular-nums ${
              battleSpeed >= 5
                ? 'border-amber-300 bg-amber-600 text-white shadow-sm'
                : battleSpeed >= 3
                  ? 'border-amber-400/80 bg-[#3a2a12] text-[#fde047]'
                  : 'border-[#3a455c] bg-[#212a3d] text-[#f4d58d]'
            }`}
          >
            <FastForward className="h-3.5 w-3.5 shrink-0" />
            {battleSpeed}x
          </button>
          <button
            type="button"
            title={soundMuted ? '开启音效' : '关闭音效'}
            aria-label={soundMuted ? '开启音效' : '关闭音效'}
            onClick={toggleSoundMute}
            className={`inline-flex items-center justify-center rounded-lg border px-1.5 py-1 text-xs font-bold active:scale-95 ${
              soundMuted
                ? 'border-[#3a455c] bg-[#212a3d] text-[#64748b]'
                : 'border-[#3a455c] bg-[#212a3d] text-[#fde68a]'
            }`}
          >
            {soundMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            title="战报记录"
            aria-label="战报记录"
            onClick={() => {
              setInspectedId(null);
              setShowLogs((v) => !v);
            }}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#3a455c] bg-[#212a3d] px-2 py-1 text-xs font-bold text-[#e2e8f0] active:scale-95"
          >
            <ScrollText className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">战报</span>
          </button>
          <button
            type="button"
            title="撤退回城"
            aria-label="撤退回城"
            onClick={() => closeBattleAndReturnTown()}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-500/40 bg-rose-950/60 px-2 py-1 text-xs font-bold text-rose-200 active:scale-95"
          >
            <Flag className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">撤退</span>
          </button>
        </div>
      </header>

      {/* 中央 Phaser 3 WebGL Q 版战场舞台（横幅与出手条均采用绝对悬浮，彻底防止画布 Resize 晃动） */}
      <div className="battle-field relative w-full flex-1 min-h-[110px] overflow-hidden">
        <div
          ref={canvasHostRef}
          onContextMenu={(e) => e.preventDefault()}
          className="phaser-stage h-full w-full"
        />

        {/* 悬浮横幅层：爬塔连爬 & BOSS 蓄力预警（不占文档流，绝不挤压画布高度） */}
        {hasTopBanner && (
          <div className="absolute inset-x-2 top-2 z-10 flex flex-col gap-1">
            {battle.mode === 'tower' && (autoTower || autoTowerNextFloor !== null) && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/45 bg-emerald-900/92 px-2.5 py-1 text-xs font-bold text-emerald-50 shadow-lg backdrop-blur-sm">
                <div className="flex min-w-0 items-center gap-1.5 tabular-nums">
                  <Repeat className="h-3.5 w-3.5 shrink-0 animate-spin text-amber-300 [animation-duration:3s]" />
                  <span className="truncate">
                    {autoTowerNextFloor !== null
                      ? `第 ${battle.towerFloor ?? ''} 层大捷！即将自动进军第 ${autoTowerNextFloor} 层…`
                      : `自动连爬中 · 第 ${battle.towerFloor ?? ''} 层`}
                    {autoTowerRun && autoTowerRun.floorsCleared > 0
                      ? `（已破 ${autoTowerRun.floorsCleared} 层 · +${autoTowerRun.gold}铜）`
                      : ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={stopAutoTowerAndShowSummary}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-rose-300/50 bg-rose-700/90 px-2 py-0.5 text-[11px] font-extrabold text-white active:scale-95"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                  停止
                </button>
              </div>
            )}

            {chargingBoss?.charging && (
              <div className="flex items-center gap-1.5 rounded-xl border border-rose-300/60 bg-rose-800/92 px-2.5 py-1 text-xs font-bold text-white shadow-lg backdrop-blur-sm">
                <AlertOctagon className="h-4 w-4 shrink-0 animate-pulse text-amber-300" />
                <span className="truncate">{chargingBoss.charging.warningText}</span>
              </div>
            )}
          </div>
        )}

        {/* 左上角极简出手顺序条（点击头像可直接选中对应敌/友目标） */}
        {isBattleSynced && !contextLost && !inspectedEnemy && !showLogs && turnPreviewUnits.length > 0 && (
          <div
            className={`absolute left-2 z-10 flex items-center gap-1 rounded-full border border-[#c68b2c]/35 bg-[#101624]/80 px-2 py-1 backdrop-blur-sm ${
              hasTopBanner ? 'top-11' : 'top-2'
            }`}
          >
            <span className="text-[10px] font-extrabold text-[#f4d58d]">序</span>
            {turnPreviewUnits.map((u, idx) => {
              const isCurrent = idx === 0 && u.uid === battle.activeUnitId;
              const isEnemy = u.side === 'enemy';
              return (
                <button
                  key={u.uid}
                  type="button"
                  title={`${isEnemy ? '敌方' : '我方'}：${u.name}（速度 ${u.spd}）`}
                  onClick={() => handleUnitClick(u)}
                  className={`relative rounded-full border-2 p-0.5 transition active:scale-95 ${
                    isCurrent
                      ? 'scale-110 border-[#fde047] bg-[#fde047]/20 shadow'
                      : isEnemy
                        ? 'border-rose-400/80 bg-rose-950/60 opacity-90'
                        : 'border-emerald-400/80 bg-emerald-950/60 opacity-90'
                  }`}
                >
                  <ChibiAvatar appearance={u.appearance} size={20} />
                  {u.charging && (
                    <span className="absolute -right-0.5 -top-0.5 h-2 w-2 animate-ping rounded-full bg-rose-500" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* 战场右上角极简手势提示（仅宽屏或无顶部横幅时显示，避免拥挤） */}
        {isBattleSynced && !contextLost && !inspectedEnemy && !showLogs && !hasTopBanner && (
          <div className="pointer-events-none absolute right-2 top-2 hidden rounded-full bg-black/45 px-2.5 py-0.5 text-[11px] font-semibold text-[#e2e8f0]/90 backdrop-blur-sm sm:block">
            单击选目标 · 长按或点 ℹ 查敌情
          </div>
        )}

        {!isBattleSynced && !contextLost && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#131b2b]/85 text-sm font-bold text-[#f4d58d]">
            正在列阵开战…
          </div>
        )}

        {contextLost && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#131b2b]/95 p-4 text-center">
            <p className="text-sm font-bold text-amber-200">
              移动端后台切换导致画面上下文中断
            </p>
            <button
              type="button"
              onClick={() => {
                setContextLost(false);
                retryCurrentStage();
                setMountVersion((v) => v + 1);
              }}
              className="rounded-xl bg-[#b8332a] px-4 py-2 text-sm font-bold text-white active:scale-95"
            >
              重新载入本场战斗
            </button>
          </div>
        )}

        {/* 悬浮最新一行战报速览 */}
        {battle.logs.length > 0 && !showLogs && !inspectedEnemy && (
          <div className="battle-log-preview pointer-events-none absolute inset-x-2 bottom-2 flex justify-center">
            <div className="max-w-xl truncate rounded-full border border-[#c68b2c]/40 bg-[#101520]/85 px-3.5 py-1 text-xs font-semibold text-[#f8f4ec] backdrop-blur">
              {battle.logs[battle.logs.length - 1]}
            </div>
          </div>
        )}

        {/* 长按或点击 ℹ 后弹出的完整清晰敌情卡 */}
        {inspectedEnemy && !showLogs && !contextLost && (
          <BattleEnemyInfo
            key={inspectedEnemy.uid}
            enemy={inspectedEnemy}
            onClose={() => setInspectedId(null)}
          />
        )}

        {/* 滚动文字战报抽屉 */}
        {showLogs && (
          <div className="absolute inset-2 z-20 flex flex-col overflow-hidden rounded-2xl border border-[#c68b2c]/50 bg-[#121723]/95 shadow-2xl backdrop-blur">
            <div className="flex items-center justify-between border-b border-[#2c3547] px-3.5 py-2">
              <span className="text-sm font-bold text-[#f4d58d]">战阵记录</span>
              <button
                type="button"
                onClick={() => setShowLogs(false)}
                className="rounded-lg p-1 text-[#cbd5e1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-3 text-xs leading-relaxed text-[#e2e8f0]">
              {battle.logs.map((line, i) => (
                <p key={`${i}_${line}`}>{line}</p>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 底部定高极简操作 HUD：全阶段高度锁定零抖动，敌方行动时保留置灰技能区绝不闪烁 */}
      <section className="@container flex shrink-0 flex-col border-t-2 border-[#c68b2c]/50 bg-[#18202f] px-2.5 pb-2 pt-1.5 battle-short:py-1">
        <div className="mx-auto flex w-full max-w-4xl flex-1 min-h-0 flex-col gap-1.5">
          {/* 1. 单行固定高度行动角色 + 红/绿圈目标栏（严禁 flex-wrap 折行） */}
          <div className="flex h-[46px] shrink-0 flex-nowrap items-center justify-between gap-2 overflow-hidden rounded-xl border border-[#2f3b52] bg-[#121826] px-2">
            {activeUnit ? (
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <div className="shrink-0">
                  <ChibiAvatar appearance={activeUnit.appearance} size={34} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-nowrap items-center gap-1 overflow-hidden">
                    <span
                      className={`truncate text-xs font-bold sm:text-sm ${
                        activeUnit.side === 'ally' ? 'text-white' : 'text-amber-300'
                      }`}
                    >
                      {activeUnit.side === 'ally' ? activeUnit.name : `敌方·${activeUnit.name}`}
                    </span>
                    {activeUnit.statuses.slice(0, 2).map((st) => {
                      const meta = STATUS_DISPLAY[st.type];
                      return (
                        <span
                          key={st.type}
                          className={`shrink-0 rounded px-1 py-0.5 text-[10px] font-bold leading-none ${meta.cls}`}
                        >
                          {meta.name}{st.remainingTurns}
                        </span>
                      );
                    })}
                  </div>
                  <div className="mt-0.5 flex flex-nowrap items-center gap-2.5 text-[11px] font-bold leading-none tabular-nums">
                    <span className="text-emerald-400">
                      生 {activeUnit.hp}/{activeUnit.maxHp}
                    </span>
                    <span className="text-sky-400">
                      气 {activeUnit.mp}/{activeUnit.maxMp}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex min-w-0 flex-1 items-center gap-2 text-xs font-bold text-[#cbd5e1]">
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#f4d58d]" />
                <span className="truncate">战局演出中……</span>
              </div>
            )}

            {/* 右侧单行红/绿圈目标（含一键 ℹ 查敌情按钮，不折行） */}
            <div className="flex shrink-0 items-center gap-1 text-[11px] font-bold">
              {effectiveEnemyTarget && (
                <button
                  type="button"
                  title="点击查看当前红圈敌人详细情报"
                  onClick={() => {
                    setShowLogs(false);
                    setInspectedId((prev) =>
                      prev === effectiveEnemyTarget.uid ? null : effectiveEnemyTarget.uid,
                    );
                  }}
                  className="inline-flex max-w-[116px] items-center gap-1 rounded-lg border border-rose-400/55 bg-rose-950/70 px-1.5 py-1 text-rose-100 active:scale-95 sm:max-w-[156px]"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                  <span className="truncate">{effectiveEnemyTarget.name}</span>
                  <Info className="h-3 w-3 shrink-0 text-amber-300" />
                </button>
              )}
              {effectiveAllyTarget && (
                <span className="hidden max-w-[92px] items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-950/60 px-1.5 py-1 text-emerald-200 sm:inline-flex">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  <span className="truncate">{effectiveAllyTarget.name}</span>
                </span>
              )}
            </div>
          </div>

          {/* 2. 动作模式切换栏（绝技 / 招降 / 丹药 / 防御回气，固定高度） */}
          <div className="grid h-8 shrink-0 grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => setActionTab('skills')}
              className={`flex items-center justify-center gap-1 rounded-lg text-xs font-bold ${
                actionTab === 'skills'
                  ? 'bg-[#b8332a] text-white'
                  : 'bg-[#222c40] text-[#cbd5e1]'
              }`}
            >
              <Swords className="h-3.5 w-3.5 shrink-0" />
              绝技
            </button>
            <button
              type="button"
              onClick={() => setActionTab('capture')}
              className={`flex items-center justify-center gap-1 rounded-lg text-xs font-bold ${
                actionTab === 'capture'
                  ? 'bg-[#c68b2c] text-slate-950'
                  : 'bg-[#222c40] text-[#cbd5e1]'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" />
              招降
            </button>
            <button
              type="button"
              onClick={() => setActionTab('items')}
              className={`flex items-center justify-center gap-1 rounded-lg text-xs font-bold ${
                actionTab === 'items'
                  ? 'bg-[#2a6f4e] text-white'
                  : 'bg-[#222c40] text-[#cbd5e1]'
              }`}
            >
              <Heart className="h-3.5 w-3.5 shrink-0" />
              丹药
            </button>
            <button
              type="button"
              disabled={!canPlayerAct || !activeUnit}
              onClick={() => {
                if (activeUnit) {
                  setInspectedId(null);
                  dispatchBattleCommand({ type: 'defend', actorId: activeUnit.uid });
                }
              }}
              className="flex items-center justify-center gap-1 rounded-lg border border-sky-400/40 bg-[#1c2b3d] text-xs font-bold text-sky-200 active:scale-95 disabled:opacity-40"
            >
              <Shield className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
              防御回气
            </button>
          </div>

          {/* 3. 固定高度主操作内容区（无论 2~5 技能、敌方回合或切换页签，外框高度 0px 抖动） */}
          <div className="battle-hud-body h-[138px] shrink-0 overflow-y-auto @min-[600px]:h-[76px] battle-short:h-[118px]">
            {/* 技能面板：保留置灰技能区，等高卡片单行简述 */}
            {actionTab === 'skills' && displayAllyUnit && (
              <div className="grid grid-cols-2 gap-1.5 @min-[600px]:grid-cols-4">
                {displayAllyUnit.skillIds.map((skillId) => {
                  const tier = displayAllyUnit.skillMastery?.[skillId] ?? 1;
                  const sk = getEffectiveSkillDef(skillId, tier);
                  const tierMeta = getSkillMasteryMeta(tier);
                  const cd = displayAllyUnit.cooldowns[skillId] ?? 0;
                  const isCurrentAllyTurn = Boolean(
                    canPlayerAct && activeUnit && activeUnit.uid === displayAllyUnit.uid,
                  );
                  const blockedBySilence = isCurrentAllyTurn && isActorSilenced && sk.kind !== 'basic';
                  const lackingMp = displayAllyUnit.mp < sk.mpCost;
                  const disabled = !isCurrentAllyTurn || cd > 0 || blockedBySilence || lackingMp;
                  const hint =
                    sk.targetType === 'single_enemy' && effectiveEnemyTarget
                      ? controlHint(sk, effectiveEnemyTarget)
                      : undefined;

                  return (
                    <button
                      key={skillId}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleCastSkill(sk)}
                      title={sk.description}
                      className={`flex h-[64px] flex-col items-start justify-between rounded-xl border px-2.5 py-1.5 text-left transition active:scale-[0.98] battle-short:h-[56px] ${
                        disabled
                          ? 'cursor-not-allowed border-[#2c3547] bg-[#141a26] opacity-45'
                          : sk.kind === 'sacrifice'
                            ? 'border-rose-400/70 bg-rose-950/60 hover:bg-rose-900/70'
                            : sk.kind === 'control'
                              ? 'border-purple-400/70 bg-purple-950/60 hover:bg-purple-900/70'
                              : sk.kind === 'heal'
                                ? 'border-emerald-400/70 bg-emerald-950/60 hover:bg-emerald-900/70'
                                : 'border-[#c68b2c]/50 bg-[#232c3f] hover:bg-[#2c374f]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <div className="flex min-w-0 items-center gap-1">
                          <span className="truncate text-[13px] font-bold leading-tight text-white">
                            {sk.name}
                          </span>
                          {sk.kind !== 'basic' && tier >= 2 && (
                            <span
                              className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-extrabold leading-none ${
                                tier === 4
                                  ? 'bg-amber-400 text-slate-950'
                                  : tier === 3
                                    ? 'bg-purple-500 text-white'
                                    : 'bg-sky-500 text-slate-950'
                              }`}
                            >
                              {tierMeta.name}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 whitespace-nowrap text-[11px] font-bold text-sky-300 tabular-nums">
                          {sk.mpCost > 0 ? `${sk.mpCost}气` : '免费'}
                        </span>
                      </div>

                      <span
                        className={`w-full truncate text-[11px] leading-tight ${
                          hint ? 'font-bold text-amber-300' : 'text-[#d6deeb]'
                        }`}
                      >
                        {blockedBySilence
                          ? '已沉默封禁'
                          : cd > 0
                            ? `冷却剩余 ${cd} 回合`
                            : lackingMp
                              ? '真气不足'
                              : hint ?? summarizeSkillBrief(sk)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* 招降面板（对红圈选中敌方一键招降） */}
            {actionTab === 'capture' && (
              <div className="flex min-h-full flex-col justify-center rounded-xl border border-[#3a455c] bg-[#121826] p-2.5">
                {!battle.allowCapture ? (
                  <p className="text-xs font-semibold text-amber-300">
                    【过关斩将 · 爬塔试炼】为纯策略武艺检验，禁止招降，请全力破阵赢取稀缺洗髓丹！
                  </p>
                ) : !effectiveEnemyTarget ? (
                  <p className="text-xs text-[#9aa5b8]">暂无可招降敌方目标。</p>
                ) : !effectiveEnemyTarget.capturable || effectiveEnemyTarget.isBoss ? (
                  <p className="text-xs font-semibold text-amber-300">
                    【{effectiveEnemyTarget.name}】为傲骨主线 BOSS，无法直接招降；单击场上其他小怪或名将切换红圈即可招降！
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                      <span className="font-bold text-white">
                        红圈目标：{targetName(effectiveEnemyTarget)}（剩余生命{' '}
                        {Math.round((effectiveEnemyTarget.hp / effectiveEnemyTarget.maxHp) * 100)}%）
                      </span>
                      <span className="text-[#f4d58d]">血越残、带控制成功率越高</span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={!canPlayerAct || !activeUnit}
                        onClick={() =>
                          activeUnit &&
                          dispatchBattleCommand({
                            type: 'capture',
                            actorId: activeUnit.uid,
                            targetId: effectiveEnemyTarget.uid,
                          })
                        }
                        className="rounded-xl border border-amber-400/60 bg-[#2a2315] px-3 py-1.5 text-xs font-bold text-amber-200 active:scale-95 disabled:opacity-40 tabular-nums"
                      >
                        徒手招降（{Math.round(calculateCaptureChance(effectiveEnemyTarget) * 100)}%）
                      </button>

                      {usableTalismans.map(({ item, qty }) => {
                        const pct = Math.round(
                          calculateCaptureChance(effectiveEnemyTarget, item.id) * 100,
                        );
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={!canPlayerAct || !activeUnit}
                            onClick={() =>
                              activeUnit &&
                              dispatchBattleCommand({
                                type: 'capture',
                                actorId: activeUnit.uid,
                                targetId: effectiveEnemyTarget.uid,
                                itemId: item.id,
                              })
                            }
                            className="rounded-xl bg-[#c68b2c] px-3 py-1.5 text-xs font-extrabold text-slate-950 active:scale-95 disabled:opacity-40 tabular-nums"
                          >
                            用{item.name} ×{qty}（{pct}%）
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 丹药补给面板（对绿圈选中友军直接生效，零二次确认） */}
            {actionTab === 'items' && (
              <div className="min-h-full space-y-1.5 rounded-xl border border-[#3a455c] bg-[#121826] p-2">
                {!battle.allowItems ? (
                  <p className="text-xs text-amber-300">本场战斗禁止使用丹药。</p>
                ) : usableConsumables.length === 0 ? (
                  <p className="text-xs text-[#9aa5b8]">行囊暂无补给丹药，战后可前往城池商铺采购。</p>
                ) : (
                  <>
                    {/* 友军绿圈快捷点选条 */}
                    <div className="flex flex-wrap items-center gap-1 text-[11px]">
                      <span className="font-bold text-emerald-300">目标：</span>
                      {allies.map((ally) => {
                        const picked = effectiveAllyTarget?.uid === ally.uid;
                        return (
                          <button
                            key={ally.uid}
                            type="button"
                            onClick={() => setSelectedAllyId(ally.uid)}
                            className={`rounded-md border px-1.5 py-0.5 font-bold tabular-nums transition ${
                              picked
                                ? 'border-emerald-400 bg-emerald-700 text-white'
                                : 'border-[#3a455c] bg-[#1e2738] text-[#cbd5e1]'
                            }`}
                          >
                            {ally.name} {ally.alive ? `${ally.hp}/${ally.maxHp}` : '阵亡'}
                          </button>
                        );
                      })}
                    </div>

                    {/* 紧凑丹药直用按钮 */}
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {usableConsumables.map(({ item, qty }) => {
                        const available = allies.some((u) => !getBattleItemEffect(item, u).reason);
                        const hpLabel = item.healHpPercent
                          ? `${Math.round(item.healHpPercent * 100)}%血${item.healHp ? `(底${item.healHp})` : ''}`
                          : item.healHp
                            ? `血+${item.healHp}`
                            : '';
                        const mpLabel = item.healMpPercent
                          ? `${Math.round(item.healMpPercent * 100)}%气`
                          : item.healMp
                            ? `气+${item.healMp}`
                            : '';
                        const effect = item.revive
                          ? `复活回 ${hpLabel}`
                          : [
                              item.targetAllAllies ? '全队' : '',
                              hpLabel,
                              mpLabel,
                              item.cleanseDebuffs ? '净异常' : '',
                            ]
                              .filter(Boolean)
                              .join(' · ');
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={!canPlayerAct || !available}
                            onClick={() => handleUseItem(item)}
                            className={`flex flex-col items-start rounded-xl border px-2.5 py-1.5 text-left text-xs font-bold active:scale-95 disabled:opacity-45 tabular-nums ${
                              item.targetAllAllies
                                ? 'border-amber-400/65 bg-emerald-900/80 text-emerald-50'
                                : 'border-emerald-400/55 bg-emerald-950/75 text-emerald-50'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-1">
                              <span className="inline-flex min-w-0 items-center gap-1 truncate text-xs font-bold text-white">
                                {item.targetAllAllies && (
                                  <span className="shrink-0 rounded bg-amber-400 px-1 py-0.5 text-[9px] font-extrabold leading-none text-slate-950">
                                    群
                                  </span>
                                )}
                                <span className="truncate">{item.name}</span>
                              </span>
                              <span className="shrink-0 text-emerald-300">×{qty}</span>
                            </div>
                            <span className="mt-0.5 w-full truncate text-[10px] font-medium text-emerald-200">
                              {available
                                ? effect
                                : item.revive
                                  ? '无人阵亡'
                                  : '全队状态已满'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 战斗结算弹窗 */}
      {battleSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border-2 border-[#c68b2c] bg-[#f6f0e2] p-5 text-[#1e1915] shadow-2xl">
            <div className="text-center">
              <div
                className={`mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white ${
                  battleSummary.outcome === 'victory' ? 'bg-[#2a6f4e]' : 'bg-[#b8332a]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {battleSummary.autoTowerRun && battleSummary.autoTowerRun.floorsCleared > 0
                  ? battleSummary.outcome === 'victory'
                    ? '连爬凯旋汇总'
                    : '自动连爬止步'
                  : battleSummary.outcome === 'victory'
                    ? '凯旋捷报'
                    : '惜败重整'}
              </div>
              <h3 className="font-title text-2xl text-[#1e1915]">
                {battleSummary.outcome === 'victory'
                  ? battleSummary.autoTowerRun && battleSummary.autoTowerRun.floorsCleared > 1
                    ? `连破 ${battleSummary.autoTowerRun.floorsCleared} 层！`
                    : '大获全胜！'
                  : '暂避锋芒'}
              </h3>
              <p className="mt-1 text-sm text-[#5c4f41]">
                {battleSummary.autoTowerRun && battleSummary.autoTowerRun.floorsCleared > 1
                  ? `第 ${battleSummary.autoTowerRun.startFloor} ~ ${battleSummary.autoTowerRun.lastClearedFloor} 层累计战果${
                      battleSummary.outcome === 'defeat' && battleSummary.towerFloor
                        ? `（止步第 ${battleSummary.towerFloor} 层）`
                        : ''
                    }`
                  : battleSummary.stageName}
              </p>
            </div>

            {battleSummary.outcome === 'victory' ? (
              <div className="mt-4 space-y-2.5 rounded-xl border border-[#dfd0b3] bg-white p-3.5 text-sm">
                {battleSummary.autoTowerStopReason === 'injured' && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs font-bold text-amber-950">
                    ⚠ 队内有随从阵亡重伤（1血），自动连爬已安全暂停！请先回【驿馆】免费休整后再攀高层。
                  </div>
                )}
                <div className="flex justify-between font-bold tabular-nums">
                  <span>{battleSummary.autoTowerRun && battleSummary.autoTowerRun.floorsCleared > 1 ? '累计赏银' : '获得赏银'}</span>
                  <span className="text-[#b8332a]">+{battleSummary.gold} 铜钱</span>
                </div>
                {battleSummary.yuanbaoGained && battleSummary.yuanbaoGained > 0 ? (
                  <div className="flex justify-between font-bold tabular-nums">
                    <span>首通 / 图鉴元宝</span>
                    <span className="text-fuchsia-700">+{battleSummary.yuanbaoGained} 元宝</span>
                  </div>
                ) : null}
                <div className="flex justify-between font-bold tabular-nums">
                  <span>{battleSummary.autoTowerRun && battleSummary.autoTowerRun.floorsCleared > 1 ? '累计历练经验' : '全队历练经验'}</span>
                  <span className="text-[#2a6f4e]">+{battleSummary.exp} EXP</span>
                </div>

                {battleSummary.leveledUpNames.length > 0 && (
                  <div className="rounded-lg bg-amber-50 p-2 text-xs font-bold text-amber-900">
                    ★ 境界突破：{battleSummary.leveledUpNames.join('、')}
                  </div>
                )}

                {battleSummary.items.length > 0 && (
                  <div className="text-xs text-[#4a3e33]">
                    <strong>战利品：</strong>
                    {battleSummary.items
                      .map((it) => `${ITEMS[it.itemId]?.name ?? it.itemId} ×${it.quantity}`)
                      .join('、')}
                  </div>
                )}

                {battleSummary.capturedUnits.length > 0 && (
                  <div className="space-y-1 rounded-lg bg-emerald-50 p-2 text-xs font-bold text-emerald-900">
                    <div>
                      ★ 招降入麾（未满 4 人自动上阵，其余寄存于驿馆）：
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {battleSummary.capturedUnits.map((c, idx) => (
                        <span
                          key={`${c.templateId}_${idx}`}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-1.5 py-0.5 text-emerald-950"
                        >
                          <span>{c.name}</span>
                          <InnateTraitBadge traitId={c.innateTraitId} compact />
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {battleSummary.pendingEncounterId && !battleSummary.postStoryId && (
                  <div className="rounded-lg border border-indigo-300 bg-indigo-50 p-2 text-xs font-bold text-indigo-950">
                    ✦ 归途闻得江湖奇闻！点击【回城】即可触发随机江湖奇遇！
                  </div>
                )}

                {battleSummary.masteryNotes && battleSummary.masteryNotes.length > 0 && (
                  <div className="rounded-lg bg-purple-50 p-2 text-xs font-bold text-purple-900">
                    ★ 武学精进：{battleSummary.masteryNotes.join('、')}（回驿馆可突破境界！）
                  </div>
                )}

                {battleSummary.merchantNotice && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs font-bold text-amber-950">
                    {battleSummary.merchantNotice}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {battleSummary.autoTowerRun && battleSummary.autoTowerRun.floorsCleared > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-[#dfd0b3] bg-white p-3 text-xs">
                    <div className="font-extrabold text-[#2a6f4e]">
                      本次连爬已连破 {battleSummary.autoTowerRun.floorsCleared} 层（
                      {battleSummary.autoTowerRun.startFloor ===
                      battleSummary.autoTowerRun.lastClearedFloor
                        ? `第 ${battleSummary.autoTowerRun.startFloor} 层`
                        : `第 ${battleSummary.autoTowerRun.startFloor} ~ ${battleSummary.autoTowerRun.lastClearedFloor} 层`}
                      ，奖励均已自动入袋）：
                    </div>
                    <div className="flex justify-between font-bold tabular-nums">
                      <span>累计赏银 / 经验</span>
                      <span className="text-[#b8332a]">
                        +{battleSummary.autoTowerRun.gold} 铜钱 · +{battleSummary.autoTowerRun.exp} EXP
                      </span>
                    </div>
                    {battleSummary.autoTowerRun.items.length > 0 && (
                      <div className="text-[#4a3e33]">
                        <strong>累计战利品：</strong>
                        {battleSummary.autoTowerRun.items
                          .map((it) => `${ITEMS[it.itemId]?.name ?? it.itemId} ×${it.quantity}`)
                          .join('、')}
                      </div>
                    )}
                    {battleSummary.autoTowerRun.leveledUpNames.length > 0 && (
                      <div className="font-bold text-amber-900">
                        ★ 境界突破：{battleSummary.autoTowerRun.leveledUpNames.join('、')}
                      </div>
                    )}
                  </div>
                )}
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm leading-relaxed text-rose-950">
                  {battleSummary.mode === 'tower' ? (
                    <>
                      过关斩将强敌如云！可先回【驿馆】换齐五槽装备、用洗髓丹提升品质或突破绝技境界后再来攀塔！
                    </>
                  ) : battleSummary.stageId === 'ch1_stage1' ? (
                    <>
                      城郊贼寇下手颇狠，<strong>只靠普通攻击很难硬拼过关</strong>！建议善用<strong>【绝技】</strong>控场输出，并在血量偏低时点<strong>【丹药】嗑金疮药</strong>回血；或者满血再试一次，兴许会在官道遇到意想不到的江湖奇遇！
                    </>
                  ) : battleSummary.stageId.includes('boss') ? (
                    <>
                      守关强敌的蓄力大招威力惊人，切忌硬扛！看到红光预警时用<strong>眩晕 / 沉默 / 画地成牢</strong>精准打断，再配合<strong>舍命一击 + 治疗或金疮药</strong>稳健取胜！
                    </>
                  ) : (
                    <>
                      战局一时吃紧！不妨战斗中多运用<strong>绝技控场与金疮药补血</strong>，或回【驿馆】免费休整、给随从换上五槽装备与研习技能书后再战！
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              {battleSummary.outcome === 'defeat' ||
              battleSummary.autoTowerStopReason === 'injured' ? (
                <>
                  {battleSummary.outcome === 'defeat' &&
                    (battle.reviveCount ?? 0) < MAX_BATTLE_REVIVES && (
                      <button
                        type="button"
                        onClick={doReviveInBattleWithYuanbao}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-amber-300 bg-gradient-to-r from-[#b8332a] via-[#a62921] to-[#c68b2c] px-3 py-3 text-sm font-extrabold text-white shadow-lg active:scale-[0.98] tabular-nums"
                      >
                        <YuanbaoIcon className="h-4 w-4 shrink-0" />
                        <span>
                          花 {getBattleReviveYuanbaoCost(battle.reviveCount ?? 0)} 元宝 · 原地满血复活再战！（保留敌方残血 · 余 {gameState?.yuanbao ?? 0}）
                        </span>
                      </button>
                    )}
                  {battleSummary.mode === 'stage' && (
                    <button
                      type="button"
                      onClick={() => retryCurrentStage()}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#2a6f4e] px-2 py-3 text-sm font-extrabold text-white shadow active:scale-95"
                    >
                      <RotateCcw className="h-4 w-4 shrink-0" />
                      满血再战
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => closeBattleAndReturnTown('tavern')}
                    className="flex-1 rounded-xl bg-[#b8332a] px-2 py-3 text-sm font-extrabold text-white shadow active:scale-95"
                  >
                    回驿馆休整
                  </button>
                  <button
                    type="button"
                    onClick={() => closeBattleAndReturnTown('home')}
                    className="rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] px-3.5 py-3 text-sm font-bold text-[#3d3227] active:scale-95"
                  >
                    回城
                  </button>
                </>
              ) : (
                <>
                  {battleSummary.mode === 'tower' && battleSummary.towerFloor && (
                    <>
                      <button
                        type="button"
                        onClick={() => startTowerBattle(battleSummary.towerFloor! + 1)}
                        className="flex-1 rounded-xl bg-[#b8332a] px-2 py-3 text-sm font-extrabold text-white shadow active:scale-95"
                      >
                        直攀第{battleSummary.towerFloor + 1}层
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          startTowerBattle(battleSummary.towerFloor! + 1, { autoClimb: true })
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#c68b2c] px-2 py-3 text-sm font-extrabold text-white shadow active:scale-95"
                      >
                        <Repeat className="h-4 w-4 shrink-0" />
                        自动连爬
                      </button>
                    </>
                  )}

                  {battleSummary.mode === 'stage' && !battleSummary.postStoryId && (
                    <>
                      {nextMainStage && (
                        <button
                          type="button"
                          onClick={() => {
                            if (gameState && nextMainStage.regionId !== gameState.currentRegionId) {
                              doSwitchRegion(nextMainStage.regionId);
                            }
                            startStageBattle(nextMainStage.id);
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#b8332a] px-2 py-3 text-sm font-extrabold text-white shadow active:scale-95"
                        >
                          <span>下一关</span>
                          <ArrowRight className="h-4 w-4 shrink-0" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => startStageBattle(battleSummary.stageId)}
                        className={`inline-flex items-center justify-center gap-1 rounded-xl px-3 py-3 text-sm font-extrabold shadow active:scale-95 ${
                          nextMainStage
                            ? 'border-2 border-[#c68b2c] bg-[#fff8e6] text-[#6e3b12]'
                            : 'flex-1 bg-[#b8332a] text-white'
                        }`}
                      >
                        <RotateCcw className="h-4 w-4 shrink-0" />
                        再战
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => closeBattleAndReturnTown()}
                    className={`rounded-xl bg-[#2a6f4e] px-3.5 py-3 text-sm font-bold text-white shadow active:scale-95 ${
                      battleSummary.postStoryId || (battleSummary.mode === 'tower' && !battleSummary.towerFloor)
                        ? 'flex-1'
                        : ''
                    }`}
                  >
                    {battleSummary.postStoryId ? '查看后续剧情' : '回城'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
