import { HERO_CLASS_LIST, SKILLS, type HeroClassId } from '@sanguo/core';
import { BookOpen, FolderUp, Play, PlusCircle, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AUTO_SAVE_SLOT } from '../adapters/localAdapters.js';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { FactionBadge } from '../components/FactionBadge.js';
import { useGameStore } from '../stores/useGameStore.js';

type TitleModal = 'none' | 'create' | 'saves' | 'import';

/**
 * 零滚动条的一屏国风电影级开屏启动页：
 * - 满屏《乱世初启》破晓 CG + 片名与核心行动按钮，一屏装满绝不产生滚动条；
 * - 创角选流派、多档位读档、导入 JSON 全部以紧凑浮窗呈现。
 */
export function TitleScreen() {
  const { saveSlots, refreshSlots, startNewGame, loadFromSlot, deleteSlot, importSaveFromText } =
    useGameStore();

  const [activeModal, setActiveModal] = useState<TitleModal>('none');
  const [playerName, setPlayerName] = useState('乱世少侠');
  const [selectedClass, setSelectedClass] = useState<HeroClassId>('warrior');
  const [importText, setImportText] = useState('');

  useEffect(() => {
    void refreshSlots();
  }, [refreshSlots]);

  const latestSlot = saveSlots[0] ?? null;
  const activeCls = HERO_CLASS_LIST.find((c) => c.id === selectedClass) ?? HERO_CLASS_LIST[0];

  return (
    <div className="app-full-h relative flex flex-col justify-between overflow-hidden bg-[#101520] text-[#f8f4ec] safe-top safe-bottom">
      {/* 满屏国风破晓 CG 底图 + 氛围渐变 */}
      <img
        src="/assets/cg/cg_prologue_dawn.webp"
        alt="故梦三国·侠客行"
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center"
        draggable={false}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0f1522]/75 via-[#101624]/35 to-[#0b0f18]/95" />

      {/* 上半屏：片名与副标题 */}
      <header className="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center px-5 pt-10 text-center sm:pt-14">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#fde68a]/45 bg-black/45 px-3.5 py-1 text-xs font-bold text-[#fde68a] backdrop-blur-sm">
          <Sparkles className="h-3.5 w-3.5" />
          致敬青春 · 原创策略回合制三国 RPG
        </div>
        <h1 className="font-title mt-4 text-4xl tracking-[0.08em] text-[#fff8e7] drop-shadow-[0_6px_18px_rgba(0,0,0,0.8)] sm:text-5xl">
          故梦三国 · 侠客行
        </h1>
        <p className="mt-3 max-w-md text-xs leading-relaxed text-[#e6dfd0] drop-shadow sm:text-sm">
          陌路奇遇 · 战阵招降 · 控制链断 BOSS 大招 · 舍命续航 · 九州大地图
        </p>
      </header>

      {/* 下半屏：一屏到位的行动按钮栈 */}
      <footer className="relative z-10 mx-auto w-full max-w-md px-5 pb-8 sm:pb-12">
        <div className="space-y-2.5 rounded-2xl border border-[#c68b2c]/45 bg-[#121824]/82 p-4 shadow-2xl backdrop-blur-md">
          {latestSlot ? (
            <>
              <button
                type="button"
                onClick={() => void loadFromSlot(latestSlot.slotId)}
                className="flex w-full items-center justify-between gap-2 rounded-xl bg-[#b8332a] px-4 py-3.5 text-left text-white shadow-lg transition hover:bg-[#a12a22] active:scale-[0.98]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Play className="h-5 w-5 shrink-0 fill-current" />
                  <div className="min-w-0">
                    <div className="truncate text-base font-extrabold leading-tight">
                      继续征程 · {latestSlot.playerName}
                    </div>
                    <div className="mt-0.5 text-xs text-rose-100 tabular-nums">
                      Lv.{latestSlot.heroLevel} · {latestSlot.gold} 铜钱 · 已破 {latestSlot.clearedCount} 关
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-md bg-black/25 px-2 py-0.5 text-[11px] font-bold text-[#fde68a]">
                  {latestSlot.slotId === AUTO_SAVE_SLOT ? '自动档' : '最近档'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal('create')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#c68b2c]/60 bg-[#232c3f] py-3 text-sm font-bold text-[#fdf6e3] active:scale-[0.98]"
                >
                  <PlusCircle className="h-4 w-4 text-[#fde047]" />
                  开启新江湖
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('saves')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 py-3 text-sm font-bold text-[#e2e8f0] active:scale-[0.98] tabular-nums"
                >
                  <BookOpen className="h-4 w-4 text-[#f4d58d]" />
                  全部存档 ({saveSlots.length})
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setActiveModal('create')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#b8332a] py-3.5 text-base font-extrabold text-white shadow-lg transition hover:bg-[#a12a22] active:scale-[0.98]"
            >
              <Play className="h-5 w-5 fill-current" />
              踏入乱世 · 开启新江湖
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveModal('import')}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-black/25 py-2.5 text-xs font-bold text-[#cbd5e1] active:scale-[0.98]"
          >
            <FolderUp className="h-3.5 w-3.5 text-[#f4d58d]" />
            导入 JSON 存档备份
          </button>
        </div>
      </footer>

      {/* 浮窗 1：紧凑一屏创角浮窗（4 列 Q 版头像点选 + 详情卡） */}
      {activeModal === 'create' && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 sm:items-center sm:p-4"
          onClick={() => setActiveModal('none')}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border-2 border-[#c68b2c] bg-[#f6f0e2] text-[#1e1915] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative shrink-0 border-b border-[#d8c8a8] bg-[#221c18] px-4 py-3 text-[#fdf6e3]">
              <button
                type="button"
                aria-label="关闭创角窗口"
                onClick={() => setActiveModal('none')}
                className="absolute right-2.5 top-2.5 rounded-lg border border-white/25 bg-white/10 p-1.5 text-white active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
              <h2 className="font-title pr-10 text-lg text-white">初入乱世 · 选定职业流派</h2>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {/* 侠名输入 */}
              <div className="flex items-center gap-2">
                <label htmlFor="hero-name" className="shrink-0 text-xs font-bold text-[#4a3e33]">
                  少侠名号
                </label>
                <input
                  id="hero-name"
                  type="text"
                  maxLength={10}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="输入你的侠名"
                  className="min-w-0 flex-1 rounded-xl border-2 border-[#cbb794] bg-white px-3 py-2 text-sm font-bold text-[#1e1915] focus:border-[#b8332a] focus:outline-none"
                />
              </div>

              {/* 一排 4 列紧凑 Q 版职业切换胶囊 */}
              <div className="grid grid-cols-4 gap-1.5">
                {HERO_CLASS_LIST.map((cls) => {
                  const selected = cls.id === selectedClass;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setSelectedClass(cls.id)}
                      className={`flex flex-col items-center rounded-xl border-2 px-1 py-2 text-center transition ${
                        selected
                          ? 'border-[#b8332a] bg-[#fffaf0] shadow-sm'
                          : 'border-[#d8c8a8] bg-[#fcf8ee]'
                      }`}
                    >
                      <ChibiAvatar appearance={cls.appearance} size={48} />
                      <span className="mt-1 truncate text-xs font-extrabold text-[#1e1915]">
                        {cls.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 选中职业精简情报卡 */}
              <div className="rounded-xl border border-[#d8c8a8] bg-white p-3">
                <div className="flex items-center gap-3">
                  <div className="shrink-0 rounded-xl border border-[#e0d2b6] bg-[#fffaf0] p-1">
                    <ChibiAvatar appearance={activeCls.appearance} size={64} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <FactionBadge faction={activeCls.faction} />
                      <span className="text-sm font-extrabold text-[#1e1915]">
                        {activeCls.name} · {activeCls.recommendedRole}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4a3e33]">
                      {activeCls.summary}
                    </p>
                    <div className="mt-1.5 text-[11px] font-bold text-[#8e241d] tabular-nums">
                      生 {activeCls.baseStats.maxHp} · 气 {activeCls.baseStats.maxMp} · 攻{' '}
                      {activeCls.baseStats.atk} · 防 {activeCls.baseStats.def} · 速{' '}
                      {activeCls.baseStats.spd}
                    </div>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[#efe4cd] pt-2">
                  {activeCls.starterSkillIds
                    .filter((id) => id !== 'basic_attack')
                    .map((skillId) => (
                      <span
                        key={skillId}
                        className="rounded-md bg-[#f8ecd4] px-2 py-0.5 text-[11px] font-bold text-[#6e3b12]"
                      >
                        招牌：{SKILLS[skillId]?.name ?? skillId}
                      </span>
                    ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => void startNewGame(playerName, selectedClass)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#b8332a] py-3 text-sm font-extrabold text-white shadow active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                孤身仗剑 · 踏入乱世！
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 浮窗 2：本地多档位读取与删除 */}
      {activeModal === 'saves' && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 sm:items-center sm:p-4"
          onClick={() => setActiveModal('none')}
        >
          <div
            className="flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border-2 border-[#c68b2c] bg-[#f6f0e2] text-[#1e1915] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative shrink-0 border-b border-[#d8c8a8] bg-[#221c18] px-4 py-3 text-[#fdf6e3]">
              <button
                type="button"
                aria-label="关闭存档列表"
                onClick={() => setActiveModal('none')}
                className="absolute right-2.5 top-2.5 rounded-lg border border-white/25 bg-white/10 p-1.5 text-white active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
              <h2 className="font-title pr-10 text-base text-white">选择本地存档继续</h2>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {saveSlots.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#786855]">暂无本地存档。</p>
              ) : (
                saveSlots.map((slot) => (
                  <div
                    key={slot.slotId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#dfd0b3] bg-white px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-[#1e1915]">
                          {slot.playerName}
                        </span>
                        <span className="rounded bg-[#efe3c8] px-1.5 py-0.5 text-[10px] font-bold text-[#6e3b12]">
                          {slot.slotId === AUTO_SAVE_SLOT
                            ? '自动档'
                            : slot.slotId.replace('slot_', '档位 ')}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#6e5c4a] tabular-nums">
                        Lv.{slot.heroLevel} · {slot.gold} 铜钱 · 已破 {slot.clearedCount} 关
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void loadFromSlot(slot.slotId)}
                        className="rounded-lg bg-[#2a6f4e] px-3 py-1.5 text-xs font-bold text-white active:scale-95"
                      >
                        继续
                      </button>
                      <button
                        type="button"
                        aria-label="删除存档"
                        onClick={() => void deleteSlot(slot.slotId)}
                        className="rounded-lg border border-rose-300 bg-rose-50 p-1.5 text-rose-700 active:scale-95"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 浮窗 3：导入 JSON 存档 */}
      {activeModal === 'import' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setActiveModal('none')}
        >
          <div
            className="relative w-full max-w-md rounded-2xl border-2 border-[#c68b2c] bg-[#f6f0e2] p-5 text-[#1e1915] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="关闭导入窗口"
              onClick={() => setActiveModal('none')}
              className="absolute right-3 top-3 rounded-lg border border-[#d8c8a8] bg-white p-1.5 text-[#5c4f41]"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="font-title pr-10 text-base text-[#1e1915]">导入 JSON 存档备份</h2>
            <textarea
              rows={5}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="将之前导出的存档 JSON 粘贴到这里……"
              className="mt-3 w-full rounded-xl border border-[#cbb794] bg-white p-2.5 text-xs text-[#1e1915] focus:border-[#b8332a] focus:outline-none"
            />
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="flex-1 rounded-xl border border-[#c2ae89] bg-[#efe5cf] py-2.5 text-sm font-bold text-[#3d3227]"
              >
                取消
              </button>
              <button
                type="button"
                disabled={!importText.trim()}
                onClick={() => void importSaveFromText(importText)}
                className="flex-1 rounded-xl bg-[#2a6f4e] py-2.5 text-sm font-bold text-white disabled:opacity-40"
              >
                确认导入
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
