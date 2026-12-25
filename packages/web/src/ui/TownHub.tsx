import {
  GACHA_UNLOCK_LEVEL,
  getRegionDef,
  hasCriticallyInjuredParty,
} from '@sanguo/core';
import {
  ArrowLeft,
  Coins,
  Home,
  LogOut,
  MapPin,
  Save,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useRef } from 'react';
import { YuanbaoIcon } from '../components/YuanbaoIcon.js';
import { useSoundMuted } from '../game/soundEngine.js';
import { useGameStore } from '../stores/useGameStore.js';
import { BondsCodexPage } from './BondsCodexPage.js';
import { CharacterTrainPage } from './CharacterTrainPage.js';
import { GachaPage } from './GachaPage.js';
import { GmPanel } from './GmPanel.js';
import { InventorySavePanel } from './InventorySavePanel.js';
import { MarketPanel } from './MarketPanel.js';
import { MentorPanel } from './MentorPanel.js';
import { SavePage } from './SaveModal.js';
import { StageSelectPanel } from './StageSelectPanel.js';
import { TavernPanel } from './TavernPanel.js';
import { TowerPage } from './TowerModal.js';
import { TownHomeScene } from './TownHomeScene.js';
import { WorldMapPage } from './WorldMapModal.js';

export function TownHub() {
  const {
    gameState,
    saveStatus,
    townTab,
    townSubPage,
    setTownTab,
    setStageSubTab,
    openSubPage,
    closeSubPage,
    returnToTitle,
    notify,
  } = useGameStore();
  const [soundMuted, toggleSoundMute] = useSoundMuted();
  const gmTapRef = useRef<{ count: number; lastTs: number }>({ count: 0, lastTs: 0 });

  if (!gameState) return null;

  /** 连点顶栏侠名 5 次秒开 GM 调试暗门，不污染日常主城视觉 */
  const handleHeroNameTap = () => {
    const now = Date.now();
    if (now - gmTapRef.current.lastTs > 1500) {
      gmTapRef.current = { count: 1, lastTs: now };
      return;
    }
    gmTapRef.current = { count: gmTapRef.current.count + 1, lastTs: now };
    if (gmTapRef.current.count >= 5) {
      gmTapRef.current = { count: 0, lastTs: 0 };
      openSubPage('gm');
    }
  };

  const backLabel = townTab === 'home' ? '返回主城' : '返回驿馆';
  const hero = gameState.roster.find((u) => u.isHero) ?? gameState.roster[0];
  const currentRegion = getRegionDef(gameState.currentRegionId ?? 'heifeng');
  const partyInjured = hasCriticallyInjuredParty(gameState);
  const isHome = townTab === 'home';

  return (
    <div
      className={
        isHome
          ? 'app-full-h flex w-full flex-col overflow-hidden bg-[#131822] text-[#f8f4ec]'
          : 'app-min-h flex w-full flex-col overflow-x-hidden bg-[#efe6d2] text-[#1e1915]'
      }
    >
      {/* 顶部单行高清状态栏：禁止折行，移动端隐藏重复城池胶囊以节约纵向视口高度 */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-[#3a4254] bg-[#171d29] text-[#f8f4ec] shadow-md safe-top">
        <div className="mx-auto flex h-12 max-w-4xl flex-nowrap items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
            <button
              type="button"
              onClick={handleHeroNameTap}
              title="连点 5 次可开启 GM 测试面板"
              className="font-title truncate text-left text-sm text-[#fdf6e3] focus:outline-none sm:text-base"
            >
              {gameState.playerName}
            </button>
            <span className="shrink-0 rounded bg-[#b8332a] px-1.5 py-0.5 text-[11px] font-bold leading-none text-white tabular-nums">
              Lv.{hero?.level ?? 1}
            </span>
            <span className="hidden shrink-0 items-center gap-0.5 rounded bg-[#263147] px-2 py-0.5 text-xs font-semibold text-[#cbd5e1] sm:inline-flex">
              <MapPin className="h-3 w-3 text-[#f4d58d]" />
              {currentRegion.name}
            </span>
            {gameState.titles.length > 0 && (
              <span className="hidden truncate rounded bg-[#c68b2c]/25 px-2 py-0.5 text-xs font-semibold text-[#f4d58d] md:inline-block">
                【{gameState.titles[gameState.titles.length - 1]}】
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => {
                if ((hero?.level ?? 1) < GACHA_UNLOCK_LEVEL) {
                  notify(`主角升至 Lv.${GACHA_UNLOCK_LEVEL} 开启天命抽奖！元宝也可用于战败原地复活与重洗特性。`, 'info');
                  return;
                }
                openSubPage('gacha');
              }}
              title={
                (hero?.level ?? 1) >= GACHA_UNLOCK_LEVEL
                  ? '元宝（点击前往天命聚宝阁十连抽）'
                  : `元宝（主角 Lv.${GACHA_UNLOCK_LEVEL} 解锁天命抽奖）`
              }
              className="inline-flex items-center gap-0.5 rounded-lg border border-amber-400/65 bg-gradient-to-r from-[#3a2016] to-[#4f2c14] px-1.5 py-1 text-xs font-extrabold text-[#fef08a] active:scale-95 tabular-nums sm:px-2 sm:text-sm"
            >
              <YuanbaoIcon className="h-4 w-4 shrink-0" />
              {gameState.yuanbao ?? 0}
            </button>
            <div className="inline-flex items-center gap-0.5 rounded-lg border border-[#c68b2c]/50 bg-[#232b3d] px-1.5 py-1 text-xs font-extrabold text-[#fde047] tabular-nums sm:px-2 sm:text-sm">
              <Coins className="h-3.5 w-3.5 text-[#f59e0b]" />
              {gameState.gold}
            </div>
            <button
              type="button"
              onClick={() => openSubPage('save')}
              title="存档与备份"
              aria-label="存档与备份"
              className={`relative inline-flex items-center gap-1 rounded-lg border p-1.5 text-xs font-bold active:scale-95 sm:px-2 ${
                saveStatus !== 'saved'
                  ? 'border-rose-400 bg-rose-900/80 px-2 text-rose-100'
                  : 'border-[#3a4254] bg-[#222a3a] text-[#e2e8f0]'
              }`}
            >
              <Save className="h-4 w-4 text-[#f4d58d]" />
              {saveStatus !== 'saved' ? (
                <span>未存</span>
              ) : (
                <span className="hidden sm:inline">存档</span>
              )}
              {saveStatus !== 'saved' && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-rose-500" />
              )}
            </button>
            <button
              type="button"
              onClick={toggleSoundMute}
              title={soundMuted ? '开启音效' : '关闭音效'}
              aria-label={soundMuted ? '开启音效' : '关闭音效'}
              className={`rounded-lg border border-[#3a4254] bg-[#222a3a] p-1.5 active:scale-95 ${
                soundMuted ? 'text-[#64748b]' : 'text-[#fde68a]'
              }`}
            >
              {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={returnToTitle}
              title="返回开屏"
              aria-label="返回开屏"
              className="rounded-lg border border-[#3a4254] bg-[#222a3a] p-1.5 text-[#cbd5e1] active:scale-95"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 常驻保活主城画卷 DOM 与纹理，切去各建筑或全屏子页返回时 0ms 瞬现无闪烁 */}
      <div className={isHome ? 'flex flex-1 min-h-0 flex-col' : 'hidden'}>
        <TownHomeScene />
      </div>

      {!isHome && (
        <>
          {/* 各建筑功能页内容区 */}
          <main className="mx-auto w-full min-w-0 max-w-4xl flex-1 px-3 py-3 pb-20 sm:px-5 sm:py-4">
            {townTab === 'stages' && <StageSelectPanel />}
            {townTab === 'tavern' && <TavernPanel />}
            {townTab === 'market' && <MarketPanel />}
            {townTab === 'mentor' && <MentorPanel />}
            {townTab === 'bag' && <InventorySavePanel />}
          </main>

          {/* 建筑子页统一底部单手返回栏（替代旧 5 键拥挤底栏，同时保留高频直达按钮） */}
          <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[#d8c8a8] bg-[#fcf8ee]/98 px-3 py-2 text-[#1e1915] shadow-lg backdrop-blur safe-bottom">
            <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setTownTab('home')}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] px-4 py-2 text-xs font-extrabold text-[#3d3227] active:scale-95 sm:text-sm"
              >
                <ArrowLeft className="h-4 w-4" />
                返回主城
              </button>

              <div className="flex items-center gap-1.5">
                {townTab !== 'tavern' && (
                  <button
                    type="button"
                    onClick={() => setTownTab('tavern')}
                    className="relative inline-flex items-center gap-1 rounded-xl border border-[#2a6f4e]/50 bg-[#edf7f1] px-3 py-2 text-xs font-extrabold text-[#2a6f4e] active:scale-95"
                  >
                    <Home className="h-3.5 w-3.5" />
                    驿馆
                    {partyInjured && (
                      <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-extrabold text-white">
                        !
                      </span>
                    )}
                  </button>
                )}
                {townTab !== 'stages' && (
                  <button
                    type="button"
                    onClick={() => setTownTab('stages')}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#b8332a] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm active:scale-95"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    点将出征
                  </button>
                )}
              </div>
            </div>
          </nav>
        </>
      )}

      {/* 重度子页面以 fixed 全屏覆盖呈现，不卸载底层主城画卷 */}
      {townSubPage === 'worldMap' && (
        <WorldMapPage
          onBack={closeSubPage}
          onOpenShopAfterTravel={() => {
            closeSubPage();
            setTownTab('stages');
            setStageSubTab('shop');
          }}
        />
      )}
      {townSubPage === 'tower' && <TowerPage onBack={closeSubPage} />}
      {townSubPage === 'train' && <CharacterTrainPage onBack={closeSubPage} backLabel={backLabel} />}
      {townSubPage === 'bonds' && <BondsCodexPage onBack={closeSubPage} backLabel={backLabel} />}
      {townSubPage === 'save' && <SavePage onBack={closeSubPage} />}
      {townSubPage === 'gm' && <GmPanel onBack={closeSubPage} />}
      {townSubPage === 'gacha' && <GachaPage onBack={closeSubPage} />}
    </div>
  );
}
