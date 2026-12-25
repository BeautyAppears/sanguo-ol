import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  Download,
  FolderUp,
  RefreshCw,
  Save,
  Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { MANUAL_SLOTS } from '../adapters/localAdapters.js';
import { useGameStore } from '../stores/useGameStore.js';

interface SavePageProps {
  onBack: () => void;
}

/** 全屏独立子页面版存档与备份管理（底部大号【← 返回】，单手零死角） */
export function SavePage({ onBack }: SavePageProps) {
  const {
    gameState,
    saveSlots,
    saveStatus,
    saveError,
    refreshSlots,
    saveToSlot,
    loadFromSlot,
    retryAutoSave,
    reloadLatestAutoSave,
    exportCurrentSave,
    importSaveFromText,
    openSubPage,
    notify,
  } = useGameStore();

  const [importJson, setImportJson] = useState('');
  const showExplicitGm =
    import.meta.env.DEV ||
    (typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('gm') === '1');

  useEffect(() => {
    void refreshSlots();
  }, [refreshSlots]);

  if (!gameState) return null;

  const handleCopyJson = async () => {
    const json = exportCurrentSave();
    try {
      await navigator.clipboard.writeText(json);
      notify('存档 JSON 已复制到剪贴板！', 'success');
    } catch {
      notify('复制受限，已改用下载备份文件。', 'info');
      handleDownloadJson();
    }
  };

  const handleDownloadJson = () => {
    const json = exportCurrentSave();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sanguo_ol_${gameState.playerName}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('已导出 JSON 存档文件！', 'success');
  };

  return (
    <div className="app-full-h fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#efe6d2] text-[#1e1915] safe-top safe-bottom">
      <header className="shrink-0 border-b border-[#3a4254] bg-[#171d29] px-4 py-3 text-[#fdf6e3] shadow">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center gap-2">
            <Save className="h-5 w-5 text-[#f4d58d]" />
            <h2 className="font-title text-lg text-white">存档与备份管理</h2>
          </div>
          <p className="mt-0.5 text-xs text-[#cbd5e1]">
            {saveStatus === 'saved'
              ? '自动存档状态正常；此处可手动多档位备份或导出 JSON。'
              : '⚠ 自动存档当前未同步至本地，请及时重试或导出 JSON 备份！'}
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 overflow-y-auto px-3.5 py-4">
        {saveStatus !== 'saved' && (
          <div className="rounded-xl border-2 border-rose-500 bg-rose-50 p-3.5 text-xs text-rose-950">
            <div className="flex items-start gap-2 font-bold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <span>{saveError ?? '自动保存失败，当前进度仅保存在内存中。'}</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {saveStatus === 'conflict' ? (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      await reloadLatestAutoSave();
                      onBack();
                    }}
                    className="rounded-lg bg-[#2a6f4e] px-3 py-1.5 font-bold text-white active:scale-95"
                  >
                    加载最新自动档
                  </button>
                  <button
                    type="button"
                    onClick={() => retryAutoSave(true)}
                    className="rounded-lg border border-rose-400 bg-white px-3 py-1.5 font-bold text-rose-800 active:scale-95"
                  >
                    以本页进度覆盖保存
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => retryAutoSave(false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#b8332a] px-3 py-1.5 font-bold text-white active:scale-95"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  重试自动保存
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadJson}
                className="rounded-lg border border-[#c2ae89] bg-white px-3 py-1.5 font-bold text-[#3d3227] active:scale-95"
              >
                导出当前进度备份
              </button>
            </div>
          </div>
        )}

        <section className="space-y-2 rounded-2xl border border-[#d8c8a8] bg-[#fcf8ee] p-3.5 shadow-sm">
          <h3 className="text-xs font-bold text-[#5c4f41]">本地手动存档槽位</h3>
          {MANUAL_SLOTS.map((slotId, index) => {
            const existing = saveSlots.find((s) => s.slotId === slotId);
            return (
              <div
                key={slotId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e0d2b6] bg-white px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#1e1915]">
                    手动档位 {index + 1}
                    {existing ? ` · ${existing.playerName} (Lv.${existing.heroLevel})` : ' · 空档'}
                  </div>
                  {existing && (
                    <div className="text-xs text-[#6e5c4a] tabular-nums">
                      {existing.gold} 铜钱 · 已破 {existing.clearedCount} 关 ·{' '}
                      {new Date(existing.updatedAt).toLocaleString()}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => void saveToSlot(slotId)}
                    className="rounded-lg bg-[#2a6f4e] px-3 py-1.5 text-xs font-bold text-white active:scale-95"
                  >
                    存入
                  </button>
                  {existing && (
                    <button
                      type="button"
                      onClick={() => {
                        void loadFromSlot(slotId);
                        onBack();
                      }}
                      className="rounded-lg border border-[#c2ae89] bg-[#efe5cf] px-3 py-1.5 text-xs font-bold text-[#3d3227] active:scale-95"
                    >
                      读取
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        <section className="rounded-2xl border border-[#d8c8a8] bg-[#fcf8ee] p-3.5 shadow-sm">
          <div className="mb-2 text-xs font-bold text-[#5c4f41]">跨设备 JSON 导入 / 导出</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleCopyJson()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#c2ae89] bg-white px-3.5 py-2 text-xs font-bold text-[#1e1915] active:scale-95"
            >
              <Copy className="h-3.5 w-3.5" />
              复制 JSON
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#c2ae89] bg-white px-3.5 py-2 text-xs font-bold text-[#1e1915] active:scale-95"
            >
              <Download className="h-3.5 w-3.5" />
              下载备份文件
            </button>
          </div>

          <textarea
            rows={4}
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            placeholder="粘贴 JSON 存档文本以恢复进度……"
            className="mt-2.5 w-full rounded-xl border border-[#d8c8a8] bg-white p-2.5 text-xs text-[#1e1915] focus:border-[#b8332a] focus:outline-none"
          />
          <button
            type="button"
            disabled={!importJson.trim()}
            onClick={async () => {
              await importSaveFromText(importJson);
              setImportJson('');
              onBack();
            }}
            className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#b8332a] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
          >
            <FolderUp className="h-3.5 w-3.5" />
            导入并覆盖当前会话
          </button>
        </section>

        {/* GM 开发者测试控制台入口：生产环境默认隐身，本地开发或带 ?gm=1 时展示（线上仍可连点顶栏侠名 5 次直开） */}
        {showExplicitGm && (
          <section className="flex items-center justify-between gap-2 rounded-2xl border border-amber-400/70 bg-amber-50/75 px-3.5 py-3 shadow-sm">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
                <Wrench className="h-3.5 w-3.5 shrink-0 text-[#b8332a]" />
                GM 测试控制台（也可连点主城顶部侠名 5 次直开）
              </div>
              <p className="mt-0.5 text-[11px] text-[#6e5c4a]">
                一键发放资源/神装/天命名将、跳九章终章、跳爬塔、测重伤与奇遇
              </p>
            </div>
            <button
              type="button"
              onClick={() => openSubPage('gm')}
              className="shrink-0 rounded-xl bg-[#1b1f2c] px-3 py-2 text-xs font-extrabold text-[#fde047] shadow active:scale-95"
            >
              打开 GM
            </button>
          </section>
        )}
      </main>

      <footer className="shrink-0 border-t border-[#d8c8a8] bg-[#fcf8ee] px-3.5 py-3 shadow-lg">
        <div className="mx-auto max-w-4xl">
          <button
            type="button"
            onClick={onBack}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] py-2.5 text-sm font-bold text-[#3d3227] active:scale-[0.98]"
          >
            <ArrowLeft className="h-4 w-4" />
            返回主城
          </button>
        </div>
      </footer>
    </div>
  );
}
