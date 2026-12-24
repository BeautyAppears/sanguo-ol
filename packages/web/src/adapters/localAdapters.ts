import {
  getUnlockedMentorLetters,
  importSaveJson,
  refreshMarket,
  type GameState,
  type MarketListing,
  type MarketPort,
  type MentorLetter,
  type MentorPort,
  type SaveSlotSummary,
  type StoragePort,
} from '@sanguo/core';

const STORAGE_PREFIX = 'sanguo_ol_save_v1_';
const AUTO_REV_KEY = 'sanguo_ol_auto_rev_v1';
export const AUTO_SAVE_SLOT = 'auto';
export const MANUAL_SLOTS = ['slot_1', 'slot_2', 'slot_3'] as const;

export type AutoSaveOutcome =
  | { ok: true; revision: number }
  | { ok: false; reason: 'conflict'; diskRevision: number; errorMessage: string }
  | { ok: false; reason: 'storage_error'; errorMessage: string };

function formatStorageError(err: unknown): string {
  if (err instanceof DOMException && err.name === 'QuotaExceededError') {
    return '浏览器本地存储空间已满，请导出 JSON 备份或清理旧档。';
  }
  if (err instanceof Error && err.message) {
    return `本地存储写入失败：${err.message}`;
  }
  return '浏览器禁用了本地存储或写入受阻，当前进度仅保存在内存中。';
}

/** 本地单机存档适配器（含写入异常上报与单标签修订号防静默覆盖保护） */
export class LocalStorageAdapter implements StoragePort {
  private keyFor(slotId: string): string {
    return `${STORAGE_PREFIX}${slotId}`;
  }

  public readAutoRevision(): number {
    try {
      const raw = window.localStorage.getItem(AUTO_REV_KEY);
      const parsed = raw ? Number.parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  /** 带并发修订校验的自动档写入：检测另一标签页已写新档时拒绝静默覆盖，写入异常时明确返回错误 */
  public saveAutoWithGuard(
    state: GameState,
    expectedRevision: number,
    force = false,
  ): AutoSaveOutcome {
    try {
      const diskRevision = this.readAutoRevision();
      if (!force && diskRevision > expectedRevision) {
        return {
          ok: false,
          reason: 'conflict',
          diskRevision,
          errorMessage:
            '检测到另一个标签页已更新进度，为防止旧页面覆盖已暂停自动保存（请保持单标签运行，或点击【存档】加载最新进度）。',
        };
      }
      const nextRevision = Math.max(diskRevision, expectedRevision) + 1;
      window.localStorage.setItem(this.keyFor(AUTO_SAVE_SLOT), JSON.stringify(state));
      window.localStorage.setItem(AUTO_REV_KEY, String(nextRevision));
      return { ok: true, revision: nextRevision };
    } catch (err) {
      return {
        ok: false,
        reason: 'storage_error',
        errorMessage: formatStorageError(err),
      };
    }
  }

  async listSlots(): Promise<SaveSlotSummary[]> {
    const slotIds = [AUTO_SAVE_SLOT, ...MANUAL_SLOTS];
    const summaries: SaveSlotSummary[] = [];
    for (const slotId of slotIds) {
      const state = await this.load(slotId);
      if (!state) continue;
      const hero = state.roster.find((u) => u.isHero) ?? state.roster[0];
      summaries.push({
        slotId,
        playerName: state.playerName,
        heroLevel: hero?.level ?? 1,
        gold: state.gold,
        clearedCount: state.clearedStageIds.length,
        updatedAt: state.updatedAt,
      });
    }
    return summaries.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async load(slotId: string): Promise<GameState | null> {
    try {
      const raw = window.localStorage.getItem(this.keyFor(slotId));
      if (!raw) return null;
      return importSaveJson(raw);
    } catch {
      return null;
    }
  }

  async save(slotId: string, state: GameState): Promise<void> {
    try {
      window.localStorage.setItem(this.keyFor(slotId), JSON.stringify(state));
      if (slotId === AUTO_SAVE_SLOT) {
        const nextRev = this.readAutoRevision() + 1;
        window.localStorage.setItem(AUTO_REV_KEY, String(nextRev));
      }
    } catch (err) {
      throw new Error(formatStorageError(err));
    }
  }

  async remove(slotId: string): Promise<void> {
    try {
      window.localStorage.removeItem(this.keyFor(slotId));
    } catch (err) {
      throw new Error(formatStorageError(err));
    }
  }
}

export class LocalMarketAdapter implements MarketPort {
  async getListings(state: GameState): Promise<MarketListing[]> {
    return state.marketListings;
  }

  async refreshListings(state: GameState): Promise<MarketListing[]> {
    return refreshMarket(state).marketListings;
  }
}

export class LocalMentorAdapter implements MentorPort {
  async getAvailableLetters(state: GameState): Promise<MentorLetter[]> {
    return getUnlockedMentorLetters(state);
  }
}

export const storageAdapter = new LocalStorageAdapter();
export const marketAdapter = new LocalMarketAdapter();
export const mentorAdapter = new LocalMentorAdapter();
