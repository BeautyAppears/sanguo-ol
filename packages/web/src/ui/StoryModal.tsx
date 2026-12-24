import { HERO_CLASSES, STORY_SCENES, UNIT_TEMPLATES, type ChibiAppearance } from '@sanguo/core';
import { ChevronRight, FastForward, Sparkles, Swords } from 'lucide-react';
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
 * 沉浸式古风配图剧情剧场：
 * - 支持 16:9 高清国风过场 CG 配图（序章 / 陌路赠贼隐藏奇遇 / 黑风破寨 / 虎牢战神）
 * - 支持多分支剧情选项（记录仁义/威望/智谋声望与差异奖励）
 */
export function StoryModal() {
  const { activeStoryId, gameState, doStoryChoice, finishStory } = useGameStore();
  const [lineIdx, setLineIdx] = useState(0);
  const [choiceEpilogue, setChoiceEpilogue] = useState<string | null>(null);

  useEffect(() => {
    setLineIdx(0);
    setChoiceEpilogue(null);
  }, [activeStoryId]);

  if (!activeStoryId) return null;
  const scene = STORY_SCENES[activeStoryId];
  if (!scene) return null;

  const isStrangerGift = activeStoryId === 'hidden_stranger_gift';
  const isAtEndOfLines = lineIdx >= scene.lines.length - 1;
  const showChoicePanel = Boolean(scene.choice && isAtEndOfLines && !choiceEpilogue);
  const line = scene.lines[Math.min(lineIdx, scene.lines.length - 1)];

  const avatar =
    line.side === 'center' || showChoicePanel || choiceEpilogue
      ? null
      : resolveAvatar(line.avatarKey, line.speaker === '你' ? gameState?.heroClassId : undefined);

  const handleNext = () => {
    if (choiceEpilogue) {
      finishStory(false);
      return;
    }
    if (isAtEndOfLines) {
      if (!scene.choice) {
        finishStory(false);
      }
      return;
    }
    setLineIdx((i) => i + 1);
  };

  const handlePickOption = (optionId: string) => {
    const epilogue = doStoryChoice(scene.id, optionId);
    setChoiceEpilogue(epilogue ?? '你的抉择已铭刻于乱世之中。');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-2 sm:items-center sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 border-[#c68b2c] bg-[#f6f0e2] text-[#1e1915] shadow-2xl">
        {/* 顶部章回栏 */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#d8c8a8] bg-[#221c18] px-4 py-2.5 text-[#fdf6e3]">
          <div className="min-w-0 truncate">
            <span className="mr-2 rounded bg-[#b8332a] px-2 py-0.5 text-xs font-bold">
              {scene.chapterLabel}
            </span>
            <span className="font-title text-base sm:text-lg">{scene.title}</span>
          </div>
          {!scene.choice && !isStrangerGift && (
            <button
              type="button"
              onClick={() => finishStory(false)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#fdf6e3]/25 px-2.5 py-1 text-xs font-semibold text-[#e6dcc6] active:scale-95"
            >
              <FastForward className="h-3.5 w-3.5" />
              跳过
            </button>
          )}
        </div>

        {/* 16:9 过场 CG 插画区 */}
        {scene.backdropImage && (
          <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-[#141923]">
            <img
              src={scene.backdropImage}
              alt={scene.title}
              className="h-full w-full select-none object-cover"
              draggable={false}
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#f6f0e2] via-[#f6f0e2]/35 to-transparent" />
          </div>
        )}

        {/* 对话与分支抉择主体 */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {showChoicePanel && scene.choice ? (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#783f04]">
                <Sparkles className="h-4 w-4 text-[#c68b2c]" />
                {scene.choice.prompt}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {scene.choice.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handlePickOption(opt.id)}
                    className="flex flex-col items-start rounded-xl border-2 border-[#cbb48c] bg-white p-3.5 text-left shadow-sm transition hover:border-[#b8332a] hover:bg-[#fffaf0] active:scale-[0.98]"
                  >
                    <span className="text-sm font-extrabold text-[#1e1915]">{opt.label}</span>
                    <span className="mt-1 rounded bg-[#fdf4df] px-2 py-0.5 text-xs font-bold text-[#8c5a2b]">
                      {opt.subtitle}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : choiceEpilogue ? (
            <div className="space-y-4">
              <p className="rounded-xl border border-[#e0d2b6] bg-white p-4 text-sm leading-relaxed text-[#2b241e] sm:text-base">
                {choiceEpilogue}
              </p>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => finishStory(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#b8332a] px-5 py-2.5 text-sm font-bold text-white shadow active:scale-95"
                >
                  继续征程
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-4 flex items-center gap-3.5">
                {avatar && (
                  <div className="shrink-0 rounded-2xl border-2 border-[#d8c8a8] bg-[#fffaf0] p-1 shadow-sm">
                    <ChibiAvatar appearance={avatar} size={68} />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-extrabold text-[#1e1915] sm:text-lg">
                      {line.speaker === '你' && gameState ? gameState.playerName : line.speaker}
                    </span>
                    {line.speakerTitle && (
                      <span className="rounded-md bg-[#eadcc0] px-2 py-0.5 text-xs font-bold text-[#6e3b12]">
                        {line.speakerTitle}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#2b241e] sm:text-base">
                    {line.text}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e0d2b6] pt-3">
                <span className="text-xs font-semibold text-[#756553] tabular-nums">
                  {lineIdx + 1} / {scene.lines.length}
                </span>

                {isStrangerGift && isAtEndOfLines ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => finishStory(false)}
                      className="rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] px-4 py-2 text-xs font-bold text-[#3d3227] active:scale-95 sm:text-sm"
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
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#b8332a] px-5 py-2.5 text-sm font-bold text-white shadow active:scale-95"
                  >
                    {isAtEndOfLines ? '继续征程' : '下一句'}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
