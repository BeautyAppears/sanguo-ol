import type { GameState, MarketListing, MentorLetter } from '../types/index.js';

export interface SaveSlotSummary {
  slotId: string;
  playerName: string;
  heroLevel: number;
  gold: number;
  clearedCount: number;
  updatedAt: number;
}

/** 存档端口：单机用 LocalStorage 实现，联机时可无缝替换为服务端持久化适配器 */
export interface StoragePort {
  listSlots(): Promise<SaveSlotSummary[]>;
  load(slotId: string): Promise<GameState | null>;
  save(slotId: string, state: GameState): Promise<void>;
  remove(slotId: string): Promise<void>;
}

/** 集市端口：单机用 NPC 模拟生态实现，联机时可无缝替换为真实玩家拍卖行/摆摊接口 */
export interface MarketPort {
  getListings(state: GameState): Promise<MarketListing[]>;
  refreshListings(state: GameState): Promise<MarketListing[]>;
}

/** 师徒端口：单机用游侠师父 NPC 书信驱动，联机时可替换为真实师徒交互系统 */
export interface MentorPort {
  getAvailableLetters(state: GameState): Promise<MentorLetter[]>;
}
