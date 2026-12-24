import { HERO_CLASS_LIST, SKILLS, type HeroClassId } from '@sanguo/core';
import { BookOpen, FolderUp, Play, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AUTO_SAVE_SLOT } from '../adapters/localAdapters.js';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { FactionBadge } from '../components/FactionBadge.js';
import { useGameStore } from '../stores/useGameStore.js';

export function TitleScreen() {
  const { saveSlots, refreshSlots, startNewGame, loadFromSlot, deleteSlot, importSaveFromText } =
    useGameStore();

  const [playerName, setPlayerName] = useState('乱世少侠');
  const [selectedClass, setSelectedClass] = useState<HeroClassId>('warrior');
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');

  useEffect(() => {
    void refreshSlots();
  }, [refreshSlots]);

  const activeCls = HERO_CLASS_LIST.find((c) => c.id === selectedClass) ?? HERO_CLASS_LIST[0];

  return (
    <div className="app-min-h bg-[#141923] text-[#f8f4ec] safe-top safe-bottom">
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
        {/* 古风主标题横幅 */}
        <header className="mb-6 rounded-2xl border border-[#c68b2c]/40 bg-gradient-to-b from-[#1f2636] to-[#171c28] p-5 text-center shadow-xl">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#e9c46a]/40 bg-[#c68b2c]/15 px-3 py-1 text-xs font-semibold text-[#f4d58d]">
            <Sparkles className="h-3.5 w-3.5" />
            致敬青春 · 策略回合制三国 RPG
          </div>
          <h1 className="font-title text-3xl tracking-wider text-[#fdf6e3] sm:text-4xl">
            故梦三国 · 侠客行
          </h1>
          <p className="mt-2 text-sm text-[#d4cbb8] sm:text-base">
            陌路江湖奇遇 · 战阵招降名将 · 控制链断 BOSS 大招 · 舍命回血破局 · 透明防骗集市
          </p>
        </header>

        {/* 若存在本地存档，置顶快捷继续 */}
        {saveSlots.length > 0 && (
          <section className="mb-6 rounded-2xl border border-[#3a4254] bg-[#1b2230] p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-[#f4d58d]">
              <BookOpen className="h-4 w-4" />
              继续江湖征程（本地存档）
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {saveSlots.map((slot) => (
                <div
                  key={slot.slotId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#353f52] bg-[#141a26] px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-base font-bold text-white">
                        {slot.playerName}
                      </span>
                      <span className="rounded bg-[#c68b2c]/25 px-1.5 py-0.5 text-xs font-semibold text-[#f4d58d]">
                        {slot.slotId === AUTO_SAVE_SLOT ? '自动档' : slot.slotId.replace('slot_', '档位 ')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#b8c0d0] tabular-nums">
                      Lv.{slot.heroLevel} · {slot.gold} 铜钱 · 已破 {slot.clearedCount} 关
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void loadFromSlot(slot.slotId)}
                      className="rounded-lg bg-[#2a6f4e] px-3.5 py-2 text-sm font-bold text-white active:scale-95"
                    >
                      继续
                    </button>
                    <button
                      type="button"
                      aria-label="删除存档"
                      onClick={() => void deleteSlot(slot.slotId)}
                      className="rounded-lg border border-rose-500/40 bg-rose-950/50 p-2 text-rose-300 active:scale-95"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 创建新角色（四大初始职业流派 + Q版实时预览） */}
        <section className="rounded-2xl border border-[#d8c8a8] bg-[#f6f0e2] p-4 text-[#1e1915] shadow-xl sm:p-6">
          <h2 className="font-title mb-4 text-xl text-[#1e1915]">初入乱世 · 选择流派</h2>

          <div className="mb-4">
            <label htmlFor="hero-name" className="mb-1.5 block text-sm font-bold text-[#4a3e33]">
              少侠尊姓大名
            </label>
            <input
              id="hero-name"
              type="text"
              maxLength={10}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="输入你的侠名"
              className="w-full rounded-xl border-2 border-[#cbb794] bg-white px-3.5 py-2.5 text-base font-semibold text-[#1e1915] focus:border-[#b8332a] focus:outline-none"
            />
          </div>

          {/* 4 职业选择网格 */}
          <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {HERO_CLASS_LIST.map((cls) => {
              const selected = cls.id === selectedClass;
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => setSelectedClass(cls.id)}
                  className={`flex flex-col items-center rounded-xl border-2 p-3 text-center transition ${
                    selected
                      ? 'border-[#b8332a] bg-[#fffaf0] shadow-md ring-2 ring-[#b8332a]/20'
                      : 'border-[#d8c8a8] bg-[#fcf8ee] hover:border-[#b59c73]'
                  }`}
                >
                  <ChibiAvatar appearance={cls.appearance} size={68} />
                  <div className="mt-1.5 flex items-center gap-1">
                    <FactionBadge faction={cls.faction} />
                    <span className="text-sm font-bold text-[#1e1915]">{cls.name}</span>
                  </div>
                  <span className="mt-0.5 text-xs font-medium text-[#6b5b4b]">
                    {cls.recommendedRole}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 当前选中职业详情面板 */}
          <div className="mb-5 rounded-xl border border-[#d8c8a8] bg-[#fffcf4] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FactionBadge faction={activeCls.faction} />
                <span className="text-base font-bold text-[#1e1915]">
                  {activeCls.name} · {activeCls.title}
                </span>
              </div>
              <span className="text-xs font-bold text-[#8e241d] tabular-nums">
                生命 {activeCls.baseStats.maxHp} · 攻击 {activeCls.baseStats.atk} · 速度{' '}
                {activeCls.baseStats.spd}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#3d342c]">{activeCls.summary}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {activeCls.starterSkillIds
                .filter((id) => id !== 'basic_attack')
                .map((skillId) => {
                  const sk = SKILLS[skillId];
                  return (
                    <span
                      key={skillId}
                      className="rounded-md border border-[#d6b685] bg-[#f8ecd4] px-2.5 py-1 text-xs font-bold text-[#6e3b12]"
                    >
                      招牌技：{sk?.name ?? skillId}
                    </span>
                  );
                })}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => void startNewGame(playerName, selectedClass)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#b8332a] px-5 py-3.5 text-base font-bold text-white shadow-md active:scale-[0.98]"
            >
              <Play className="h-5 w-5 fill-current" />
              踏入乱世（孤身仗剑启程）
            </button>
            <button
              type="button"
              onClick={() => setShowImport((v) => !v)}
              className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] px-4 py-3 text-sm font-bold text-[#3d3227] active:scale-[0.98]"
            >
              <FolderUp className="h-4 w-4" />
              导入 JSON 存档
            </button>
          </div>

          {showImport && (
            <div className="mt-4 rounded-xl border border-[#cbb794] bg-white p-3">
              <textarea
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="将之前导出的存档 JSON 粘贴到这里……"
                className="w-full rounded-lg border border-[#d8c8a8] p-2.5 text-xs text-[#1e1915] focus:border-[#b8332a] focus:outline-none"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowImport(false)}
                  className="rounded-lg px-3 py-1.5 text-sm font-semibold text-[#6b5b4b]"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => void importSaveFromText(importText)}
                  className="rounded-lg bg-[#2a6f4e] px-4 py-1.5 text-sm font-bold text-white"
                >
                  确认导入
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
