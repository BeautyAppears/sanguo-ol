import {
  calculateCaptureChance,
  getEffectiveSkillDef,
  getSkillDef,
  getSkillMasteryMeta,
  ITEMS,
  type BattleUnit,
  type SkillDef,
} from '@sanguo/core';
import {
  AlertOctagon,
  Bot,
  FastForward,
  Flag,
  Heart,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  UserPlus,
  X,
} from 'lucide-react';
import type Phaser from 'phaser';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { STATUS_DISPLAY } from '../components/FactionBadge.js';
import { mountBattlePhaser, resizeBattlePhaser } from '../game/config.js';
import { battleBus } from '../game/eventBus.js';
import { useGameStore } from '../stores/useGameStore.js';

type ActionTab = 'skills' | 'capture' | 'items';

export function BattleView() {
  const {
    battle,
    syncedBattleId,
    isAnimating,
    battleSpeed,
    autoBattle,
    selectedTargetId,
    battleSummary,
    onPhaserBattleReady,
    onPhaserBattleSynced,
    setSelectedTarget,
    toggleBattleSpeed,
    toggleAutoBattle,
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
  const [showLogs, setShowLogs] = useState(false);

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
    const unsubClick = battleBus.on('phaser:unitClicked', (uid) => {
      const currentBattle = useGameStore.getState().battle;
      const clicked = currentBattle?.units.find((u) => u.uid === uid);
      if (!clicked) return;
      if (clicked.side === 'enemy' && clicked.alive) {
        setSelectedTarget(uid);
      } else if (clicked.side === 'ally') {
        setSelectedAllyId(uid);
      }
    });

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };

    // 修复 #8：浏览器自动恢复 WebGL 上下文时立即撤掉遮罩并重同步当前战斗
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
      unsubClick();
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
  }, [mountVersion, onPhaserBattleReady, onPhaserBattleSynced, setSelectedTarget]);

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

  // 自动选中血量比例最低的友军方便一键回血，免去反复点选
  const effectiveAllyTarget = useMemo(() => {
    const explicit = allies.find((a) => a.uid === selectedAllyId);
    if (explicit) return explicit;
    const aliveAllies = allies.filter((a) => a.alive);
    if (aliveAllies.length === 0) return allies[0] ?? null;
    return [...aliveAllies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  }, [allies, selectedAllyId]);

  const effectiveEnemyTarget = useMemo(() => {
    const explicit = aliveEnemies.find((e) => e.uid === selectedTargetId);
    return explicit ?? aliveEnemies[0] ?? null;
  }, [aliveEnemies, selectedTargetId]);

  if (!battle) return null;

  const isBattleSynced = stageReady && syncedBattleId === battle.battleId;
  const chargingBoss = battle.units.find((u) => u.side === 'enemy' && u.alive && u.charging);
  // 修复 #6：仅在本场 Phaser 舞台完成同步就绪后才解锁手动指令，彻底消除慢加载卡第一回合
  const canPlayerAct =
    isBattleSynced &&
    !contextLost &&
    !isAnimating &&
    battle.phase === 'player_input' &&
    Boolean(activeUnit && activeUnit.side === 'ally');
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

  const handleCastSkill = (skill: SkillDef) => {
    if (!canPlayerAct || !activeUnit) return;
    let targetId: string | undefined;
    if (skill.targetType === 'single_enemy') {
      targetId = effectiveEnemyTarget?.uid;
    } else if (skill.targetType === 'single_ally') {
      targetId = effectiveAllyTarget?.uid;
    }
    dispatchBattleCommand({
      type: 'skill',
      actorId: activeUnit.uid,
      skillId: skill.id,
      targetId,
    });
  };

  return (
    <div className="app-full-h flex flex-col overflow-hidden bg-[#131822] text-[#f8f4ec] safe-top safe-bottom">
      {/* 顶部高清战况控制条（窄屏防换行优化：回合标签永不换行，战报/撤退在手机端收为紧凑图标） */}
      <header className="flex shrink-0 items-center justify-between gap-1.5 border-b border-[#2c3547] bg-[#161d2b] px-2.5 py-2 sm:px-3">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="font-title min-w-0 truncate text-sm text-[#fdf6e3] sm:text-base">
            {battle.stageName}
          </span>
          <span className="shrink-0 whitespace-nowrap rounded bg-[#c68b2c]/25 px-1.5 py-0.5 text-[11px] font-bold text-[#f4d58d] tabular-nums sm:text-xs">
            第{battle.round}回合
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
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
            title="战报记录"
            aria-label="战报记录"
            onClick={() => setShowLogs((v) => !v)}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#3a455c] bg-[#212a3d] px-2 py-1.5 text-xs font-bold text-[#e2e8f0] active:scale-95"
          >
            <ScrollText className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">战报</span>
          </button>
          <button
            type="button"
            title="撤退回城"
            aria-label="撤退回城"
            onClick={closeBattleAndReturnTown}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-500/40 bg-rose-950/60 px-2 py-1.5 text-xs font-bold text-rose-200 active:scale-95"
          >
            <Flag className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">撤退</span>
          </button>
        </div>
      </header>

      {/* BOSS 大招蓄力高对比度红警横幅 */}
      {chargingBoss?.charging && (
        <div className="flex shrink-0 items-center gap-2 border-b border-rose-400/40 bg-rose-800 px-3 py-2 text-xs font-bold text-white sm:text-sm">
          <AlertOctagon className="h-4 w-4 shrink-0 animate-pulse text-amber-300" />
          <span>{chargingBoss.charging.warningText}</span>
        </div>
      )}

      {/* 中央 Phaser 3 WebGL Q 版战场舞台（修复 #9：短视口横屏下允许画布收窄至 110px，保障底部技能区完整可见） */}
      <div className="relative flex-1 min-h-[110px] w-full overflow-hidden">
        <div ref={canvasHostRef} className="phaser-stage h-full w-full" />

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
                // 修复 #8：真正重建 Phaser 实例并重新同步，确保遮罩彻底消失且画布恢复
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
        {battle.logs.length > 0 && !showLogs && (
          <div className="pointer-events-none absolute inset-x-2 bottom-2 flex justify-center">
            <div className="max-w-xl truncate rounded-full border border-[#c68b2c]/40 bg-[#101520]/85 px-3.5 py-1 text-xs font-semibold text-[#f8f4ec] backdrop-blur">
              {battle.logs[battle.logs.length - 1]}
            </div>
          </div>
        )}

        {/* 可展开的怀旧滚动文字战报抽屉 */}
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

      {/* 底部高清移动端策略操作 HUD（修复 #9：短高度横屏下支持区域内优雅滚动，保证所有技能按钮可见可点） */}
      <section className="max-h-[58vh] shrink-0 overflow-y-auto border-t-2 border-[#c68b2c]/50 bg-[#18202f] px-3 pb-2.5 pt-2">
        <div className="mx-auto max-w-4xl space-y-2">
          {/* 当前行动角色 + 目标点选胶囊栏 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2f3b52] bg-[#121826] px-2.5 py-2">
            {activeUnit ? (
              <div className="flex items-center gap-2">
                <ChibiAvatar appearance={activeUnit.appearance} size={38} />
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-white">
                      {activeUnit.side === 'ally' ? `轮到：${activeUnit.name}` : `敌方行动：${activeUnit.name}`}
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
                  <div className="mt-0.5 flex items-center gap-3 text-xs font-bold tabular-nums">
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

            {/* 敌方目标快捷切换胶囊（手机单手极易点选） */}
            <div className="flex flex-wrap items-center gap-1">
              {aliveEnemies.map((enemy) => {
                const picked = effectiveEnemyTarget?.uid === enemy.uid;
                return (
                  <button
                    key={enemy.uid}
                    type="button"
                    onClick={() => setSelectedTarget(enemy.uid)}
                    className={`rounded-lg border px-2 py-1 text-xs font-bold transition tabular-nums ${
                      picked
                        ? 'border-rose-400 bg-rose-700 text-white'
                        : 'border-[#3a455c] bg-[#1e2738] text-[#cbd5e1]'
                    }`}
                  >
                    {enemy.name.slice(0, 5)} {Math.round((enemy.hp / enemy.maxHp) * 100)}%
                  </button>
                );
              })}
            </div>
          </div>

          {/* 动作模式切换栏（绝技 / 招降 / 丹药 / 防御） */}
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
              <Swords className="h-3.5 w-3.5" />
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
              <UserPlus className="h-3.5 w-3.5" />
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
              <Heart className="h-3.5 w-3.5" />
              丹药
            </button>
            <button
              type="button"
              disabled={!canPlayerAct || !activeUnit}
              onClick={() => {
                if (activeUnit) {
                  dispatchBattleCommand({ type: 'defend', actorId: activeUnit.uid });
                }
              }}
              className="flex items-center justify-center gap-1 rounded-lg border border-sky-400/40 bg-[#1c2b3d] py-1.5 text-xs font-bold text-sky-200 active:scale-95 disabled:opacity-40"
            >
              <Shield className="h-3.5 w-3.5" />
              防御回气
            </button>
          </div>

          {/* 技能面板（保持稳定高度，防止敌方回合切场时移动端 Phaser 画布高度抖动） */}
          {actionTab === 'skills' && (!activeUnit || activeUnit.side === 'enemy') && (
            <div className="flex min-h-[108px] items-center justify-center rounded-xl border border-[#2c3547] bg-[#121826] text-sm font-bold text-[#cbd5e1]">
              {activeUnit ? `敌方【${activeUnit.name}】正在行动……` : '战局推演中……'}
            </div>
          )}

          {actionTab === 'skills' && activeUnit && activeUnit.side === 'ally' && (
            <div className="min-h-[108px] space-y-1.5">
              {/* 若角色带有单体治疗技能，显示友军快捷目标行 */}
              {activeUnit.skillIds.some((id) => getSkillDef(id).targetType === 'single_ally') && (
                <div className="flex flex-wrap items-center gap-1 text-xs">
                  <span className="font-semibold text-emerald-300">治疗目标：</span>
                  {allies
                    .filter((a) => a.alive)
                    .map((ally) => (
                      <button
                        key={ally.uid}
                        type="button"
                        onClick={() => setSelectedAllyId(ally.uid)}
                        className={`rounded-md px-2 py-0.5 font-bold tabular-nums ${
                          effectiveAllyTarget?.uid === ally.uid
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#222c40] text-[#cbd5e1]'
                        }`}
                      >
                        {ally.name.slice(0, 4)} {ally.hp}/{ally.maxHp}
                      </button>
                    ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {activeUnit.skillIds.map((skillId) => {
                  const tier = activeUnit.skillMastery?.[skillId] ?? 1;
                  const sk = getEffectiveSkillDef(skillId, tier);
                  const tierMeta = getSkillMasteryMeta(tier);
                  const cd = activeUnit.cooldowns[skillId] ?? 0;
                  const blockedBySilence = isActorSilenced && sk.kind !== 'basic';
                  const lackingMp = activeUnit.mp < sk.mpCost;
                  const disabled = !canPlayerAct || cd > 0 || blockedBySilence || lackingMp;

                  return (
                    <button
                      key={skillId}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleCastSkill(sk)}
                      title={sk.description}
                      className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition active:scale-[0.98] ${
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
                          <span className="truncate text-sm font-bold text-white">{sk.name}</span>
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
                        <span className="shrink-0 text-[11px] font-bold text-sky-300 tabular-nums">
                          {sk.mpCost > 0 ? `${sk.mpCost}气` : '免费'}
                        </span>
                      </div>
                      <span className="mt-0.5 line-clamp-1 text-[11px] text-[#cbd5e1]">
                        {blockedBySilence
                          ? '已沉默封禁'
                          : cd > 0
                            ? `冷却剩余 ${cd} 回合`
                            : sk.interruptTags
                              ? '★ 可断 BOSS 大招'
                              : sk.kind === 'sacrifice'
                                ? '★ 百分比重创 BOSS'
                                : sk.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 招降面板（实时精准显示成功率；爬塔/PK 模式清晰提示禁招降） */}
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
                  【{effectiveEnemyTarget.name}】为傲骨主线 BOSS，无法直接招降，请先击败或切换其他小怪/名将！
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="font-bold text-white">
                      当前招降目标：{effectiveEnemyTarget.name}（剩余生命{' '}
                      {Math.round((effectiveEnemyTarget.hp / effectiveEnemyTarget.maxHp) * 100)}%）
                    </span>
                    <span className="text-[#f4d58d]">血越残、带控制时成功率越高</span>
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

          {/* 丹药补给面板 */}
          {actionTab === 'items' && (
            <div className="space-y-2 rounded-xl border border-[#3a455c] bg-[#121826] p-2.5">
              <div className="flex flex-wrap items-center gap-1 text-xs">
                <span className="font-semibold text-emerald-300">用药目标：</span>
                {allies.map((ally) => (
                  <button
                    key={ally.uid}
                    type="button"
                    onClick={() => setSelectedAllyId(ally.uid)}
                    className={`rounded-md px-2 py-0.5 font-bold tabular-nums ${
                      effectiveAllyTarget?.uid === ally.uid
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#222c40] text-[#cbd5e1]'
                    }`}
                  >
                    {ally.name.slice(0, 4)} {ally.alive ? `${ally.hp}/${ally.maxHp}` : '已阵亡'}
                  </button>
                ))}
              </div>

              {usableConsumables.length === 0 ? (
                <p className="text-xs text-[#9aa5b8]">行囊暂无补给丹药，战后可前往集市采购。</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {usableConsumables.map(({ item, qty }) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!canPlayerAct || !activeUnit || !effectiveAllyTarget}
                      onClick={() =>
                        activeUnit &&
                        effectiveAllyTarget &&
                        dispatchBattleCommand({
                          type: 'item',
                          actorId: activeUnit.uid,
                          itemId: item.id,
                          targetId: effectiveAllyTarget.uid,
                        })
                      }
                      className="rounded-xl border border-emerald-400/50 bg-emerald-950/70 px-3 py-2 text-xs font-bold text-emerald-100 active:scale-95 disabled:opacity-40 tabular-nums"
                    >
                      {item.name} ×{qty}（{item.revive ? '复活' : `+${item.healHp}血`}）
                    </button>
                  ))}
                </div>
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
                {battleSummary.outcome === 'victory' ? '凯旋捷报' : '惜败重整'}
              </div>
              <h3 className="font-title text-2xl text-[#1e1915]">
                {battleSummary.outcome === 'victory' ? '大获全胜！' : '暂避锋芒'}
              </h3>
              <p className="mt-1 text-sm text-[#5c4f41]">{battleSummary.stageName}</p>
            </div>

            {battleSummary.outcome === 'victory' ? (
              <div className="mt-4 space-y-2.5 rounded-xl border border-[#dfd0b3] bg-white p-3.5 text-sm">
                <div className="flex justify-between font-bold tabular-nums">
                  <span>获得赏银</span>
                  <span className="text-[#b8332a]">+{battleSummary.gold} 铜钱</span>
                </div>
                <div className="flex justify-between font-bold tabular-nums">
                  <span>全队历练经验</span>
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
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm leading-relaxed text-rose-950">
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
            )}

            <div className="mt-5 flex gap-2.5">
              {battleSummary.outcome === 'defeat' && (
                <button
                  type="button"
                  onClick={retryCurrentStage}
                  className="flex-1 rounded-xl bg-[#b8332a] py-3 text-sm font-bold text-white shadow active:scale-95"
                >
                  满血再战一次
                </button>
              )}
              {battleSummary.outcome === 'victory' &&
                battleSummary.mode === 'tower' &&
                battleSummary.towerFloor && (
                  <button
                    type="button"
                    onClick={() => startTowerBattle(battleSummary.towerFloor! + 1)}
                    className="flex-1 rounded-xl bg-[#b8332a] py-3 text-sm font-extrabold text-white shadow active:scale-95"
                  >
                    直攀第 {battleSummary.towerFloor + 1} 层！
                  </button>
                )}
              <button
                type="button"
                onClick={closeBattleAndReturnTown}
                className="flex-1 rounded-xl bg-[#2a6f4e] py-3 text-sm font-bold text-white shadow active:scale-95"
              >
                {battleSummary.postStoryId ? '查看后续剧情' : '返回主城'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
