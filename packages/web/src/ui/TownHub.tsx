import {
  getQuestProgress,
  getRegionDef,
  getUnlockedMentorLetters,
  isRegionUnlocked,
  SIDE_QUESTS,
} from '@sanguo/core';
import {
  Backpack,
  Coins,
  Home,
  LogOut,
  Mail,
  MapPin,
  Save,
  Store,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useSoundMuted } from '../game/soundEngine.js';
import { useGameStore, type TownTab } from '../stores/useGameStore.js';
import { CharacterTrainPage } from './CharacterTrainPage.js';
import { InventorySavePanel } from './InventorySavePanel.js';
import { MarketPanel } from './MarketPanel.js';
import { MentorPanel } from './MentorPanel.js';
import { SavePage } from './SaveModal.js';
import { StageSelectPanel } from './StageSelectPanel.js';
import { TavernPanel } from './TavernPanel.js';
import { TowerPage } from './TowerModal.js';
import { WorldMapPage } from './WorldMapModal.js';

export function TownHub() {
  const {
    gameState,
    saveStatus,
    townTab,
    townSubPage,
    setTownTab,
    openSubPage,
    closeSubPage,
    returnToTitle,
  } = useGameStore();
  const [soundMuted, toggleSoundMute] = useSoundMuted();

  if (!gameState) return null;

  // 重度子页面全屏呈现（世界大地图 / 过关斩将爬塔 / 角色培养左槽右背包 / 存档管理）
  if (townSubPage === 'worldMap') {
    return (
      <WorldMapPage
        onBack={closeSubPage}
        onOpenShopAfterTravel={() => {
          closeSubPage();
          setTownTab('stages');
        }}
      />
    );
  }
  if (townSubPage === 'tower') {
    return <TowerPage onBack={closeSubPage} />;
  }
  if (townSubPage === 'train') {
    return <CharacterTrainPage onBack={closeSubPage} />;
  }
  if (townSubPage === 'save') {
    return <SavePage onBack={closeSubPage} />;
  }

  const hero = gameState.roster.find((u) => u.isHero) ?? gameState.roster[0];
  const currentRegion = getRegionDef(gameState.currentRegionId ?? 'heifeng');
  const readyQuestCount = SIDE_QUESTS.filter(
    (q) => isRegionUnlocked(gameState, q.regionId) && getQuestProgress(gameState, q).ready,
  ).length;
  const unclaimedLetters = getUnlockedMentorLetters(gameState).filter(
    (l) => !gameState.claimedLetterIds.includes(l.id),
  ).length;
  const hasScamAlert =
    !gameState.flags.scamMerchantExposed &&
    gameState.marketListings.some((l) => l.isScamEasterEgg && !l.exposed && !l.sold);

  const navItems: Array<{
    id: TownTab;
    label: string;
    icon: typeof Swords;
    badge?: number | string;
  }> = [
    {
      id: 'stages',
      label: '出征',
      icon: Swords,
      badge: readyQuestCount > 0 ? readyQuestCount : undefined,
    },
    { id: 'tavern', label: '驿馆', icon: Home },
    { id: 'market', label: '集市', icon: Store, badge: hasScamAlert ? '!' : undefined },
    {
      id: 'mentor',
      label: '江湖',
      icon: Mail,
      badge: unclaimedLetters > 0 ? unclaimedLetters : undefined,
    },
    { id: 'bag', label: '行囊', icon: Backpack },
  ];

  return (
    <div className="app-min-h flex w-full flex-col overflow-x-hidden bg-[#efe6d2] text-[#1e1915]">
      {/* 顶部高清状态栏 */}
      <header className="sticky top-0 z-30 border-b border-[#3a4254] bg-[#171d29] text-[#f8f4ec] shadow-md safe-top">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-title truncate text-base text-[#fdf6e3] sm:text-lg">
                {gameState.playerName}
              </span>
              <span className="rounded bg-[#b8332a] px-1.5 py-0.5 text-xs font-bold text-white tabular-nums">
                Lv.{hero?.level ?? 1}
              </span>
              <span className="inline-flex items-center gap-0.5 rounded bg-[#263147] px-2 py-0.5 text-xs font-semibold text-[#cbd5e1]">
                <MapPin className="h-3 w-3 text-[#f4d58d]" />
                {currentRegion.name}
              </span>
              {gameState.titles.length > 0 && (
                <span className="hidden rounded bg-[#c68b2c]/25 px-2 py-0.5 text-xs font-semibold text-[#f4d58d] sm:inline-block">
                  【{gameState.titles[gameState.titles.length - 1]}】
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg border border-[#c68b2c]/50 bg-[#232b3d] px-2.5 py-1 text-sm font-extrabold text-[#fde047] tabular-nums">
              <Coins className="h-4 w-4 text-[#f59e0b]" />
              {gameState.gold}
            </div>
            <button
              type="button"
              onClick={() => openSubPage('save')}
              title="存档与备份"
              className={`relative inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-bold active:scale-95 ${
                saveStatus !== 'saved'
                  ? 'border-rose-400 bg-rose-900/80 text-rose-100'
                  : 'border-[#3a4254] bg-[#222a3a] text-[#e2e8f0]'
              }`}
            >
              <Save className="h-4 w-4 text-[#f4d58d]" />
              <span>{saveStatus !== 'saved' ? '未保存' : '存档'}</span>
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
              className="rounded-lg border border-[#3a4254] bg-[#222a3a] p-1.5 text-[#cbd5e1] active:scale-95"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 主内容滚动区 */}
      <main className="mx-auto w-full min-w-0 max-w-4xl flex-1 px-3 py-3 pb-20 sm:px-5 sm:py-4">
        {townTab === 'stages' && <StageSelectPanel />}
        {townTab === 'tavern' && <TavernPanel />}
        {townTab === 'market' && <MarketPanel />}
        {townTab === 'mentor' && <MentorPanel />}
        {townTab === 'bag' && <InventorySavePanel />}
      </main>

      {/* 移动端高清常驻底部五键导航栏 */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[#3a4254] bg-[#171d29]/98 text-[#e2e8f0] backdrop-blur safe-bottom">
        <div className="mx-auto grid max-w-4xl grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = townTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTownTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2.5 text-xs font-bold transition ${
                  active ? 'text-[#f4d58d]' : 'text-[#9aa5b8]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-10 rounded-full bg-[#f4d58d]" />
                )}
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {item.badge !== undefined && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
