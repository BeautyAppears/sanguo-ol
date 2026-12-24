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
  /** 本场指定 battleId 的所有角色立绘与舞台单位已就绪，可安全接收指令与调度首回合 */
  'phaser:battleSynced': string;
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

  /** 发送事件并返回实际投递的监听器数量，供调用方做零接收者兜底 */
  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): number {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return 0;
    let delivered = 0;
    for (const fn of [...set]) {
      try {
        fn(payload);
        delivered += 1;
      } catch (err) {
        console.warn(`[battleBus] 事件 ${String(event)} 监听器异常:`, err);
      }
    }
    return delivered;
  }

  /** 在 Phaser 实例销毁时主动清空场景侧订阅，彻底消除僵尸监听 */
  clearSceneListeners(): void {
    this.listeners.delete('battle:sync');
    this.listeners.delete('battle:playBatch');
    this.listeners.delete('battle:selectTarget');
  }
}

export const battleBus = new TypedBattleBus();
