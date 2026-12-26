import { HERO_CLASSES, UNIT_TEMPLATES, type ChibiAppearance } from '@sanguo/core';
import Phaser from 'phaser';
import { CHIBI_IDLE_SHEETS, READY_CHIBI_KEYS } from '../chibiAssets.js';
import { drawChibiToCanvas } from '../chibiRenderer.js';
import { applyRetinaCamera } from '../config.js';

/**
 * 启动预加载场景：
 * 1. 仅按需加载本场战斗实际出场的 4~7 位角色高清立绘（大幅缩短移动端等待时间）；
 * 2. 绘制清晰古风加载进度条，绝不纯黑屏干等；
 * 3. 单图加载失败自动兜底，绝不阻塞进入战场。
 */
export class BootScene extends Phaser.Scene {
  private requiredKeys: string[] = [];

  constructor() {
    super({ key: 'BootScene' });
  }

  public init(): void {
    const raw = this.registry.get('requiredTextureKeys');
    this.requiredKeys = Array.isArray(raw) ? (raw as string[]) : [];
  }

  public preload(): void {
    const { width: w, height: h } = applyRetinaCamera(this);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const statusText = this.add
      .text(w / 2, h / 2 - 14, '正在铺开古风演武场…', {
        fontFamily: '"PingFang SC", "Noto Sans SC", sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#f4d58d',
        resolution: dpr,
      })
      .setOrigin(0.5);

    const barW = Math.min(220, w * 0.65);
    const barBg = this.add.rectangle(w / 2, h / 2 + 16, barW, 8, 0x263147, 1);
    const barFill = this.add
      .rectangle(w / 2 - barW / 2, h / 2 + 16, 4, 8, 0xc68b2c, 1)
      .setOrigin(0, 0.5);

    const onProgress = (val: number) => {
      if (barFill.active) {
        barFill.width = Math.max(4, barW * val);
      }
      if (statusText.active) {
        statusText.setText(`正在调遣武将立绘 ${Math.round(val * 100)}%`);
      }
    };
    this.load.on('progress', onProgress);

    // 加载出错时不中断流程，交由 create() 的 fallback 兜底
    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      console.warn('[BootScene] 立绘加载失败，将使用兜底纹理:', file.key);
    });

    const keysToLoad =
      this.requiredKeys.length > 0
        ? this.requiredKeys.filter((k) => READY_CHIBI_KEYS.has(k))
        : [...READY_CHIBI_KEYS];

    for (const key of keysToLoad) {
      if (!this.textures.exists(key)) {
        this.load.image(key, `/assets/chibi/${key}.webp`);
      }
      const sheet = CHIBI_IDLE_SHEETS[key];
      if (sheet && !this.textures.exists(sheet.sheetKey)) {
        this.load.spritesheet(sheet.sheetKey, sheet.url, {
          frameWidth: sheet.frameWidth,
          frameHeight: sheet.frameHeight,
        });
      }
    }

    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      this.load.off('progress', onProgress);
      if (statusText.active) statusText.destroy();
      if (barBg.active) barBg.destroy();
      if (barFill.active) barFill.destroy();
    });
  }

  public create(): void {
    const appearances: ChibiAppearance[] = [
      ...Object.values(HERO_CLASSES).map((c) => c.appearance),
      ...Object.values(UNIT_TEMPLATES).map((u) => u.appearance),
    ];

    // 仅对本场缺失 PNG 纹理的角色按需生成程序化兜底贴图，省去多余绘制耗时
    const neededSet = new Set(this.requiredKeys);
    for (const app of appearances) {
      if ((neededSet.size === 0 || neededSet.has(app.textureKey)) && !this.textures.exists(app.textureKey)) {
        this.registerFallbackChibiPair(app);
      }
    }

    if (!this.textures.exists('chibi_fallback_right')) {
      this.registerFallbackChibiPair({
        textureKey: 'chibi_fallback',
        bodyColor: '#457b9d',
        capeColor: '#1d3557',
        accentColor: '#e9c46a',
        headgear: 'headband',
        weapon: 'blade',
      });
    }

    this.createParticleTextures();
    this.scene.start('BattleScene');
  }

  private registerFallbackChibiPair(app: ChibiAppearance): void {
    for (const facing of ['right', 'left'] as const) {
      const key = `${app.textureKey}_${facing}`;
      if (this.textures.exists(key)) continue;
      const tex = this.textures.createCanvas(key, 256, 256);
      if (!tex) continue;
      drawChibiToCanvas(tex.getSourceImage() as HTMLCanvasElement, app, facing);
      tex.refresh();
    }
  }

  private createParticleTextures(): void {
    if (!this.textures.exists('fx_spark')) {
      const tex = this.textures.createCanvas('fx_spark', 24, 24);
      if (tex) {
        const ctx = tex.getContext();
        const grad = ctx.createRadialGradient(12, 12, 1, 12, 12, 11);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.5, 'rgba(255,240,200,0.85)');
        grad.addColorStop(1, 'rgba(255,180,100,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 24, 24);
        tex.refresh();
      }
    }

    if (!this.textures.exists('fx_glow')) {
      const tex = this.textures.createCanvas('fx_glow', 28, 28);
      if (tex) {
        const ctx = tex.getContext();
        const grad = ctx.createRadialGradient(14, 14, 2, 14, 14, 13);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 28, 28);
        tex.refresh();
      }
    }
  }
}
