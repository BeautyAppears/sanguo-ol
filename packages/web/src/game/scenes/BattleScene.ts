import type { BattleEvent, BattleState } from '@sanguo/core';
import Phaser from 'phaser';
import { READY_CHIBI_KEYS } from '../chibiAssets.js';
import { applyRetinaCamera, getLogicalSize } from '../config.js';
import { battleBus, type PlayBatchPayload } from '../eventBus.js';
import { ChibiUnit } from '../sprites/ChibiUnit.js';
import { playInterruptBanner, playSkillVfx } from '../vfx/skillVfx.js';

/**
 * 核心回合制战场舞台场景（Phaser 3 WebGL 60 FPS）。
 * 负责绘制古风演武战场、管理我方与敌方 Q 版角色站位、按序演出战报事件与高分 DPR 飘字。
 */
export class BattleScene extends Phaser.Scene {
  private bgGraphics?: Phaser.GameObjects.Graphics;
  private unitMap = new Map<string, ChibiUnit>();
  private currentState: BattleState | null = null;
  private selectedTargetId: string | null = null;
  private unsubs: Array<() => void> = [];
  private isPlaying = false;
  private pendingQueue: PlayBatchPayload[] = [];

  constructor() {
    super({ key: 'BattleScene' });
  }

  public create(): void {
    const { width, height } = applyRetinaCamera(this);
    this.bgGraphics = this.add.graphics();
    this.drawBackdrop(width, height);

    // 战场飘散的柔和古风火星微尘
    this.add.particles(0, 0, 'fx_glow', {
      x: { min: 0, max: Math.max(400, width) },
      y: { min: 0, max: Math.max(300, height) },
      speedY: { min: -14, max: -4 },
      speedX: { min: -8, max: 8 },
      scale: { start: 0.25, end: 0 },
      alpha: { start: 0.35, end: 0 },
      tint: [0xfde68a, 0xfb923c, 0x93c5fd],
      lifespan: 3600,
      frequency: 260,
    });

    this.scale.on('resize', this.handleResize, this);

    this.unsubs.push(
      battleBus.on('battle:sync', (state) => {
        this.currentState = state;
        this.ensureTexturesThenRebuild(state);
      }),
      battleBus.on('battle:selectTarget', (targetId) => {
        this.selectedTargetId = targetId;
        if (this.currentState) {
          this.syncUnitVisuals(this.currentState);
        }
      }),
      battleBus.on('battle:playBatch', (payload) => {
        this.pendingQueue.push(payload);
        if (!this.isPlaying) {
          void this.drainQueue();
        }
      }),
    );

    const cleanup = () => {
      this.scale.off('resize', this.handleResize, this);
      this.unsubs.forEach((fn) => fn());
      this.unsubs = [];
      this.unitMap.clear();
      this.pendingQueue = [];
      this.isPlaying = false;
    };

    // 同时绑定 SHUTDOWN 与 DESTROY，确保 game.destroy(true) 时 100% 释放监听
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);

    battleBus.emit('phaser:ready', undefined);
  }

  public override update(_time: number, delta: number): void {
    for (const unit of this.unitMap.values()) {
      unit.updateVisual(delta);
    }
  }

  private handleResize(): void {
    const { width, height } = applyRetinaCamera(this);
    this.drawBackdrop(width, height);
    if (this.currentState) {
      this.layoutUnits(this.currentState);
    }
  }

  /** 绘制古风墨青苍山与演武台透视地面（纯 WebGL 矢量，零贴图加载耗时） */
  private drawBackdrop(w: number, h: number): void {
    if (!this.bgGraphics) return;
    const g = this.bgGraphics;
    g.clear();

    // 夜空渐变分层
    g.fillGradientStyle(0x131b2b, 0x131b2b, 0x242c3e, 0x292524, 1);
    g.fillRect(0, 0, w, h);

    // 远山剪影（地平线略微上移，给前后两排 Q 版武将留足演武地面空间）
    g.fillStyle(0x1c2536, 0.9);
    g.beginPath();
    g.moveTo(0, h * 0.35);
    g.lineTo(w * 0.18, h * 0.19);
    g.lineTo(w * 0.36, h * 0.3);
    g.lineTo(w * 0.58, h * 0.15);
    g.lineTo(w * 0.82, h * 0.28);
    g.lineTo(w, h * 0.18);
    g.lineTo(w, h * 0.4);
    g.lineTo(0, h * 0.4);
    g.closePath();
    g.fillPath();

    // 一轮清冷古月（暗合终章“九天玄女”意境）
    g.fillStyle(0xfef3c7, 0.15);
    g.fillCircle(w * 0.5, h * 0.17, Math.min(w, h) * 0.12);
    g.fillStyle(0xfef3c7, 0.85);
    g.fillCircle(w * 0.5, h * 0.17, Math.min(w, h) * 0.065);

    // 战场演武土地面
    g.fillGradientStyle(0x302923, 0x302923, 0x1b1714, 0x1b1714, 1);
    g.fillRect(0, h * 0.35, w, h * 0.65);

    // 地面中线与阵营圆纹
    g.lineStyle(2, 0xc68b2c, 0.22);
    g.strokeEllipse(w * 0.5, h * 0.66, w * 0.8, h * 0.46);
    g.lineStyle(1.5, 0xfef3c7, 0.12);
    g.lineBetween(w * 0.5, h * 0.39, w * 0.5, h * 0.94);
  }

  /** 根据桌面/手机画布比例拉开前后排错落站位，避免 4v4 满阵时角色与血条重叠 */
  private computeSlotPositions(state: BattleState): Map<string, { x: number; y: number }> {
    const { width: w, height: h } = getLogicalSize(this);
    const result = new Map<string, { x: number; y: number }>();

    const allies = state.units.filter((u) => u.side === 'ally');
    const enemies = state.units.filter((u) => u.side === 'enemy');

    const isCompact = w < 520;
    const allyXBase = isCompact ? w * 0.22 : w * 0.24;
    const enemyXBase = isCompact ? w * 0.78 : w * 0.76;
    const staggerX = isCompact ? w * 0.115 : w * 0.088;

    const placeSide = (list: typeof allies, baseX: number, dir: number) => {
      const count = list.length;
      const topY = count >= 4 ? h * 0.27 : h * 0.33;
      const bottomY = h * 0.79;
      list.forEach((u, idx) => {
        const t = count === 1 ? 0.5 : idx / (count - 1);
        const y = topY + (bottomY - topY) * t;
        // 经典前后两列大幅错开，既增强回合制阵型纵深感又杜绝上下重叠
        const xOffset = count === 1 ? 0 : (idx % 2 === 0 ? 1 : -1) * staggerX * dir;
        result.set(u.uid, { x: baseX + xOffset, y });
      });
    };

    placeSide(allies, allyXBase, 1);
    placeSide(enemies, enemyXBase, -1);
    return result;
  }

  private getResponsiveUnitScale(state: BattleState): number {
    const { width, height } = getLogicalSize(this);
    const minDim = Math.min(width, height);
    const allyCount = state.units.filter((u) => u.side === 'ally').length;
    const enemyCount = state.units.filter((u) => u.side === 'enemy').length;
    const maxPerSide = Math.max(allyCount, enemyCount);
    const crowdFactor = maxPerSide >= 4 ? 0.9 : maxPerSide === 3 ? 0.96 : 1.0;
    return Phaser.Math.Clamp((minDim / 430) * crowdFactor, 0.64, 0.98);
  }

  /**
   * 检查本场状态中是否出现尚未加载的高清 Q 版纹理（例如奇遇刚获赠的双盗贼、爬塔直攀下一层的新 BOSS）：
   * 若存在则当场动态热加载完成后再构建单位，彻底杜绝回退到简陋占位图。
   */
  private ensureTexturesThenRebuild(state: BattleState): void {
    const missingKeys = Array.from(
      new Set(
        state.units
          .map((u) => u.appearance.textureKey)
          .filter((key) => READY_CHIBI_KEYS.has(key) && !this.textures.exists(key)),
      ),
    );

    if (missingKeys.length === 0) {
      this.rebuildOrSyncUnits(state);
      battleBus.emit('phaser:battleSynced', state.battleId);
      return;
    }

    for (const key of missingKeys) {
      this.load.image(key, `/assets/chibi/${key}.webp`);
    }
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      if (!this.scene || !this.scene.isActive()) return;
      const latest = this.currentState ?? state;
      for (const sprite of this.unitMap.values()) {
        sprite.destroy();
      }
      this.unitMap.clear();
      this.rebuildOrSyncUnits(latest);
      battleBus.emit('phaser:battleSynced', latest.battleId);
    });
    this.load.start();
  }

  private rebuildOrSyncUnits(state: BattleState): void {
    const existingIds = new Set(this.unitMap.keys());
    const incomingIds = new Set(state.units.map((u) => u.uid));
    const sameBattle =
      existingIds.size === incomingIds.size &&
      [...incomingIds].every((id) => existingIds.has(id));

    if (!sameBattle) {
      for (const sprite of this.unitMap.values()) {
        sprite.destroy();
      }
      this.unitMap.clear();

      const positions = this.computeSlotPositions(state);
      const scale = this.getResponsiveUnitScale(state);
      for (const unit of state.units) {
        const { width, height } = getLogicalSize(this);
        const pos = positions.get(unit.uid) ?? { x: width / 2, y: height / 2 };
        const chibi = new ChibiUnit(this, unit, pos.x, pos.y, scale, (uid) => {
          battleBus.emit('phaser:unitClicked', uid);
        });
        chibi.setDepth(Math.round(pos.y));
        this.unitMap.set(unit.uid, chibi);
      }
    }

    this.syncUnitVisuals(state);
  }

  private layoutUnits(state: BattleState): void {
    const positions = this.computeSlotPositions(state);
    for (const unit of state.units) {
      const chibi = this.unitMap.get(unit.uid);
      const pos = positions.get(unit.uid);
      if (chibi && pos) {
        chibi.setHomePosition(pos.x, pos.y);
        chibi.setDepth(Math.round(pos.y));
      }
    }
  }

  private syncUnitVisuals(state: BattleState): void {
    for (const unit of state.units) {
      const chibi = this.unitMap.get(unit.uid);
      if (!chibi) continue;
      chibi.syncUnit(unit, state.activeUnitId === unit.uid, this.selectedTargetId === unit.uid);
    }
  }

  /** 高分 DPR 飘字（伤害 / 治疗 / 百分比重创 / 眩晕提示） */
  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    speedMultiplier: number,
    fontSize = 17,
  ): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const label = this.add.text(x + (Math.random() - 0.5) * 18, y - 24, text, {
      fontFamily: '"PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color,
      stroke: '#0f131a',
      strokeThickness: 5,
      resolution: dpr,
    });
    label.setOrigin(0.5);
    label.setDepth(2000);

    const dur = Math.max(360, Math.round(780 / speedMultiplier));
    this.tweens.add({
      targets: label,
      y: y - 76,
      alpha: 0,
      duration: dur,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  private async drainQueue(): Promise<void> {
    this.isPlaying = true;
    while (this.pendingQueue.length > 0) {
      const batch = this.pendingQueue.shift()!;
      try {
        await this.playEvents(batch.events, batch.speedMultiplier);
        if (this.scene && this.scene.isActive()) {
          this.currentState = batch.nextState;
          this.rebuildOrSyncUnits(batch.nextState);
        }
      } catch (err) {
        console.warn('[BattleScene] 演出播放异常，自动恢复状态:', err);
      } finally {
        batch.onComplete();
      }
    }
    this.isPlaying = false;
  }

  private async playEvents(events: BattleEvent[], speedMultiplier: number): Promise<void> {
    const pause = (ms: number) =>
      new Promise<void>((resolve) => {
        this.time.delayedCall(Math.max(40, Math.round(ms / speedMultiplier)), () => resolve());
      });

    for (const ev of events) {
      if (!this.scene.isActive()) return;

      switch (ev.type) {
        case 'skill_cast': {
          const caster = this.unitMap.get(ev.actorId);
          const targetUnits = ev.targetIds
            .map((id) => this.unitMap.get(id))
            .filter((u): u is ChibiUnit => Boolean(u));
          if (caster && targetUnits.length > 0) {
            this.spawnFloatingText(caster.homeX, caster.homeY - 34, ev.skillName, '#fde68a', speedMultiplier, 14);
            const firstTarget = targetUnits[0];
            if (ev.vfx === 'slash' || ev.vfx === 'twin_strike' || ev.vfx === 'blood_sacrifice') {
              await caster.playLunge(firstTarget.homeX, firstTarget.homeY, speedMultiplier);
            }
            await playSkillVfx(
              this,
              ev.vfx,
              { x: caster.homeX, y: caster.homeY },
              targetUnits.map((t) => ({ x: t.homeX, y: t.homeY })),
              speedMultiplier,
            );
          }
          break;
        }
        case 'self_damage': {
          const actor = this.unitMap.get(ev.actorId);
          if (actor) {
            this.spawnFloatingText(actor.homeX, actor.homeY, `自损 -${ev.amount}`, '#fca5a5', speedMultiplier, 15);
            await actor.playHit(speedMultiplier);
          }
          break;
        }
        case 'damage': {
          const target = this.unitMap.get(ev.targetId);
          if (target) {
            const prefix = ev.isPercent ? '舍命 ' : ev.isCrit ? '暴击 ' : '';
            const color = ev.isPercent ? '#fda4af' : ev.isCrit ? '#fde047' : '#ffffff';
            this.spawnFloatingText(
              target.homeX,
              target.homeY,
              `${prefix}-${ev.amount}`,
              color,
              speedMultiplier,
              ev.isPercent || ev.isCrit ? 21 : 17,
            );
            await target.playHit(speedMultiplier);
          }
          break;
        }
        case 'heal': {
          const target = this.unitMap.get(ev.targetId);
          if (target) {
            this.spawnFloatingText(target.homeX, target.homeY, `+${ev.amount}`, '#4ade80', speedMultiplier, 18);
            await pause(120);
          }
          break;
        }
        case 'status_tick': {
          const target = this.unitMap.get(ev.targetId);
          if (target) {
            this.spawnFloatingText(target.homeX, target.homeY, `灼烧 -${ev.amount}`, '#fb923c', speedMultiplier, 16);
            await target.playHit(speedMultiplier);
          }
          break;
        }
        case 'turn_skipped': {
          const actor = this.unitMap.get(ev.actorId);
          if (actor) {
            const tag = ev.reason === 'imprison' ? '画地成牢!' : '眩晕跳过!';
            this.spawnFloatingText(actor.homeX, actor.homeY - 12, tag, '#e879f9', speedMultiplier, 16);
            await pause(220);
          }
          break;
        }
        case 'boss_charge_start': {
          const boss = this.unitMap.get(ev.actorId);
          if (boss) {
            this.spawnFloatingText(boss.homeX, boss.homeY - 30, `⚠ 蓄力 ${ev.skillName}!`, '#f87171', speedMultiplier, 18);
            this.cameras.main.shake(Math.round(220 / speedMultiplier), 0.007);
            await pause(340);
          }
          break;
        }
        case 'boss_interrupted': {
          const boss = this.unitMap.get(ev.actorId);
          if (boss) {
            await playInterruptBanner(this, boss.homeX, boss.homeY, speedMultiplier);
          }
          break;
        }
        case 'item_used': {
          const target = this.unitMap.get(ev.targetId);
          if (target) {
            const txt = ev.revived ? `复活 +${ev.healHp ?? 100}` : `+${ev.healHp ?? 0} 生命`;
            this.spawnFloatingText(target.homeX, target.homeY, txt, '#4ade80', speedMultiplier, 17);
            await pause(220);
          }
          break;
        }
        case 'capture_attempt': {
          const target = this.unitMap.get(ev.targetId);
          if (target) {
            if (ev.success) {
              const { width, height } = getLogicalSize(this);
              this.spawnFloatingText(target.homeX, target.homeY - 16, '★ 招降成功!', '#fde047', speedMultiplier, 19);
              await target.playCaptured(width * 0.22, height * 0.62, speedMultiplier);
            } else {
              this.spawnFloatingText(target.homeX, target.homeY - 16, '招降挣脱!', '#cbd5e1', speedMultiplier, 16);
              await pause(220);
            }
          }
          break;
        }
        case 'defend': {
          const actor = this.unitMap.get(ev.actorId);
          if (actor) {
            this.spawnFloatingText(actor.homeX, actor.homeY, '防御护盾', '#38bdf8', speedMultiplier, 15);
            await pause(150);
          }
          break;
        }
        default:
          break;
      }
    }
  }
}
