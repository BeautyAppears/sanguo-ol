import { lazy, Suspense, useEffect } from 'react';
import { useGameStore } from './stores/useGameStore.js';
import { EncounterModal } from './ui/EncounterModal.js';
import { StoryModal } from './ui/StoryModal.js';
import { TitleScreen } from './ui/TitleScreen.js';
import { TownHub } from './ui/TownHub.js';

// 模块级常驻已解码背景图引用，防止切出战斗/子页后浏览器回收位图导致回主城闪烁重绘
const WARM_IMAGE_CACHE: HTMLImageElement[] = [];

function warmUpCoreImages() {
  if (WARM_IMAGE_CACHE.length > 0 || typeof Image === 'undefined') return;
  for (const src of ['/assets/town_home.webp', '/assets/world_map.webp']) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    if (typeof img.decode === 'function') {
      void img.decode().catch(() => undefined);
    }
    WARM_IMAGE_CACHE.push(img);
  }
}

// 按需懒加载 Phaser 战场模块，使开屏与主城首屏加载更轻量迅捷
const BattleView = lazy(() =>
  import('./ui/BattleView.js').then((mod) => ({ default: mod.BattleView })),
);

export function App() {
  const { screen, toast } = useGameStore();

  useEffect(() => {
    warmUpCoreImages();
  }, []);

  return (
    <>
      {screen === 'title' && <TitleScreen />}
      {screen === 'town' && <TownHub />}
      {screen === 'battle' && (
        <Suspense
          fallback={
            <div className="app-full-h flex items-center justify-center bg-[#131822] text-base font-bold text-[#f4d58d]">
              正在铺开古风战场……
            </div>
          }
        >
          <BattleView />
        </Suspense>
      )}

      {/* 剧情对话剧场（拜师双盗贼 / 揭穿黑心摊主 / 九天玄女终章伏笔） */}
      <StoryModal />

      {/* 动态随机江湖微奇遇弹窗 */}
      <EncounterModal />

      {/* 轻量高清顶部 Toast 反馈 */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-3 top-3 z-[60] flex justify-center safe-top">
          <div
            className={`max-w-lg rounded-xl border px-4 py-2.5 text-sm font-bold shadow-xl ${
              toast.tone === 'success'
                ? 'border-emerald-400 bg-emerald-900/95 text-emerald-50'
                : toast.tone === 'warn'
                  ? 'border-rose-400 bg-rose-900/95 text-rose-50'
                  : 'border-[#c68b2c] bg-[#1d2433]/95 text-[#fdf6e3]'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </>
  );
}
