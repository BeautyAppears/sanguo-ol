import type { BattleUnit } from '@sanguo/core';
import Phaser from 'phaser';
import { shouldFlipChibiX } from '../chibiAssets.js';

const STATUS_SHORT_LABEL: Record<string, { label: string; color: string }> = {
  stun: { label: '晕', color: '#f59e0b' },
  silence: { label: '默', color: '#3b82f6' },
  imprison: { label: '牢', color: '#a855f7' },
  burn: { label: '灼', color: '#ef4444' },
  defenseDown: { label: '破', color: '#fb7185' },
  attackUp: { label: '勇', color: '#eab308' },
  shield: { label: '盾', color: '#38bdf8' },
};

/**
 * Phaser 战场中的单个 Q 版单位容器（60 FPS WebGL 渲染）。
 * 包含 Q 版角色呼吸动画、行动/选中光环、高分血条、BOSS 蓄力红光预警与头顶控制动效。
 */
export class ChibiUnit extends Phaser.GameObjects.Container {
  public readonly uid: string;
  public readonly side: 'ally' | 'enemy';
  public homeX: number;
  public homeY: number;

  private sprite: Phaser.GameObjects.Image;
  private activeRing: Phaser.GameObjects.Ellipse;
  private targetRing: Phaser.GameObjects.Ellipse;
  private chargeAura: Phaser.GameObjects.Ellipse;
  private hpBarBg: Phaser.GameObjects.Rectangle;
  private hpBarFill: Phaser.GameObjects.Rectangle;
  private nameLabel: Phaser.GameObjects.Text;
  private chargeTag: Phaser.GameObjects.Text;
  private statusGroup: Phaser.GameObjects.Container;
  private prisonOverlay: Phaser.GameObjects.Graphics;
  private stunStars: Phaser.GameObjects.Container;

  private breatheTween?: Phaser.Tweens.Tween;
  private chargeTween?: Phaser.Tweens.Tween;
  private longPressTimer?: Phaser.Time.TimerEvent;
  private longPressTriggered = false;
  private downX = 0;
  private downY = 0;
  private unitScale: number;

  constructor(
    scene: Phaser.Scene,
    unit: BattleUnit,
    x: number,
    y: number,
    baseScale: number,
    onSelect: (uid: string) => void,
    onLongPress?: (uid: string) => void,
  ) {
    super(scene, x, y);
    this.uid = unit.uid;
    this.side = unit.side;
    this.homeX = x;
    this.homeY = y;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const visualMul = Math.min(unit.appearance.scale ?? 1, 1.15);
    this.unitScale = baseScale * visualMul;

    // 0. 脚底柔和椭圆地面投影，精准对齐 512x512 立绘的 94% 脚底基线
    const footShadow = scene.add.ellipse(
      0,
      39 * this.unitScale,
      58 * this.unitScale,
      15 * this.unitScale,
      0x080a0f,
      0.48,
    );
    this.add(footShadow);

    // 1. 当前行动脚底流光环（鎏金）
    this.activeRing = scene.add.ellipse(0, 39 * this.unitScale, 72 * this.unitScale, 20 * this.unitScale, 0xf4c44e, 0.28);
    this.activeRing.setStrokeStyle(2.5, 0xffe082, 0.95);
    this.activeRing.setVisible(false);
    this.add(this.activeRing);

    // 2. 玩家选中目标准星环：敌方鲜红圈、友方翠绿圈，一目了然
    const isEnemy = unit.side === 'enemy';
    this.targetRing = scene.add.ellipse(
      0,
      39 * this.unitScale,
      82 * this.unitScale,
      26 * this.unitScale,
      isEnemy ? 0xef4444 : 0x10b981,
      isEnemy ? 0.22 : 0.28,
    );
    this.targetRing.setStrokeStyle(3.2, isEnemy ? 0xff5a5f : 0x34d399, 1);
    this.targetRing.setVisible(false);
    this.add(this.targetRing);

    // 3. BOSS 蓄力大招红光预警气场
    this.chargeAura = scene.add.ellipse(0, 2 * this.unitScale, 92 * this.unitScale, 92 * this.unitScale, 0xdc2626, 0.24);
    this.chargeAura.setStrokeStyle(3, 0xf87171, 0.85);
    this.chargeAura.setVisible(false);
    this.add(this.chargeAura);

    // 4. Q版角色主体精灵：适度收紧展示尺寸防止 4v4 满阵时角色与血条重叠
    const hasHdSprite = scene.textures.exists(unit.appearance.textureKey);
    const fallbackKey = `${unit.appearance.textureKey}_${unit.side === 'ally' ? 'right' : 'left'}`;
    const resolvedKey = hasHdSprite
      ? unit.appearance.textureKey
      : scene.textures.exists(fallbackKey)
        ? fallbackKey
        : 'chibi_fallback_right';

    this.sprite = scene.add.image(0, 0, resolvedKey);
    if (hasHdSprite) {
      this.sprite.setFlipX(shouldFlipChibiX(unit.appearance.textureKey, unit.side));
    }
    const displayDim = (hasHdSprite ? 92 : 84) * this.unitScale;
    this.sprite.setDisplaySize(displayDim, displayDim);
    this.add(this.sprite);

    // 5. 画地成牢能量牢柱覆盖层
    this.prisonOverlay = scene.add.graphics();
    this.prisonOverlay.setVisible(false);
    this.add(this.prisonOverlay);

    // 6. 眩晕旋转星星
    this.stunStars = scene.add.container(0, -45 * this.unitScale);
    for (let i = 0; i < 3; i += 1) {
      const star = scene.add.star(
        Math.cos((i * Math.PI * 2) / 3) * 15,
        Math.sin((i * Math.PI * 2) / 3) * 5,
        5,
        2.5,
        5,
        0xfbbf24,
      );
      star.setStrokeStyle(1, 0x78350f);
      this.stunStars.add(star);
    }
    this.stunStars.setVisible(false);
    this.add(this.stunStars);

    // 7. 头顶清晰血条（紧凑贴合头顶，不与上排角色名字重叠）
    const barW = (unit.isBoss ? 80 : 58) * Math.max(0.82, baseScale);
    const barY = -47 * this.unitScale;
    this.hpBarBg = scene.add.rectangle(0, barY, barW + 4, 9, 0x111827, 0.88);
    this.hpBarBg.setStrokeStyle(1.5, 0xe5d3b3, 0.7);
    this.add(this.hpBarBg);

    this.hpBarFill = scene.add.rectangle(-barW / 2, barY, barW, 5, unit.side === 'ally' ? 0x22c55e : 0xef4444, 1);
    this.hpBarFill.setOrigin(0, 0.5);
    this.add(this.hpBarFill);

    // 8. 角色名牌（位于脚底投影下方，不遮挡靴子）
    const label = `${unit.isHero ? '主角' : unit.slotIndex + 1}·${unit.name}`;
    this.nameLabel = scene.add.text(0, 45 * this.unitScale, label, {
      fontFamily: '"PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
      fontSize: `${Math.round(11 * Math.max(0.88, baseScale))}px`,
      fontStyle: 'bold',
      color: unit.isBoss ? '#fde68a' : '#f8f4ec',
      stroke: '#0f131a',
      strokeThickness: 4,
      resolution: dpr,
    });
    this.nameLabel.setOrigin(0.5, 0);
    this.add(this.nameLabel);

    // 小屏上点血条、立绘或名字都能触发：短按选中目标，长按（400ms）查看敌人详情
    const cancelLongPress = () => {
      if (this.longPressTimer) {
        this.longPressTimer.remove(false);
        this.longPressTimer = undefined;
      }
    };

    for (const part of [this.sprite, this.hpBarBg, this.nameLabel]) {
      part.setInteractive({ useHandCursor: true });
      part.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        cancelLongPress();
        this.longPressTriggered = false;
        this.downX = pointer.x;
        this.downY = pointer.y;
        if (onLongPress && this.side === 'enemy') {
          this.longPressTimer = scene.time.delayedCall(400, () => {
            this.longPressTriggered = true;
            this.longPressTimer = undefined;
            onLongPress(this.uid);
          });
        }
      });
      part.on('pointermove', (pointer: Phaser.Input.Pointer) => {
        if (!this.longPressTimer) return;
        const dist = Phaser.Math.Distance.Between(this.downX, this.downY, pointer.x, pointer.y);
        if (dist > 16) {
          cancelLongPress();
        }
      });
      part.on('pointerup', () => {
        cancelLongPress();
        if (!this.longPressTriggered) {
          onSelect(this.uid);
        }
        this.longPressTriggered = false;
      });
      part.on('pointerout', () => {
        cancelLongPress();
      });
    }

    // 9. BOSS 蓄力大招醒目头顶角标
    this.chargeTag = scene.add.text(0, barY - 18, '', {
      fontFamily: '"PingFang SC", "Noto Sans SC", sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#ffffff',
      backgroundColor: '#b91c1c',
      padding: { left: 6, right: 6, top: 2, bottom: 2 },
      resolution: dpr,
    });
    this.chargeTag.setOrigin(0.5, 0.5);
    this.chargeTag.setVisible(false);
    this.add(this.chargeTag);

    // 10. 异常状态小标签行
    this.statusGroup = scene.add.container(0, barY - 14);
    this.add(this.statusGroup);

    // 呼吸微动 Tween（错开相位，画面灵动）
    this.breatheTween = scene.tweens.add({
      targets: this.sprite,
      scaleY: this.sprite.scaleY * 1.045,
      y: -2.5,
      duration: 950 + Math.floor(Math.random() * 250),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.syncUnit(unit, false, false);
    scene.add.existing(this);
  }

  public setHomePosition(x: number, y: number): void {
    this.homeX = x;
    this.homeY = y;
    this.setPosition(x, y);
    this.fitLabels();
  }

  /** 边缘站位的名字和蓄力提示向场内收，避免被画布裁掉。 */
  private fitLabels(): void {
    const width = this.scene.scale.width / (this.scene.registry.get('dpr') || 1);
    for (const label of [this.nameLabel, this.chargeTag]) {
      const margin = label.width / 2 + 3;
      label.setX(Phaser.Math.Clamp(this.homeX, margin, width - margin) - this.homeX);
    }
  }

  public syncUnit(unit: BattleUnit, isActive: boolean, isTargeted: boolean): void {
    const ratio = Math.max(0, Math.min(1, unit.hp / Math.max(1, unit.maxHp)));
    const fullWidth = this.hpBarBg.width - 4;
    this.hpBarFill.width = Math.max(0, fullWidth * ratio);

    if (unit.side === 'ally') {
      this.hpBarFill.setFillStyle(ratio < 0.3 ? 0xf59e0b : 0x22c55e);
    } else {
      this.hpBarFill.setFillStyle(unit.isBoss ? 0xdc2626 : 0xef4444);
    }

    this.activeRing.setVisible(unit.alive && isActive);
    this.targetRing.setVisible(isTargeted && (unit.alive || unit.side === 'ally'));

    // BOSS 蓄力大招红光预警
    const isCharging = Boolean(unit.alive && unit.charging);
    this.chargeAura.setVisible(isCharging);
    this.chargeTag.setVisible(isCharging);
    if (isCharging && unit.charging) {
      this.chargeTag.setText(`⚡ ${unit.charging.name}`);
      if (!this.chargeTween) {
        this.chargeTween = this.scene.tweens.add({
          targets: this.chargeAura,
          scaleX: 1.15,
          scaleY: 1.15,
          alpha: 0.52,
          duration: 420,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    } else if (this.chargeTween) {
      this.chargeTween.stop();
      this.chargeTween = undefined;
      this.chargeAura.setScale(1).setAlpha(0.22);
    }

    this.fitLabels();

    // 状态标签与头顶视觉表现
    this.statusGroup.removeAll(true);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const activeStatuses = unit.alive ? unit.statuses.filter((s) => s.remainingTurns > 0) : [];
    const totalW = activeStatuses.length * 22;
    activeStatuses.slice(0, 4).forEach((st, idx) => {
      const meta = STATUS_SHORT_LABEL[st.type];
      if (!meta) return;
      const badge = this.scene.add.text(-totalW / 2 + idx * 22 + 10, isCharging ? -16 : 0, meta.label, {
        fontFamily: '"PingFang SC", "Noto Sans SC", sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: meta.color,
        padding: { left: 3, right: 3, top: 1, bottom: 1 },
        resolution: dpr,
      });
      badge.setOrigin(0.5, 0.5);
      this.statusGroup.add(badge);
    });

    // 眩晕旋转星星
    const isStunned = activeStatuses.some((s) => s.type === 'stun');
    this.stunStars.setVisible(isStunned);

    // 画地成牢金红光柱
    const isImprisoned = activeStatuses.some((s) => s.type === 'imprison');
    this.prisonOverlay.setVisible(isImprisoned);
    if (isImprisoned) {
      this.prisonOverlay.clear();
      this.prisonOverlay.lineStyle(2.5, 0xe879f9, 0.85);
      const r = 38 * this.unitScale;
      this.prisonOverlay.strokeEllipse(0, 32 * this.unitScale, r * 2, r * 0.65);
      for (const px of [-r * 0.85, -r * 0.3, r * 0.3, r * 0.85]) {
        this.prisonOverlay.lineBetween(px, 32 * this.unitScale, px, -38 * this.unitScale);
      }
    }

    // 存活 / 阵亡 / 已招降表现
    if (!unit.alive) {
      this.setAlpha(unit.captured ? 0 : isTargeted ? 0.7 : 0.25);
      this.sprite.setTint(0x6b7280);
      this.breatheTween?.pause();
    } else {
      this.setAlpha(1);
      this.sprite.clearTint();
      this.breatheTween?.resume();
    }
  }

  public updateVisual(delta: number): void {
    if (this.stunStars.visible) {
      this.stunStars.rotation += delta * 0.004;
    }
  }

  /** 前冲攻击动作演出 */
  public playLunge(targetX: number, targetY: number, speedMultiplier: number): Promise<void> {
    return new Promise((resolve) => {
      const dx = (targetX - this.homeX) * 0.42;
      const dy = (targetY - this.homeY) * 0.42;
      const dur = Math.max(90, Math.round(180 / speedMultiplier));
      this.scene.tweens.add({
        targets: this,
        x: this.homeX + dx,
        y: this.homeY + dy,
        duration: dur,
        ease: 'Power2',
        yoyo: true,
        onComplete: () => {
          this.setPosition(this.homeX, this.homeY);
          resolve();
        },
      });
    });
  }

  /** 受击闪红抖动 */
  public playHit(speedMultiplier: number): Promise<void> {
    return new Promise((resolve) => {
      this.sprite.setTintFill(0xffd6d6);
      const offset = this.side === 'enemy' ? 10 : -10;
      const dur = Math.max(60, Math.round(120 / speedMultiplier));
      this.scene.tweens.add({
        targets: this,
        x: this.homeX + offset,
        duration: dur,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: () => {
          this.sprite.clearTint();
          this.setPosition(this.homeX, this.homeY);
          resolve();
        },
      });
    });
  }

  /** 修复 #11：销毁角色时停止并移除全部循环 Tween 与长按定时器 */
  public override destroy(fromScene?: boolean): void {
    if (this.longPressTimer) {
      this.longPressTimer.remove(false);
      this.longPressTimer = undefined;
    }
    if (this.breatheTween) {
      this.breatheTween.stop();
      this.breatheTween.remove();
      this.breatheTween = undefined;
    }
    if (this.chargeTween) {
      this.chargeTween.stop();
      this.chargeTween.remove();
      this.chargeTween = undefined;
    }
    if (this.scene?.tweens) {
      this.scene.tweens.killTweensOf([this, this.sprite, this.chargeAura]);
    }
    super.destroy(fromScene);
  }

  /** 招降成功化作金光归顺我方阵营 */
  public playCaptured(destX: number, destY: number, speedMultiplier: number): Promise<void> {
    return new Promise((resolve) => {
      this.sprite.setTint(0xfde047);
      const dur = Math.max(200, Math.round(460 / speedMultiplier));
      this.scene.tweens.add({
        targets: this,
        x: destX,
        y: destY,
        scaleX: 0.25,
        scaleY: 0.25,
        alpha: 0,
        duration: dur,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          this.setScale(1);
          resolve();
        },
      });
    });
  }
}
