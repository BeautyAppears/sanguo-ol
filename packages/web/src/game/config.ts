import Phaser from 'phaser';
import { BattleScene } from './scenes/BattleScene.js';
import { BootScene } from './scenes/BootScene.js';

/** 限制最大 2x DPR：兼顾手机 Retina 视网膜锐度与中低端移动 GPU 60 FPS 流畅度 */
export function getPhaserDpr(): number {
  if (typeof window === 'undefined') return 1;
  return Math.min(Math.max(1, window.devicePixelRatio || 1), 2);
}

/** 获取当前场景的 CSS 逻辑宽高（与相机 zoom=dpr 坐标系严格对齐） */
export function getLogicalSize(scene: Phaser.Scene): { width: number; height: number } {
  const dpr = (scene.registry.get('dpr') as number) || 1;
  return {
    width: scene.scale.width / dpr,
    height: scene.scale.height / dpr,
  };
}

/**
 * 配置主相机为 Retina HiDPI 映射：
 * 物理缓冲区是逻辑尺寸的 dpr 倍，通过 cam.setZoom(dpr) + 精确 scroll 偏移，
 * 让所有逻辑坐标 (0..W, 0..H) 以 2x 物理像素锐利绘制，且触摸点击坐标 100% 零偏差。
 */
export function applyRetinaCamera(scene: Phaser.Scene): { width: number; height: number } {
  const dpr = (scene.registry.get('dpr') as number) || 1;
  const width = scene.scale.width / dpr;
  const height = scene.scale.height / dpr;
  const cam = scene.cameras.main;
  if (cam) {
    cam.setZoom(dpr);
    cam.setScroll(-(width * (dpr - 1)) / 2, -(height * (dpr - 1)) / 2);
  }
  return { width, height };
}

/** 动态调整 Retina HiDPI 画布尺寸 */
export function resizeBattlePhaser(game: Phaser.Game, cssWidth: number, cssHeight: number): void {
  const dpr = (game.registry.get('dpr') as number) || getPhaserDpr();
  const physW = Math.max(300, Math.round(cssWidth * dpr));
  const physH = Math.max(200, Math.round(cssHeight * dpr));
  game.scale.resize(physW, physH);
}

/**
 * 在指定 DOM 容器内启动 Phaser 3 Q 版战场舞台（真 Retina HiDPI + 三线性 Mipmap 抗锯齿）。
 */
export function mountBattlePhaser(
  parent: HTMLElement,
  requiredTextureKeys: string[],
): Phaser.Game {
  const dpr = getPhaserDpr();
  const cssW = Math.max(300, Math.floor(parent.clientWidth || window.innerWidth || 390));
  const cssH = Math.max(200, Math.floor(parent.clientHeight || 300));

  const createConfig = (rendererType: number): Phaser.Types.Core.GameConfig => ({
    type: rendererType,
    parent,
    width: Math.round(cssW * dpr),
    height: Math.round(cssH * dpr),
    backgroundColor: '#131b2b',
    antialias: true,
    scale: {
      mode: Phaser.Scale.NONE,
      zoom: 1 / dpr,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    render: {
      antialias: true,
      pixelArt: false,
      // 配合 512x512（2 的幂次）高清立绘开启 WebGL 硬件三线性 Mipmap，缩小渲染丝滑零锯齿
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
      failIfMajorPerformanceCaveat: false,
    },
    callbacks: {
      preBoot: (game) => {
        game.registry.set('requiredTextureKeys', requiredTextureKeys);
        game.registry.set('dpr', dpr);
      },
    },
    scene: [BootScene, BattleScene],
  });

  try {
    return new Phaser.Game(createConfig(Phaser.AUTO));
  } catch (err) {
    console.warn('[Phaser] WebGL 启动受限，已自动回退至 Canvas 2D 渲染:', err);
    return new Phaser.Game(createConfig(Phaser.CANVAS));
  }
}
