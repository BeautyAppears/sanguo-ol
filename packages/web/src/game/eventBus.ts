import type { BattleEvent, BattleState } from '@sanguo/core';

export interface PlayBatchPayload {
  events: BattleEvent[];
  nextState: BattleState;
  speedMultiplier: number;
  onComplete: () => void;
}

type EventMap = {
  'battle:sync': BattleState;
  'battle:playBatch': PlayBatchPayload;
  'battle:selectTarget': string | null;
  'phaser:unitClicked': string;
  'phaser:ready': void;
};

type Listener<T> = (payload: T) => void;

/**
 * React HUD 与 Phaser WebGL 舞台之间的轻量强类型通信桥：
 * 只传递离散状态与演出队列，绝不每帧驱动 React 重渲染。
 */
class TypedBattleBus {
  private listeners = new Map<keyof EventMap, Set<Listener<unknown>>>();

  on<K extends keyof EventMap>(event: K, fn: Listener<EventMap[K]>): () => void {
    const set = this.listeners.get(event) ?? new Set();
    set.add(fn as Listener<unknown>);
    this.listeners.set(event, set);
    return () => {
      set.delete(fn as Listener<unknown>);
    };
  }

  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      fn(payload);
    }
  }
}

export const battleBus = new TypedBattleBus();
