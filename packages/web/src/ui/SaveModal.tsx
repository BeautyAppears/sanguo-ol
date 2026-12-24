import { AlertTriangle, Copy, Download, FolderUp, RefreshCw, Save, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MANUAL_SLOTS } from '../adapters/localAdapters.js';
import { useGameStore } from '../stores/useGameStore.js';

interface SaveModalProps {
  open: boolean;
  onClose: () => void;
}

/** 独立存档与备份浮窗：如实反映本地自动保存状态，提供重试、加载最新档与 JSON 备份 */
export function SaveModal({ open, onClose }: SaveModalProps) {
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
    notify,
  } = useGameStore();

  const [importJson, setImportJson] = useState('');

  useEffect(() => {
    if (open) {
      void refreshSlots();
    }
  }, [open, refreshSlots]);

  if (!open || !gameState) return null;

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
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border-2 border-[#c68b2c] bg-[#f6f0e2] text-[#1e1915] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶栏（右上角独立绝对定位 X） */}
        <div className="relative shrink-0 border-b border-[#d8c8a8] bg-[#221c18] px-4 py-3 text-[#fdf6e3]">
          <button
            type="button"
            aria-label="关闭存档窗口"
            onClick={onClose}
            className="absolute right-2.5 top-2.5 rounded-lg border border-white/25 bg-white/10 p-1.5 text-white hover:bg-white/20 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2 pr-10">
            <Save className="h-4 w-4 text-[#f4d58d]" />
            <h2 className="font-title text-base text-white">存档与备份管理</h2>
          </div>
          <p className="mt-0.5 pr-10 text-xs text-[#cbd5e1]">
            {saveStatus === 'saved'
              ? '自动存档状态正常；此处可手动多档位备份或导出 JSON。'
              : '⚠ 自动存档当前未同步至本地，请及时重试或导出 JSON 备份！'}
          </p>
        </div>

        {/* 主体可滚动区 */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* 修复 #3 & #4：自动保存失败或跨标签冲突时清晰报警并给恢复手段 */}
          {saveStatus !== 'saved' && (
            <div className="rounded-xl border-2 border-rose-500 bg-rose-50 p-3 text-xs text-rose-950">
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
                        onClose();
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

          <div className="space-y-2">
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
                          onClose();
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
          </div>

          <div className="border-t border-[#e0d2b6] pt-3">
            <div className="mb-2 text-xs font-bold text-[#5c4f41]">跨设备 JSON 导入 / 导出</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopyJson()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#c2ae89] bg-white px-3 py-2 text-xs font-bold text-[#1e1915] active:scale-95"
              >
                <Copy className="h-3.5 w-3.5" />
                复制 JSON
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#c2ae89] bg-white px-3 py-2 text-xs font-bold text-[#1e1915] active:scale-95"
              >
                <Download className="h-3.5 w-3.5" />
                下载备份文件
              </button>
            </div>

            <textarea
              rows={3}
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
                onClose();
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#b8332a] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              <FolderUp className="h-3.5 w-3.5" />
              导入并覆盖当前会话
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
