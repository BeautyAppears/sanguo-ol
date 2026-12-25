import { HERO_CLASSES, STORY_SCENES, UNIT_TEMPLATES, type ChibiAppearance } from '@sanguo/core';
import { FastForward, Sparkles, Swords } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { useGameStore } from '../stores/useGameStore.js';

function resolveAvatar(
  avatarKey: string | undefined,
  heroClassId: string | undefined,
): ChibiAppearance | null {
  if (!avatarKey) {
    if (heroClassId && HERO_CLASSES[heroClassId as keyof typeof HERO_CLASSES]) {
      return HERO_CLASSES[heroClassId as keyof typeof HERO_CLASSES].appearance;
    }
    return null;
  }
  for (const cls of Object.values(HERO_CLASSES)) {
    if (cls.appearance.textureKey === avatarKey) return cls.appearance;
  }
  for (const tpl of Object.values(UNIT_TEMPLATES)) {
    if (tpl.appearance.textureKey === avatarKey) return tpl.appearance;
  }
  return null;
}

/**
 * 全屏沉浸式视觉小说剧场：
 * - 铺满整屏展示 16:9 过场 CG 与大号 Q 版说话角色立绘；
 * - 无分支选项时，点击屏幕任意位置自然推进下一句；
 * - 出现剧情分支选项或奇遇终幕去向选择时锁定穿透，避免误触跳过抉择。
 */
export function StoryModal() {
  const { activeStoryId, gameState, doStoryChoice, finishStory } = useGameStore();
  const [lineIdx, setLineIdx] = useState(0);
  const [showingChoice, setShowingChoice] = useState(false);
  const [choiceEpilogue, setChoiceEpilogue] = useState<string | null>(null);

  useEffect(() => {
    setLineIdx(0);
    setShowingChoice(false);
    setChoiceEpilogue(null);
  }, [activeStoryId]);

  if (!activeStoryId) return null;
  const scene = STORY_SCENES[activeStoryId];
  if (!scene) return null;

  const isStrangerGift = activeStoryId === 'hidden_stranger_gift';
  const isAtLastLine = lineIdx >= scene.lines.length - 1;
  const showStrangerFinalActions = isStrangerGift && isAtLastLine;
  // 只有分支抉择或陌路奇遇终幕二选一时才锁定全屏点击推进
  const lockTapAdvance = showingChoice || showStrangerFinalActions;

  const line = scene.lines[Math.min(lineIdx, scene.lines.length - 1)];
  const avatar =
    line.side === 'center' || showingChoice || choiceEpilogue
      ? null
      : resolveAvatar(line.avatarKey, line.speaker === '你' ? gameState?.heroClassId : undefined);

  const handleScreenTap = () => {
    if (lockTapAdvance) return;

    if (choiceEpilogue) {
      finishStory(false);
      return;
    }
    if (!isAtLastLine) {
      setLineIdx((i) => i + 1);
      return;
    }
    if (scene.choice) {
      setShowingChoice(true);
      return;
    }
    finishStory(false);
  };

  const handlePickOption = (optionId: string) => {
    const epilogue = doStoryChoice(scene.id, optionId);
    setShowingChoice(false);
    setChoiceEpilogue(epilogue ?? '你的抉择已铭刻于乱世之中。');
  };

  return (
    <div
      role="presentation"
      onClick={handleScreenTap}
      className={`app-full-h fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#0e131d] text-[#f8f4ec] select-none safe-top safe-bottom ${
        lockTapAdvance ? 'cursor-default' : 'cursor-pointer'
      }`}
    >
      {/* 1. 满屏视觉底图（高清 16:9 过场 CG 或深墨鎏金古风底） */}
      {scene.backdropImage ? (
        <>
          <img
            src={scene.backdropImage}
            alt={scene.title}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            draggable={false}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-black/15 to-[#0b0f17]/95" />
        </>
      ) : (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#172033] via-[#1c2330] to-[#0d1119]" />
      )}

      {/* 2. 顶部悬浮章回信息与右上角独立跳过按钮 */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex min-w-0 items-center gap-2 rounded-full border border-[#c68b2c]/50 bg-black/55 px-3.5 py-1.5 backdrop-blur-sm">
          <span className="shrink-0 rounded bg-[#b8332a] px-2 py-0.5 text-xs font-extrabold text-white">
            {scene.chapterLabel}
          </span>
          <span className="font-title truncate text-sm text-[#fdf6e3] sm:text-base">
            {scene.title}
          </span>
        </div>

        {!scene.choice && !isStrangerGift && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              finishStory(false);
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/25 bg-black/55 px-3 py-1.5 text-xs font-bold text-[#e6dcc6] backdrop-blur-sm active:scale-95"
          >
            <FastForward className="h-3.5 w-3.5" />
            跳过
          </button>
        )}
      </header>

      {/* 3. 中央分支抉择浮层（仅在需要玩家做分支选择时居中呈现） */}
      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col justify-end px-4 pb-3 sm:px-6">
        {showingChoice && scene.choice ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="my-auto rounded-2xl border-2 border-[#c68b2c] bg-[#141925]/92 p-5 shadow-2xl backdrop-blur-md"
          >
            <div className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#fde047] sm:text-base">
              <Sparkles className="h-4 w-4 shrink-0 text-[#f59e0b]" />
              <span>{scene.choice.prompt}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {scene.choice.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePickOption(opt.id)}
                  className="flex flex-col items-start rounded-xl border-2 border-[#c68b2c]/60 bg-[#f6f0e2] p-4 text-left text-[#1e1915] shadow-lg transition hover:border-[#fde047] hover:bg-[#fffaf0] active:scale-[0.98]"
                >
                  <span className="text-sm font-extrabold sm:text-base">{opt.label}</span>
                  <span className="mt-1.5 rounded bg-[#eadcc0] px-2 py-0.5 text-xs font-bold text-[#6e3b12]">
                    {opt.subtitle}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* 对白阶段：说话人物大号 Q 版透明立绘悬立在字幕框上方 */
          avatar && (
            <div
              className={`pointer-events-none flex w-full pb-1 ${
                line.side === 'right' ? 'justify-end pr-2 sm:pr-6' : 'justify-start pl-2 sm:pl-6'
              }`}
            >
              <ChibiAvatar
                appearance={avatar}
                size={136}
                className="drop-shadow-[0_10px_22px_rgba(0,0,0,0.75)]"
              />
            </div>
          )
        )}
      </div>

      {/* 4. 底部全宽玄墨鎏金高清字幕框 */}
      {!showingChoice && (
        <footer className="relative z-10 mx-auto w-full max-w-3xl px-3 pb-4 sm:px-6 sm:pb-6">
          <div className="rounded-2xl border-2 border-[#c68b2c]/80 bg-[#121722]/90 px-4 py-4 shadow-2xl backdrop-blur-md sm:px-6 sm:py-5">
            {choiceEpilogue ? (
              <>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="rounded bg-[#c68b2c] px-2 py-0.5 text-xs font-extrabold text-slate-950">
                    抉择回响
                  </span>
                </div>
                <p className="min-h-[3.5rem] text-base leading-relaxed text-[#f8f4ec] sm:text-lg">
                  {choiceEpilogue}
                </p>
                <div className="mt-3 flex items-center justify-end text-xs font-bold text-[#f4d58d]">
                  <span className="animate-pulse">
                    {activeStoryId === 'prologue_mentor' && !gameState?.flags.prologueCompleted
                      ? '点击屏幕拔剑出城 · 迎战官道山贼 ▸'
                      : '点击屏幕任意处继续征程 ▸'}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <span className="font-title text-base text-[#fde68a] sm:text-lg">
                    {line.speaker === '你' && gameState ? gameState.playerName : line.speaker}
                  </span>
                  {line.speakerTitle && (
                    <span className="rounded bg-[#c68b2c]/25 px-2 py-0.5 text-xs font-bold text-[#f4d58d]">
                      {line.speakerTitle}
                    </span>
                  )}
                </div>

                <p className="min-h-[3.75rem] text-base leading-relaxed text-[#f8f4ec] sm:text-lg">
                  {line.text}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                  <span className="text-xs font-semibold text-[#94a3b8] tabular-nums">
                    {lineIdx + 1} / {scene.lines.length}
                  </span>

                  {showStrangerFinalActions ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex flex-wrap gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => finishStory(false)}
                        className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-xs font-bold text-[#f8f4ec] active:scale-95 sm:text-sm"
                      >
                        返回主城
                      </button>
                      <button
                        type="button"
                        onClick={() => finishStory(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#b8332a] px-4 py-2 text-xs font-extrabold text-white shadow active:scale-95 sm:text-sm"
                      >
                        <Swords className="h-4 w-4" />
                        携双盗贼，再战官道！
                      </button>
                    </div>
                  ) : (
                    <span className="animate-pulse text-xs font-bold text-[#f4d58d]">
                      {isAtLastLine && scene.choice
                        ? '点击屏幕任意处做出抉择 ▸'
                        : isAtLastLine
                          ? '点击屏幕任意处结束剧情 ▸'
                          : '点击屏幕任意处继续 ▸'}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
