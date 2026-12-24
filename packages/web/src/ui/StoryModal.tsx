import { HERO_CLASSES, STORY_SCENES, UNIT_TEMPLATES, type ChibiAppearance } from '@sanguo/core';
import { ChevronRight, FastForward } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { useGameStore } from '../stores/useGameStore.js';

function resolveAvatar(avatarKey: string | undefined, heroClassId: string | undefined): ChibiAppearance | null {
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

export function StoryModal() {
  const { activeStoryId, gameState, finishStory } = useGameStore();
  const [lineIdx, setLineIdx] = useState(0);

  useEffect(() => {
    setLineIdx(0);
  }, [activeStoryId]);

  if (!activeStoryId) return null;
  const scene = STORY_SCENES[activeStoryId];
  if (!scene) return null;

  const line = scene.lines[Math.min(lineIdx, scene.lines.length - 1)];
  const isLast = lineIdx >= scene.lines.length - 1;
  const avatar =
    line.side === 'center'
      ? null
      : resolveAvatar(line.avatarKey, line.speaker === '你' ? gameState?.heroClassId : undefined);

  const handleNext = () => {
    if (isLast) {
      finishStory();
    } else {
      setLineIdx((i) => i + 1);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 sm:items-center sm:p-6">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border-2 border-[#c68b2c] bg-[#f6f0e2] text-[#1e1915] shadow-2xl">
        {/* 剧情顶栏 */}
        <div className="flex items-center justify-between border-b border-[#d8c8a8] bg-[#221c18] px-4 py-3 text-[#fdf6e3]">
          <div>
            <span className="mr-2 rounded bg-[#b8332a] px-2 py-0.5 text-xs font-bold">
              {scene.chapterLabel}
            </span>
            <span className="font-title text-base sm:text-lg">{scene.title}</span>
          </div>
          <button
            type="button"
            onClick={finishStory}
            className="inline-flex items-center gap-1 rounded-lg border border-[#fdf6e3]/25 px-2.5 py-1 text-xs font-semibold text-[#e6dcc6] active:scale-95"
          >
            <FastForward className="h-3.5 w-3.5" />
            跳过
          </button>
        </div>

        {/* 角色 Q 版形象与高清对话框 */}
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-4">
            {avatar && (
              <div className="rounded-2xl border-2 border-[#d8c8a8] bg-[#fffaf0] p-1.5 shadow-sm">
                <ChibiAvatar appearance={avatar} size={80} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-bold text-[#1e1915]">
                  {line.speaker === '你' && gameState ? gameState.playerName : line.speaker}
                </span>
                {line.speakerTitle && (
                  <span className="rounded-md bg-[#eadcc0] px-2 py-0.5 text-xs font-bold text-[#6e3b12]">
                    {line.speakerTitle}
                  </span>
                )}
              </div>
              <p className="mt-2 text-base leading-relaxed text-[#2b241e]">{line.text}</p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#e0d2b6] pt-4">
            <span className="text-xs font-semibold text-[#756553] tabular-nums">
              对话 {lineIdx + 1} / {scene.lines.length}
            </span>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#b8332a] px-5 py-2.5 text-sm font-bold text-white shadow active:scale-95 sm:text-base"
            >
              {isLast
                ? activeStoryId === 'prologue_mentor'
                  ? '拜谢师父，收下双盗贼！'
                  : '继续征程'
                : '下一句'}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
