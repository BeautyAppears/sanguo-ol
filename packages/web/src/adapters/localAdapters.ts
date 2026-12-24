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
export const AUTO_SAVE_SLOT = 'auto';
export const MANUAL_SLOTS = ['slot_1', 'slot_2', 'slot_3'] as const;

/** 本地单机存档适配器（实现 StoragePort，未来可无缝切换为远端联机存档） */
export class LocalStorageAdapter implements StoragePort {
  private keyFor(slotId: string): string {
    return `${STORAGE_PREFIX}${slotId}`;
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
    window.localStorage.setItem(this.keyFor(slotId), JSON.stringify(state));
  }

  async remove(slotId: string): Promise<void> {
    window.localStorage.removeItem(this.keyFor(slotId));
  }
}

/** 本地 NPC 模拟集市适配器（实现 MarketPort） */
export class LocalMarketAdapter implements MarketPort {
  async getListings(state: GameState): Promise<MarketListing[]> {
    return state.marketListings;
  }

  async refreshListings(state: GameState): Promise<MarketListing[]> {
    return refreshMarket(state).marketListings;
  }
}

/** 本地 NPC 师父适配器（实现 MentorPort） */
export class LocalMentorAdapter implements MentorPort {
  async getAvailableLetters(state: GameState): Promise<MentorLetter[]> {
    return getUnlockedMentorLetters(state);
  }
}

export const storageAdapter = new LocalStorageAdapter();
export const marketAdapter = new LocalMarketAdapter();
export const mentorAdapter = new LocalMentorAdapter();
