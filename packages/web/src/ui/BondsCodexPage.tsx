import {
  ALL_STAGES,
  CODEX_UNIT_IDS,
  computeActivePartyBonds,
  computeCodexBonus,
  getRegionDef,
  HERO_BONDS,
  UNIT_TEMPLATES,
  type Faction,
} from '@sanguo/core';
import { ArrowLeft, BookMarked, CheckCircle2, Link2, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { FACTION_STYLE, FactionBadge } from '../components/FactionBadge.js';
import { useGameStore } from '../stores/useGameStore.js';

type BondsSubTab = 'bonds' | 'codex';

const FACTION_ORDER: Faction[] = ['wei', 'shu', 'wu', 'qun'];

const FACTION_RESONANCE_DESC: Record<
  Faction,
  { name: string; tiers: Array<{ count: 2 | 3 | 4; text: string }> }
> = {
  wei: {
    name: '魏武谋略',
    tiers: [
      { count: 2, text: '气+12% 防+8%' },
      { count: 3, text: '气+22% 防+15%' },
      { count: 4, text: '气+32% 防+22%' },
    ],
  },
  shu: {
    name: '蜀汉忠义',
    tiers: [
      { count: 2, text: '攻+8% 生+8%' },
      { count: 3, text: '攻+15% 生+14%' },
      { count: 4, text: '攻+24% 生+22%' },
    ],
  },
  wu: {
    name: '东吴水火',
    tiers: [
      { count: 2, text: '攻+10% 速+4%' },
      { count: 3, text: '攻+18% 速+7%' },
      { count: 4, text: '攻+26% 速+10%' },
    ],
  },
  qun: {
    name: '群雄逐鹿',
    tiers: [
      { count: 2, text: '生+10% 速+5%' },
      { count: 3, text: '生+18% 速+8%' },
      { count: 4, text: '生+28% 速+12%' },
    ],
  },
};

const STAT_LABEL_PCT: Array<{ key: 'maxHp' | 'maxMp' | 'atk' | 'def' | 'spd'; label: string; cls: string }> = [
  { key: 'maxHp', label: '生命', cls: 'bg-emerald-100 text-emerald-900' },
  { key: 'maxMp', label: '真气', cls: 'bg-sky-100 text-sky-900' },
  { key: 'atk', label: '攻击', cls: 'bg-rose-100 text-rose-900' },
  { key: 'def', label: '防御', cls: 'bg-amber-100 text-amber-900' },
  { key: 'spd', label: '速度', cls: 'bg-purple-100 text-purple-900' },
];

/** 动态反查可招降名将首次出没的章节与关卡，零硬编码提示收集路径 */
function buildUnitSourceMap(): Map<string, string> {
  const map = new Map<string, string>();
  map.set('bandit_alpha', '第一章 · 陌路奇遇');
  map.set('bandit_beta', '第一章 · 陌路奇遇');
  for (const stage of ALL_STAGES) {
    const region = getRegionDef(stage.regionId);
    for (const spawn of stage.enemies) {
      if (!map.has(spawn.templateId)) {
        map.set(spawn.templateId, `第${stage.chapter}章·${region.name}`);
      }
    }
  }
  return map;
}

interface BondsCodexPageProps {
  onBack: () => void;
  backLabel?: string;
}

/**
 * 独立全屏子页面「阵型羁绊 & 群雄名将谱」：
 * - 页签 1【阵型羁绊】：实时汇总生效总加成、四大阵营共鸣进度与名将情缘配方（标注名册已凑齐可激活项）；
 * - 页签 2【群雄名将谱】：按魏/蜀/吴/群分阵营展示收录进度、永久加成及未收录名将出没章节。
 */
export function BondsCodexPage({ onBack, backLabel = '返回驿馆' }: BondsCodexPageProps) {
  const { gameState } = useGameStore();
  const [subTab, setSubTab] = useState<BondsSubTab>('bonds');
  const [codexFaction, setCodexFaction] = useState<Faction | 'all'>('all');

  const unitSourceMap = useMemo(() => buildUnitSourceMap(), []);

  if (!gameState) return null;

  const partyUnits = gameState.partyIds
    .map((id) => gameState.roster.find((u) => u.uid === id))
    .filter((u): u is (typeof gameState.roster)[number] => Boolean(u));

  const { bonds: activeBonds, totalPct } = computeActivePartyBonds(partyUnits);
  const codex = computeCodexBonus(gameState.unlockedCodexIds);
  const unlockedSet = new Set(gameState.unlockedCodexIds ?? []);

  const factionPartyCount: Record<Faction, number> = { wei: 0, shu: 0, wu: 0, qun: 0 };
  for (const u of partyUnits) {
    if (u.faction in factionPartyCount) {
      factionPartyCount[u.faction] += 1;
    }
  }

  // 名将情缘按【当前已激活 → 名册已集齐可激活 → 未凑齐】排序
  const orderedHeroBonds = [...HERO_BONDS]
    .map((hb) => {
      const active = hb.check(partyUnits);
      const rosterReady = !active && hb.check(gameState.roster);
      return { hb, active, rosterReady };
    })
    .sort((a, b) => {
      const rankA = a.active ? 0 : a.rosterReady ? 1 : 2;
      const rankB = b.active ? 0 : b.rosterReady ? 1 : 2;
      return rankA - rankB;
    });

  const activePctItems = STAT_LABEL_PCT.filter((item) => totalPct[item.key] > 0);
  const visibleFactions = codexFaction === 'all' ? FACTION_ORDER : [codexFaction];

  return (
    <div className="app-full-h fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#efe6d2] text-[#1e1915] safe-top safe-bottom">
      {/* 顶部紧凑标题与双页签 */}
      <header className="shrink-0 border-b border-[#3a4254] bg-[#171d29] px-3.5 py-2.5 text-[#fdf6e3] shadow">
        <div className="mx-auto max-w-4xl space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <Link2 className="h-4 w-4 shrink-0 text-[#fde047]" />
              <h2 className="font-title truncate text-base text-white">阵型羁绊 · 群雄名将谱</h2>
            </div>
            <span className="shrink-0 rounded-md bg-[#263147] px-2 py-0.5 text-[11px] font-bold text-[#fde047] tabular-nums">
              已生效 {activeBonds.length} 条 · 图鉴 {codex.unlockedCount}/{codex.totalCount}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setSubTab('bonds')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                subTab === 'bonds'
                  ? 'bg-[#b8332a] text-white shadow'
                  : 'bg-[#263042] text-[#cbd5e1]'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              阵型羁绊（{activeBonds.length}生效）
            </button>
            <button
              type="button"
              onClick={() => setSubTab('codex')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition tabular-nums ${
                subTab === 'codex'
                  ? 'bg-[#c68b2c] text-slate-950 shadow'
                  : 'bg-[#263042] text-[#cbd5e1]'
              }`}
            >
              <BookMarked className="h-3.5 w-3.5" />
              群雄名将谱（{codex.unlockedCount}/{codex.totalCount}）
            </button>
          </div>
        </div>
      </header>

      {/* 主体内容区 */}
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-3 overflow-y-auto px-3.5 py-3 text-xs">
        {subTab === 'bonds' ? (
          <>
            {/* 1. 当前出战队列生效总加成汇总 */}
            <section className="rounded-2xl border-2 border-[#c68b2c]/70 bg-[#fffaf0] p-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#6e3b12]">
                  <Sparkles className="h-3.5 w-3.5 text-[#b8332a]" />
                  当前出战队列实时羁绊总加成
                </span>
                <div className="flex items-center gap-1">
                  {partyUnits.map((u) => (
                    <div
                      key={u.uid}
                      className="inline-flex items-center gap-0.5 rounded-md border border-[#dfd0b3] bg-white px-1 py-0.5"
                    >
                      <FactionBadge faction={u.faction} compact />
                      <span className="max-w-[54px] truncate text-[10px] font-bold text-[#1e1915]">
                        {u.name}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {activePctItems.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5 tabular-nums">
                  {activePctItems.map((item) => (
                    <span
                      key={item.key}
                      className={`rounded-lg px-2 py-1 text-xs font-extrabold ${item.cls}`}
                    >
                      {item.label} +{Math.round(totalPct[item.key] * 100)}%
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-[11px] text-[#7a6855]">
                  当前暂未激活羁绊：在驿馆上阵同阵营 2 人以上，或搭配下方情缘名将即可全队即时生效！
                </p>
              )}
            </section>

            {/* 2. 四大阵营共鸣（2/3/4 人进度一目了然） */}
            <section className="space-y-2">
              <h3 className="text-xs font-extrabold text-[#5c3d15]">一、四大阵营共鸣（同阵营上阵 2 / 3 / 4 人）</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {FACTION_ORDER.map((faction) => {
                  const meta = FACTION_RESONANCE_DESC[faction];
                  const fStyle = FACTION_STYLE[faction];
                  const count = factionPartyCount[faction];
                  const activeTier = count >= 4 ? 4 : count >= 3 ? 3 : count >= 2 ? 2 : 0;

                  return (
                    <div
                      key={faction}
                      className={`rounded-xl border-2 border-l-4 p-2.5 shadow-sm ${fStyle.borderLeftCls} ${
                        activeTier > 0
                          ? 'border-emerald-400/80 bg-emerald-50/40'
                          : 'border-[#dfd0b3] bg-[#fcf8ee]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <FactionBadge faction={faction} />
                          <span className={`text-sm font-extrabold ${fStyle.textCls}`}>
                            {meta.name}
                          </span>
                        </div>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                            activeTier > 0
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#efe3c8] text-[#6e5c4a]'
                          }`}
                        >
                          当前 {count}/4 人
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-3 gap-1 tabular-nums">
                        {meta.tiers.map((tier) => {
                          const reached = activeTier === tier.count;
                          const passed = count >= tier.count;
                          return (
                            <div
                              key={tier.count}
                              className={`rounded-lg border px-1.5 py-1 text-center ${
                                reached
                                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                                  : passed
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                    : 'border-[#e5d8bd] bg-white text-[#6e5c4a]'
                              }`}
                            >
                              <div className="text-[10px] font-extrabold">{tier.count}人</div>
                              <div className="mt-0.5 text-[10px] font-semibold leading-tight">
                                {tier.text}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 3. 名将情缘羁绊 */}
            <section className="space-y-2">
              <h3 className="text-xs font-extrabold text-[#5c3d15]">二、名将情缘羁绊（同时上阵即全队生效）</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {orderedHeroBonds.map(({ hb, active, rosterReady }) => (
                  <div
                    key={hb.id}
                    className={`rounded-xl border-2 p-2.5 shadow-sm ${
                      active
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                        : rosterReady
                          ? 'border-amber-400 bg-amber-50/75 text-[#3d2b12]'
                          : 'border-[#dfd0b3] bg-[#fcf8ee] text-[#4a3e33]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-sm font-extrabold">【{hb.name}】</span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                          active
                            ? 'bg-emerald-600 text-white'
                            : rosterReady
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-[#efe5cf] text-[#7a6855]'
                        }`}
                      >
                        {active && <CheckCircle2 className="h-3 w-3" />}
                        {active ? '已激活' : rosterReady ? '名册已齐·可上阵' : '未激活'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] font-semibold text-[#6e5c4a]">
                      条件：{hb.requirementText}
                    </p>
                    <p className="mt-0.5 text-xs font-extrabold text-[#2a6f4e]">{hb.summary}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : (
          <>
            {/* 名将谱永久加成概览 + 阵营筛选 */}
            <section className="rounded-2xl border-2 border-[#c68b2c]/70 bg-[#fffaf0] p-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-extrabold text-[#1e1915] tabular-nums">
                    已收录名将 {codex.unlockedCount} / {codex.totalCount} 位
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#5c4f41]">
                    点亮图鉴即永久提供全队常驻属性，遣散或合魄升星绝不掉收集进度！
                  </p>
                </div>
                <span className="rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-extrabold text-emerald-900 tabular-nums">
                  全队生/攻/防 +{Math.round(codex.hpAtkDefPct * 1000) / 10}%
                </span>
              </div>

              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#e6dac2]">
                <div
                  className="h-full bg-gradient-to-r from-[#c68b2c] to-[#2a6f4e] transition-all"
                  style={{
                    width: `${Math.round((codex.unlockedCount / Math.max(1, codex.totalCount)) * 100)}%`,
                  }}
                />
              </div>

              {/* 阵营快速筛选 */}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCodexFaction('all')}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                    codexFaction === 'all'
                      ? 'border-[#2b221c] bg-[#2b221c] text-[#f4d58d]'
                      : 'border-[#d8c8a8] bg-white text-[#3d3227]'
                  }`}
                >
                  全部阵营
                </button>
                {FACTION_ORDER.map((faction) => {
                  const fStyle = FACTION_STYLE[faction];
                  const ids = CODEX_UNIT_IDS.filter((id) => UNIT_TEMPLATES[id]?.faction === faction);
                  const got = ids.filter((id) => unlockedSet.has(id)).length;
                  const active = codexFaction === faction;
                  return (
                    <button
                      key={faction}
                      type="button"
                      onClick={() => setCodexFaction(faction)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition tabular-nums ${
                        active ? fStyle.pillActiveCls : 'border-[#d8c8a8] bg-white text-[#3d3227]'
                      }`}
                    >
                      {fStyle.fullName} {got}/{ids.length}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 按阵营分区展示全名将谱 */}
            {visibleFactions.map((faction) => {
              const fStyle = FACTION_STYLE[faction];
              const ids = CODEX_UNIT_IDS.filter((id) => UNIT_TEMPLATES[id]?.faction === faction);
              if (ids.length === 0) return null;
              const got = ids.filter((id) => unlockedSet.has(id)).length;

              return (
                <section key={faction} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <FactionBadge faction={faction} />
                      <h3 className={`text-sm font-extrabold ${fStyle.textCls}`}>
                        {fStyle.fullName}名将
                      </h3>
                    </div>
                    <span className="text-[11px] font-bold text-[#6e5c4a] tabular-nums">
                      已收录 {got}/{ids.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {ids.map((tplId) => {
                      const tpl = UNIT_TEMPLATES[tplId];
                      if (!tpl) return null;
                      const unlocked = unlockedSet.has(tplId);
                      const sourceHint = unitSourceMap.get(tplId) ?? '野外招降';

                      return (
                        <div
                          key={tplId}
                          className={`flex items-center gap-2 rounded-xl border-2 border-l-4 p-2 ${fStyle.borderLeftCls} ${
                            unlocked
                              ? 'border-amber-400/80 bg-white shadow-sm'
                              : 'border-[#dfd0b3] bg-[#ece3cf]/70 opacity-75'
                          }`}
                        >
                          <div className={unlocked ? '' : 'grayscale'}>
                            <ChibiAvatar appearance={tpl.appearance} size={38} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-xs font-extrabold text-[#1e1915]">
                                {tpl.name}
                              </span>
                              <span
                                className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-extrabold ${
                                  unlocked
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-[#dfd4bc] text-[#6e5c4a]'
                                }`}
                              >
                                {unlocked ? '已收' : '未得'}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-[10px] font-semibold text-[#7a6855]">
                              {unlocked ? tpl.title : `出没：${sourceHint}`}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </>
        )}
      </main>

      {/* 底部固定单手返回栏 */}
      <footer className="shrink-0 border-t border-[#d8c8a8] bg-[#fcf8ee] px-3.5 py-2.5 shadow-lg">
        <div className="mx-auto max-w-4xl">
          <button
            type="button"
            onClick={onBack}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] py-2.5 text-sm font-extrabold text-[#3d3227] active:scale-[0.98]"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </button>
        </div>
      </footer>
    </div>
  );
}
