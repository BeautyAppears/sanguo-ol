import type { SkillVfxId } from '@sanguo/core';
import Phaser from 'phaser';
import { getLogicalSize } from '../config.js';

export interface Point {
  x: number;
  y: number;
}

function wait(scene: Phaser.Scene, ms: number): Promise<void> {
  return new Promise((resolve) => {
    scene.time.delayedCall(ms, () => resolve());
  });
}

/**
 * WebGL 招牌技能特效演出器（60 FPS 粒子 + 矢量光效 + 震屏）。
 */
export async function playSkillVfx(
  scene: Phaser.Scene,
  vfx: SkillVfxId,
  caster: Point,
  targets: Point[],
  speedMultiplier: number,
): Promise<void> {
  const dur = (ms: number) => Math.max(30, Math.round(ms / speedMultiplier));

  switch (vfx) {
    case 'fire_storm':
    case 'boss_inferno': {
      // 【火烧燎原 / 太平焚天咒】全屏炽热火浪 + 灼烧火星粒子
      const isBoss = vfx === 'boss_inferno';
      const { width: vw, height: vh } = getLogicalSize(scene);
      const flash = scene.add.rectangle(
        vw / 2,
        vh / 2,
        vw,
        vh,
        isBoss ? 0xdc2626 : 0xf97316,
        0.24,
      );
      scene.tweens.add({
        targets: flash,
        alpha: 0,
        duration: dur(420),
        onComplete: () => flash.destroy(),
      });

      for (const pt of targets) {
        const ring = scene.add.circle(pt.x, pt.y + 16, 14, 0xfb923c, 0.5);
        ring.setStrokeStyle(3, 0xfef08a, 0.9);
        scene.tweens.add({
          targets: ring,
          scale: isBoss ? 4.8 : 3.8,
          alpha: 0,
          duration: dur(380),
          ease: 'Cubic.easeOut',
          onComplete: () => ring.destroy(),
        });

        const emitter = scene.add.particles(pt.x, pt.y + 14, 'fx_spark', {
          speed: { min: 45, max: 140 },
          angle: { min: 230, max: 310 },
          scale: { start: 0.9, end: 0 },
          tint: [0xfef08a, 0xf97316, 0xef4444],
          lifespan: dur(420),
          quantity: isBoss ? 18 : 14,
          emitting: false,
        });
        emitter.explode(isBoss ? 18 : 14);
        scene.time.delayedCall(dur(480), () => emitter.destroy());
      }
      scene.cameras.main.shake(dur(220), isBoss ? 0.012 : 0.006);
      await wait(scene, dur(320));
      break;
    }

    case 'earth_prison': {
      // 【画地成牢】玄金八卦阵展开 + 四道禁锢光柱升起
      for (const pt of targets) {
        const g = scene.add.graphics();
        g.lineStyle(3, 0xe879f9, 0.95);
        g.strokeEllipse(pt.x, pt.y + 28, 92, 32);
        g.lineStyle(2, 0xfde047, 0.9);
        g.strokeEllipse(pt.x, pt.y + 28, 66, 22);

        const bars: Phaser.GameObjects.Rectangle[] = [];
        for (const ox of [-32, -11, 11, 32]) {
          const bar = scene.add.rectangle(pt.x + ox, pt.y + 26, 5, 92, 0xf0abfc, 0.92);
          bar.setOrigin(0.5, 1);
          bar.setScale(1, 0.05);
          bars.push(bar);
          scene.tweens.add({
            targets: bar,
            scaleY: 1,
            duration: dur(220),
            ease: 'Back.easeOut',
          });
        }
        scene.time.delayedCall(dur(460), () => {
          scene.tweens.add({
            targets: [g, ...bars],
            alpha: 0,
            duration: dur(180),
            onComplete: () => {
              g.destroy();
              bars.forEach((b) => b.destroy());
            },
          });
        });
      }
      await wait(scene, dur(360));
      break;
    }

    case 'blood_sacrifice': {
      // 【舍命一击】自身泛起血红罡气 + 贯穿猩红裂空斩 + 震屏
      const selfRing = scene.add.circle(caster.x, caster.y, 18, 0x991b1b, 0.55);
      scene.tweens.add({
        targets: selfRing,
        scale: 3.0,
        alpha: 0,
        duration: dur(260),
        onComplete: () => selfRing.destroy(),
      });

      for (const pt of targets) {
        const slash = scene.add.rectangle(pt.x, pt.y, 130, 12, 0xfef2f2, 1);
        slash.setStrokeStyle(4, 0xdc2626, 1);
        slash.setRotation(-Math.PI / 5);
        scene.tweens.add({
          targets: slash,
          scaleX: 1.5,
          scaleY: 0.1,
          alpha: 0,
          duration: dur(280),
          ease: 'Cubic.easeOut',
          onComplete: () => slash.destroy(),
        });

        const blood = scene.add.particles(pt.x, pt.y, 'fx_spark', {
          speed: { min: 70, max: 190 },
          scale: { start: 1.0, end: 0 },
          tint: [0xdc2626, 0x991b1b, 0xfca5a5],
          lifespan: dur(360),
          quantity: 16,
          emitting: false,
        });
        blood.explode(16);
        scene.time.delayedCall(dur(420), () => blood.destroy());
      }
      scene.cameras.main.shake(dur(240), 0.011);
      await wait(scene, dur(280));
      break;
    }

    case 'silence_seal': {
      // 【封言沉默】玄蓝封印符阵
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const pt of targets) {
        const ring = scene.add.circle(pt.x, pt.y, 44, 0x1d4ed8, 0.2);
        ring.setStrokeStyle(3, 0x60a5fa, 0.95);
        const seal = scene.add.text(pt.x, pt.y - 6, '封', {
          fontFamily: '"Songti SC", "Noto Serif SC", serif',
          fontSize: '34px',
          fontStyle: 'bold',
          color: '#dbeafe',
          stroke: '#1e3a8a',
          strokeThickness: 6,
          resolution: dpr,
        });
        seal.setOrigin(0.5);
        seal.setScale(1.8);
        scene.tweens.add({
          targets: [seal, ring],
          scale: 0.95,
          alpha: 0,
          duration: dur(440),
          ease: 'Cubic.easeOut',
          onComplete: () => {
            seal.destroy();
            ring.destroy();
          },
        });
      }
      await wait(scene, dur(320));
      break;
    }

    case 'thunder_stun': {
      // 【震天眩晕】金雷轰落 + 冲击环
      for (const pt of targets) {
        const bolt = scene.add.rectangle(pt.x, pt.y - 70, 14, 150, 0xfef08a, 0.95);
        bolt.setStrokeStyle(3, 0xf59e0b, 1);
        scene.tweens.add({
          targets: bolt,
          scaleX: 0.1,
          alpha: 0,
          duration: dur(260),
          onComplete: () => bolt.destroy(),
        });

        const wave = scene.add.circle(pt.x, pt.y + 18, 12, 0xfbbf24, 0.35);
        wave.setStrokeStyle(3, 0xfef08a, 0.95);
        scene.tweens.add({
          targets: wave,
          scale: 4.5,
          alpha: 0,
          duration: dur(320),
          onComplete: () => wave.destroy(),
        });
      }
      scene.cameras.main.shake(dur(180), 0.008);
      await wait(scene, dur(260));
      break;
    }

    case 'heal_light':
    case 'heal_wave':
    case 'shield_aura': {
      // 【回春术 / 青囊济世 / 铁壁护心】翡翠/天蓝光柱 + 上升光点
      const color = vfx === 'shield_aura' ? 0x38bdf8 : 0x34d399;
      for (const pt of targets) {
        const beam = scene.add.rectangle(pt.x, pt.y, 48, 120, color, 0.28);
        scene.tweens.add({
          targets: beam,
          scaleX: 1.4,
          alpha: 0,
          duration: dur(380),
          onComplete: () => beam.destroy(),
        });

        const emitter = scene.add.particles(pt.x, pt.y + 24, 'fx_glow', {
          speedY: { min: -90, max: -35 },
          speedX: { min: -25, max: 25 },
          scale: { start: 0.75, end: 0 },
          tint: color,
          lifespan: dur(440),
          quantity: 12,
          emitting: false,
        });
        emitter.explode(12);
        scene.time.delayedCall(dur(480), () => emitter.destroy());
      }
      await wait(scene, dur(280));
      break;
    }

    case 'capture_seal': {
      // 【战阵招降】金色灵符旋转飞向敌将
      const target = targets[0];
      if (target) {
        const talisman = scene.add.rectangle(caster.x, caster.y - 10, 18, 30, 0xfde047, 1);
        talisman.setStrokeStyle(2.5, 0xb91c1c, 1);
        scene.tweens.add({
          targets: talisman,
          x: target.x,
          y: target.y,
          angle: 540,
          duration: dur(340),
          ease: 'Cubic.easeInOut',
          onComplete: () => {
            talisman.destroy();
            const aura = scene.add.circle(target.x, target.y, 18, 0xfde047, 0.32);
            aura.setStrokeStyle(3, 0xfbbf24, 1);
            scene.tweens.add({
              targets: aura,
              scale: 3.4,
              alpha: 0,
              duration: dur(320),
              onComplete: () => aura.destroy(),
            });
          },
        });
        await wait(scene, dur(420));
      }
      break;
    }

    case 'boss_cleave': {
      // 【黑风裂地斩】全屏猩红巨刃横扫
      const { width: vw, height: vh } = getLogicalSize(scene);
      const sweep = scene.add.rectangle(
        vw / 2,
        vh / 2,
        vw * 0.9,
        24,
        0xfca5a5,
        0.95,
      );
      sweep.setStrokeStyle(5, 0xb91c1c, 1);
      sweep.setRotation(-0.14);
      scene.tweens.add({
        targets: sweep,
        scaleY: 0.08,
        alpha: 0,
        duration: dur(360),
        onComplete: () => sweep.destroy(),
      });
      scene.cameras.main.shake(dur(280), 0.015);
      await wait(scene, dur(320));
      break;
    }

    case 'twin_strike':
    case 'slash':
    default: {
      // 普通刀光 / 绿林盗贼疾风双刺
      const slashes = vfx === 'twin_strike' ? [-0.5, 0.5] : [-0.45];
      for (const pt of targets) {
        for (const angle of slashes) {
          const arc = scene.add.rectangle(pt.x, pt.y, 76, 8, 0xfef3c7, 0.95);
          arc.setStrokeStyle(2, 0xf59e0b, 1);
          arc.setRotation(angle);
          scene.tweens.add({
            targets: arc,
            scaleX: 1.35,
            alpha: 0,
            duration: dur(200),
            onComplete: () => arc.destroy(),
          });
        }
      }
      await wait(scene, dur(180));
      break;
    }
  }
}

/** 破招打断 BOSS 蓄力大招时的震撼金光横幅 */
export async function playInterruptBanner(
  scene: Phaser.Scene,
  x: number,
  y: number,
  speedMultiplier: number,
): Promise<void> {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const dur = Math.max(120, Math.round(620 / speedMultiplier));

  const ring = scene.add.circle(x, y, 22, 0xfde047, 0.28);
  ring.setStrokeStyle(4, 0xfef08a, 1);
  scene.tweens.add({
    targets: ring,
    scale: 5.0,
    alpha: 0,
    duration: dur,
    ease: 'Cubic.easeOut',
    onComplete: () => ring.destroy(),
  });

  const txt = scene.add.text(x, y - 42, '★ 破招打断! ★', {
    fontFamily: '"PingFang SC", "Noto Sans SC", sans-serif',
    fontSize: '20px',
    fontStyle: 'bold',
    color: '#fef08a',
    stroke: '#7c2d12',
    strokeThickness: 6,
    resolution: dpr,
  });
  txt.setOrigin(0.5);
  txt.setScale(0.6);

  scene.tweens.add({
    targets: txt,
    y: y - 92,
    scale: 1.15,
    alpha: 0,
    duration: dur + 160,
    ease: 'Cubic.easeOut',
    onComplete: () => txt.destroy(),
  });

  scene.cameras.main.shake(Math.round(dur * 0.4), 0.01);
  await wait(scene, Math.round(dur * 0.6));
}

/**
 * 动漫大厂级「绝技立绘特写切入（Cut-in）」：
 * 施放招牌绝技或 BOSS 终极蓄力技时，在画布中段高速斜切滑入角色大立绘与鎏金招式大字，
 * 仅耗时 ~400ms（2x 下 ~230ms），3x/5x 极速扫荡自动跳过不拖节奏。
 */
export async function playSkillCutIn(
  scene: Phaser.Scene,
  options: {
    width: number;
    height: number;
    textureKey: string;
    flipX: boolean;
    side: 'ally' | 'enemy';
    unitName: string;
    skillName: string;
    speedMultiplier: number;
  },
): Promise<void> {
  const { width, height, textureKey, flipX, side, unitName, skillName, speedMultiplier } = options;
  if (speedMultiplier > 2 || width < 160 || height < 140) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const inDur = Math.max(95, Math.round(160 / speedMultiplier));
  const holdDur = Math.max(120, Math.round(230 / speedMultiplier));
  const outDur = Math.max(85, Math.round(140 / speedMultiplier));

  const centerY = height * 0.46;
  const bandH = Math.min(92, Math.max(66, height * 0.2));
  const fromLeft = side === 'ally';

  const container = scene.add.container(0, centerY);
  container.setDepth(2400);

  // 斜切鎏金/朱红（或敌方暗紫/猩红）动感底带
  const bg = scene.add.graphics();
  const fillColor = fromLeft ? 0x7c1d18 : 0x3b124d;
  const borderColor = fromLeft ? 0xfde047 : 0xf43f5e;
  bg.fillStyle(fillColor, 0.88);
  bg.fillRect(0, -bandH / 2, width, bandH);
  bg.fillStyle(borderColor, 0.95);
  bg.fillRect(0, -bandH / 2, width, 3);
  bg.fillRect(0, bandH / 2 - 3, width, 3);
  // 几道速度线增强动漫切入张力
  bg.lineStyle(1.5, 0xffffff, 0.22);
  for (let i = -2; i <= 2; i += 1) {
    const ly = i * (bandH * 0.16);
    bg.lineBetween(0, ly, width, ly);
  }
  bg.setScale(1, 0.08);
  container.add(bg);

  // 角色大号特写立绘
  const portraitSize = Math.min(128, bandH * 1.38);
  const startX = fromLeft ? -portraitSize : width + portraitSize;
  const restX = fromLeft ? Math.max(58, width * 0.22) : Math.min(width - 58, width * 0.78);
  const portrait = scene.add.image(startX, -4, textureKey);
  portrait.setFlipX(flipX);
  portrait.setDisplaySize(portraitSize, portraitSize);
  container.add(portrait);

  // 招式大字 + 角色小名
  const textX = fromLeft ? Math.min(width - 20, restX + portraitSize * 0.52) : Math.max(20, restX - portraitSize * 0.52);
  const textOriginX = fromLeft ? 0 : 1;
  const subTxt = scene.add.text(textX, -bandH * 0.24, unitName, {
    fontFamily: '"PingFang SC", "Noto Sans SC", sans-serif',
    fontSize: '12px',
    fontStyle: 'bold',
    color: fromLeft ? '#fde68a' : '#fda4af',
    stroke: '#101520',
    strokeThickness: 3,
    resolution: dpr,
  });
  subTxt.setOrigin(textOriginX, 0.5);
  subTxt.setAlpha(0);
  container.add(subTxt);

  const mainTxt = scene.add.text(textX, bandH * 0.12, `「${skillName}」`, {
    fontFamily: '"Songti SC", "Noto Serif SC", "PingFang SC", serif',
    fontSize: width < 400 ? '21px' : '25px',
    fontStyle: 'bold',
    color: '#ffffff',
    stroke: fromLeft ? '#5c1410' : '#2e1065',
    strokeThickness: 5,
    resolution: dpr,
  });
  mainTxt.setOrigin(textOriginX, 0.5);
  mainTxt.setScale(1.3);
  mainTxt.setAlpha(0);
  container.add(mainTxt);

  scene.tweens.add({
    targets: bg,
    scaleY: 1,
    duration: inDur,
    ease: 'Cubic.easeOut',
  });
  scene.tweens.add({
    targets: portrait,
    x: restX,
    duration: inDur,
    ease: 'Back.easeOut',
  });
  scene.tweens.add({
    targets: [subTxt, mainTxt],
    alpha: 1,
    scale: 1,
    duration: inDur,
    ease: 'Cubic.easeOut',
  });

  await wait(scene, inDur + holdDur);

  if (!scene.sys.isActive()) {
    container.destroy();
    return;
  }

  scene.tweens.add({
    targets: container,
    alpha: 0,
    duration: outDur,
    ease: 'Quad.easeIn',
    onComplete: () => container.destroy(),
  });
  await wait(scene, Math.round(outDur * 0.65));
}
