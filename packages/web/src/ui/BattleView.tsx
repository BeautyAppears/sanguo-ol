import {
  calculateCaptureChance,
  getBattleItemEffect,
  getEffectiveSkillDef,
  getSkillDef,
  getSkillMasteryMeta,
  ITEMS,
  type BattleUnit,
  type ItemDef,
  type SkillDef,
} from '@sanguo/core';
import {
  AlertOctagon,
  Bot,
  FastForward,
  Flag,
  Heart,
  Repeat,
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
import { STATUS_DISPLAY } from '../components/FactionBadge.js';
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
    startTowerBattle,
  } = useGameStore();

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const phaserRef = useRef<Phaser.Game | null>(null);
  const [mountVersion, setMountVersion] = useState(0);
  const [stageReady, setStageReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [actionTab, setActionTab] = useState<ActionTab>('skills');
  const [selectedAllyId, setSelectedAllyId] = useState<string | null>(null);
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
  }, [battle?.battleId]);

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

  return (
    <div className="battle-view app-full-h flex flex-col overflow-hidden bg-[#131822] text-[#f8f4ec] safe-top safe-bottom">
      {/* 顶部高清战况控制条 */}
      <header className="col-span-full flex shrink-0 items-center justify-between gap-1.5 border-b border-[#2c3547] bg-[#161d2b] px-2.5 py-2 sm:px-3">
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
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-1.5 text-xs font-bold active:scale-95 sm:px-2 ${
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
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1.5 text-xs font-bold active:scale-95 ${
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
            className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-lg border border-[#3a455c] bg-[#212a3d] px-2 py-1.5 text-xs font-bold text-[#f4d58d] active:scale-95 tabular-nums"
          >
            <FastForward className="h-3.5 w-3.5 shrink-0" />
            {battleSpeed}x
          </button>
          <button
            type="button"
            title={soundMuted ? '开启音效' : '关闭音效'}
            aria-label={soundMuted ? '开启音效' : '关闭音效'}
            onClick={toggleSoundMute}
            className={`inline-flex items-center justify-center rounded-lg border px-1.5 py-1.5 text-xs font-bold active:scale-95 ${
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
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#3a455c] bg-[#212a3d] px-2 py-1.5 text-xs font-bold text-[#e2e8f0] active:scale-95"
          >
            <ScrollText className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">战报</span>
          </button>
          <button
            type="button"
            title="撤退回城"
            aria-label="撤退回城"
            onClick={() => closeBattleAndReturnTown()}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-500/40 bg-rose-950/60 px-2 py-1.5 text-xs font-bold text-rose-200 active:scale-95"
          >
            <Flag className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">撤退</span>
          </button>
        </div>
      </header>

      {/* 爬塔自动连爬进行中 / 层间自动推进横幅 */}
      {battle.mode === 'tower' && (autoTower || autoTowerNextFloor !== null) && (
        <div className="col-span-full flex shrink-0 items-center justify-between gap-2 border-b border-emerald-400/35 bg-emerald-900/90 px-3 py-1.5 text-xs font-bold text-emerald-50">
          <div className="flex min-w-0 items-center gap-1.5 tabular-nums">
            <Repeat className="h-3.5 w-3.5 shrink-0 animate-spin text-amber-300 [animation-duration:3s]" />
            <span className="truncate">
              {autoTowerNextFloor !== null
                ? `第 ${battle.towerFloor ?? ''} 层大捷！即将自动进军第 ${autoTowerNextFloor} 层…`
                : `自动连爬中 · 第 ${battle.towerFloor ?? ''} 层`}
              {autoTowerRun && autoTowerRun.floorsCleared > 0
                ? `（已连破 ${autoTowerRun.floorsCleared} 层 · +${autoTowerRun.gold}铜）`
                : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={stopAutoTowerAndShowSummary}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-rose-300/50 bg-rose-700/90 px-2 py-0.5 text-[11px] font-extrabold text-white active:scale-95"
          >
            <Square className="h-2.5 w-2.5 fill-current" />
            停止连爬
          </button>
        </div>
      )}

      {/* BOSS 大招蓄力高对比度红警横幅 */}
      {chargingBoss?.charging && (
        <div className="col-span-full flex shrink-0 items-center gap-2 border-b border-rose-400/40 bg-rose-800 px-3 py-1.5 text-xs font-bold text-white sm:text-sm">
          <AlertOctagon className="h-4 w-4 shrink-0 animate-pulse text-amber-300" />
          <span>{chargingBoss.charging.warningText}</span>
        </div>
      )}

      {/* 中央 Phaser 3 WebGL Q 版战场舞台 */}
      <div className="battle-field relative row-start-3 w-full flex-1 min-h-[110px] overflow-hidden">
        <div
          ref={canvasHostRef}
          onContextMenu={(e) => e.preventDefault()}
          className="phaser-stage h-full w-full"
        />

        {/* 战场顶部极简手势提示（一目了然不遮角色） */}
        {isBattleSynced && !contextLost && !inspectedEnemy && !showLogs && (
          <div className="pointer-events-none absolute right-2 top-2 rounded-full bg-black/45 px-2.5 py-0.5 text-[11px] font-semibold text-[#e2e8f0]/90 backdrop-blur-sm">
            单击选目标 · 长按敌人查详情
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

        {/* 长按敌人后弹出的完整清晰敌情卡 */}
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

      {/* 底部极简直觉操作 HUD（点技能/丹药直接出手，无繁琐二次确认，文字完整显示） */}
      <section className="@container row-start-3 max-h-[58dvh] shrink-0 overflow-y-auto border-t-2 border-[#c68b2c]/50 bg-[#18202f] px-3 pb-2.5 pt-2 battle-short:py-1.5">
        <div className="mx-auto max-w-4xl space-y-2 battle-short:space-y-1.5">
          {/* 当前行动角色 + 清晰红/绿圈目标状态条（完整不截断） */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2f3b52] bg-[#121826] px-2.5 py-1.5">
            {activeUnit ? (
              <div className="flex min-w-0 items-center gap-2">
                <ChibiAvatar appearance={activeUnit.appearance} size={36} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-white">
                      {activeUnit.side === 'ally' ? `轮到：${activeUnit.name}` : `敌方：${activeUnit.name}`}
                    </span>
                    {activeUnit.statuses.map((st) => {
                      const meta = STATUS_DISPLAY[st.type];
                      return (
                        <span
                          key={st.type}
                          className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${meta.cls}`}
                        >
                          {meta.name}({st.remainingTurns})
                        </span>
                      );
                    })}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-bold tabular-nums">
                    <span className="text-emerald-400">
                      生命 {activeUnit.hp}/{activeUnit.maxHp}
                    </span>
                    <span className="text-sky-400">
                      真气 {activeUnit.mp}/{activeUnit.maxMp}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <span className="text-sm font-bold text-[#cbd5e1]">战斗演出中……</span>
            )}

            {/* 当前红圈/绿圈选中提示（清晰完整，不把名字挤成省略号） */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
              {effectiveEnemyTarget && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-950/60 px-2 py-0.5 text-rose-200">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-rose-400" />
                  敌：{effectiveEnemyTarget.name}
                </span>
              )}
              {effectiveAllyTarget && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-950/60 px-2 py-0.5 text-emerald-200">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                  友：{effectiveAllyTarget.name}
                </span>
              )}
            </div>
          </div>

          {/* 动作模式切换栏（绝技 / 招降 / 丹药 / 防御回气） */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => setActionTab('skills')}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold ${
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
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold ${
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
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold ${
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
              className="flex items-center justify-center gap-1 rounded-lg border border-sky-400/40 bg-[#1c2b3d] py-1.5 text-xs font-bold text-sky-200 active:scale-95 disabled:opacity-40"
            >
              <Shield className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
              防御回气
            </button>
          </div>

          {/* 技能面板：单击即放，文字完整可读 */}
          {actionTab === 'skills' && (!activeUnit || activeUnit.side === 'enemy') && (
            <div className="flex min-h-[104px] items-center justify-center rounded-xl border border-[#2c3547] bg-[#121826] text-sm font-bold text-[#cbd5e1]">
              {activeUnit ? `敌方【${activeUnit.name}】正在行动……` : '战局推演中……'}
            </div>
          )}

          {actionTab === 'skills' && activeUnit && activeUnit.side === 'ally' && (
            <div className="min-h-[104px] battle-short:min-h-0">
              <div className="grid grid-cols-2 gap-2 @min-[600px]:grid-cols-4 battle-short:gap-1.5">
                {activeUnit.skillIds.map((skillId) => {
                  const tier = activeUnit.skillMastery?.[skillId] ?? 1;
                  const sk = getEffectiveSkillDef(skillId, tier);
                  const tierMeta = getSkillMasteryMeta(tier);
                  const cd = activeUnit.cooldowns[skillId] ?? 0;
                  const blockedBySilence = isActorSilenced && sk.kind !== 'basic';
                  const lackingMp = activeUnit.mp < sk.mpCost;
                  const disabled = !canPlayerAct || cd > 0 || blockedBySilence || lackingMp;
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
                      className={`flex flex-col items-start justify-between rounded-xl border px-2.5 py-2 text-left transition active:scale-[0.98] ${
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
                        <div className="flex min-w-0 flex-wrap items-center gap-1">
                          <span className="text-sm font-bold leading-tight text-white">
                            {sk.name}
                          </span>
                          {sk.kind !== 'basic' && tier >= 2 && (
                            <span
                              className={`shrink-0 rounded px-1 py-0.5 text-[10px] font-extrabold leading-none ${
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
                        className={`mt-1 text-[11px] leading-snug ${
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
            </div>
          )}

          {/* 招降面板（对红圈选中敌方一键招降） */}
          {actionTab === 'capture' && (
            <div className="rounded-xl border border-[#3a455c] bg-[#121826] p-2.5">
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

                  <div className="flex flex-wrap gap-2">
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
                      className="rounded-xl border border-amber-400/60 bg-[#2a2315] px-3 py-2 text-xs font-bold text-amber-200 active:scale-95 disabled:opacity-40 tabular-nums"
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
                          className="rounded-xl bg-[#c68b2c] px-3 py-2 text-xs font-extrabold text-slate-950 active:scale-95 disabled:opacity-40 tabular-nums"
                        >
                          用{item.name} ×{qty}（成功率 {pct}%）
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 丹药补给面板（对绿圈选中友军直接生效，零二次确认，完整显示名称和回复量） */}
          {actionTab === 'items' && activeUnit && (
            <div className="space-y-2 rounded-xl border border-[#3a455c] bg-[#121826] p-2.5">
              {!battle.allowItems ? (
                <p className="text-xs text-amber-300">本场战斗禁止使用丹药。</p>
              ) : usableConsumables.length === 0 ? (
                <p className="text-xs text-[#9aa5b8]">行囊暂无补给丹药，战后可前往城池商铺采购。</p>
              ) : (
                <>
                  {/* 友军绿圈快捷点选条（既可直接单击战场友军亮绿圈，也可点此处） */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-bold text-emerald-300">绿圈施药对象：</span>
                    {allies.map((ally) => {
                      const picked = effectiveAllyTarget?.uid === ally.uid;
                      return (
                        <button
                          key={ally.uid}
                          type="button"
                          onClick={() => setSelectedAllyId(ally.uid)}
                          className={`rounded-lg border px-2 py-1 text-xs font-bold tabular-nums transition ${
                            picked
                              ? 'border-emerald-400 bg-emerald-700 text-white'
                              : 'border-[#3a455c] bg-[#1e2738] text-[#cbd5e1]'
                          }`}
                        >
                          {ally.name} {ally.alive ? `${ally.hp}/${ally.maxHp}` : '已阵亡'}
                        </button>
                      );
                    })}
                  </div>

                  {/* 宽敞不截断的丹药直用按钮（含群体丹药与百分比回复提示） */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {usableConsumables.map(({ item, qty }) => {
                      const available = allies.some((u) => !getBattleItemEffect(item, u).reason);
                      const hpLabel = item.healHpPercent
                        ? `${Math.round(item.healHpPercent * 100)}%血${item.healHp ? `(底${item.healHp})` : ''}`
                        : item.healHp
                          ? `生命 +${item.healHp}`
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
                          className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left text-xs font-bold active:scale-95 disabled:opacity-45 tabular-nums ${
                            item.targetAllAllies
                              ? 'border-amber-400/65 bg-emerald-900/80 text-emerald-50'
                              : 'border-emerald-400/55 bg-emerald-950/75 text-emerald-50'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-1">
                            <span className="inline-flex min-w-0 items-center gap-1 truncate text-sm font-bold text-white">
                              {item.targetAllAllies && (
                                <span className="shrink-0 rounded bg-amber-400 px-1 py-0.5 text-[9px] font-extrabold leading-none text-slate-950">
                                  群体
                                </span>
                              )}
                              <span className="truncate">{item.name}</span>
                            </span>
                            <span className="shrink-0 text-emerald-300">×{qty}</span>
                          </div>
                          <span className="mt-0.5 text-[11px] font-medium leading-snug text-emerald-200">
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
                  <div className="rounded-lg bg-emerald-50 p-2 text-xs font-bold text-emerald-900">
                    ★ 招降入麾：{battleSummary.capturedUnits.map((c) => c.name).join('、')}
                    （未满 4 人已自动上阵，其余寄存于驿馆）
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
                  <button
                    type="button"
                    onClick={() => closeBattleAndReturnTown('tavern')}
                    className="flex-1 rounded-xl bg-[#b8332a] py-3 text-sm font-extrabold text-white shadow active:scale-95"
                  >
                    回驿馆免费休整
                  </button>
                  <button
                    type="button"
                    onClick={() => closeBattleAndReturnTown('stages')}
                    className="flex-1 rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] py-3 text-sm font-bold text-[#3d3227] active:scale-95"
                  >
                    返回主城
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
                  <button
                    type="button"
                    onClick={() => closeBattleAndReturnTown()}
                    className="flex-1 rounded-xl bg-[#2a6f4e] px-2 py-3 text-sm font-bold text-white shadow active:scale-95"
                  >
                    {battleSummary.postStoryId ? '查看后续剧情' : '返回主城'}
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
