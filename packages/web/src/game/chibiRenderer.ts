import type { ChibiAppearance } from '@sanguo/core';

/** 兼容旧版 iOS Safari / Android WebView 的圆角矩形路径绘制 */
function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * 绘制高分辨率（建议 160x160 逻辑按 2x 渲染）的 1:1.5 萌系 Q 版三国人物。
 * 同时供 Phaser WebGL 纹理与 React Q 版头像复用，保证战场与城镇形象高度一致。
 */
export function drawChibiToCanvas(
  canvas: HTMLCanvasElement,
  appearance: ChibiAppearance,
  facing: 'right' | 'left' = 'right',
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  // 基准坐标系 160x160
  ctx.scale(w / 160, h / 160);
  if (facing === 'left') {
    ctx.translate(160, 0);
    ctx.scale(-1, 1);
  }

  const outline = '#1e1612';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. 脚底柔影
  ctx.fillStyle = 'rgba(15, 12, 10, 0.28)';
  ctx.beginPath();
  ctx.ellipse(80, 142, 34, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. 阵营披风（身后飘逸感）
  ctx.fillStyle = appearance.capeColor;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(56, 86);
  ctx.quadraticCurveTo(36, 114, 42, 134);
  ctx.quadraticCurveTo(78, 140, 112, 132);
  ctx.quadraticCurveTo(116, 110, 102, 86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3. 短萌小腿与靴子
  ctx.fillStyle = '#2d2420';
  ctx.beginPath();
  roundedRectPath(ctx, 62, 124, 14, 16, 6);
  roundedRectPath(ctx, 84, 124, 14, 16, 6);
  ctx.fill();
  ctx.stroke();

  // 4. Q版圆润躯干与战袍
  ctx.fillStyle = appearance.bodyColor;
  ctx.beginPath();
  roundedRectPath(ctx, 54, 86, 52, 44, 18);
  ctx.fill();
  ctx.stroke();

  // 胸前金边/领襟点缀
  ctx.fillStyle = appearance.accentColor;
  ctx.beginPath();
  ctx.moveTo(72, 88);
  ctx.lineTo(80, 106);
  ctx.lineTo(88, 88);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 腰带与带扣
  ctx.fillStyle = '#2a1f1a';
  ctx.fillRect(56, 111, 48, 8);
  ctx.fillStyle = appearance.accentColor;
  ctx.fillRect(74, 110, 12, 10);
  ctx.strokeRect(74, 110, 12, 10);

  // 5. Q版小手（左手在身侧，右手握持特色武器）
  ctx.fillStyle = '#ffdfc4';
  ctx.beginPath();
  ctx.arc(54, 106, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 绘制武器（在右手侧显眼展示）
  drawWeapon(ctx, appearance.weapon, appearance.accentColor, outline);

  ctx.fillStyle = '#ffdfc4';
  ctx.beginPath();
  ctx.arc(108, 104, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 6. 大头 Q 版圆脸（1:1.5 Q萌头身比核心）
  ctx.fillStyle = '#ffe2c6';
  ctx.beginPath();
  ctx.arc(80, 60, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 刘海与头发底色
  ctx.fillStyle = appearance.headgear === 'boss_horns' ? '#2c1e1c' : '#2a2220';
  ctx.beginPath();
  ctx.arc(80, 54, 34, Math.PI * 1.05, Math.PI * 1.95);
  ctx.quadraticCurveTo(96, 48, 80, 52);
  ctx.quadraticCurveTo(64, 48, 46, 52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 7. 灵动 Q 萌大眼与腮红
  ctx.fillStyle = '#1b1412';
  ctx.beginPath();
  ctx.ellipse(70, 63, 4.6, 5.8, 0, 0, Math.PI * 2);
  ctx.ellipse(93, 63, 4.6, 5.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 眼睛高光
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(72, 60.5, 2, 0, Math.PI * 2);
  ctx.arc(95, 60.5, 2, 0, Math.PI * 2);
  ctx.fill();

  // 眉毛（BOSS 更凶，其余灵动）
  ctx.strokeStyle = '#241a16';
  ctx.lineWidth = 3;
  if (appearance.headgear === 'boss_horns') {
    ctx.beginPath();
    ctx.moveTo(62, 52);
    ctx.lineTo(76, 56);
    ctx.moveTo(101, 52);
    ctx.lineTo(87, 56);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(64, 53);
    ctx.quadraticCurveTo(70, 50, 75, 53);
    ctx.moveTo(88, 53);
    ctx.quadraticCurveTo(93, 50, 99, 53);
    ctx.stroke();
  }

  // 腮红与嘴巴（绿林盗贼则戴酷炫蒙面黑巾！）
  if (appearance.headgear === 'bandit_mask') {
    ctx.fillStyle = '#232028';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(49, 68);
    ctx.quadraticCurveTo(80, 74, 111, 68);
    ctx.quadraticCurveTo(105, 92, 80, 94);
    ctx.quadraticCurveTo(55, 92, 49, 68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(235, 110, 105, 0.42)';
    ctx.beginPath();
    ctx.ellipse(60, 72, 6, 3.6, 0, 0, Math.PI * 2);
    ctx.ellipse(101, 72, 6, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#6b3a2e';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    if (appearance.headgear === 'boss_horns') {
      ctx.arc(82, 80, 6, Math.PI * 1.15, Math.PI * 1.85);
    } else {
      ctx.arc(82, 73, 5.5, Math.PI * 0.12, Math.PI * 0.88);
    }
    ctx.stroke();
  }

  // 8. 特色头饰（区分职业、阵营、盗贼、黄巾与大 BOSS）
  drawHeadgear(ctx, appearance, outline);

  ctx.restore();
}

function drawHeadgear(
  ctx: CanvasRenderingContext2D,
  appearance: ChibiAppearance,
  outline: string,
): void {
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;

  switch (appearance.headgear) {
    case 'helmet': {
      // 武将战盔 + 红缨
      ctx.fillStyle = '#5c677d';
      ctx.beginPath();
      ctx.arc(80, 44, 34, Math.PI * 1.02, Math.PI * 1.98);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = appearance.accentColor;
      ctx.fillRect(74, 24, 12, 18);
      ctx.strokeRect(74, 24, 12, 18);
      // 顶部红缨
      ctx.fillStyle = '#c1121f';
      ctx.beginPath();
      ctx.moveTo(80, 22);
      ctx.quadraticCurveTo(64, 8, 50, 20);
      ctx.quadraticCurveTo(68, 22, 80, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'scholar': {
      // 谋士纶巾儒冠
      ctx.fillStyle = appearance.bodyColor;
      ctx.beginPath();
      roundedRectPath(ctx, 54, 18, 52, 24, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = appearance.accentColor;
      ctx.fillRect(56, 34, 48, 7);
      ctx.strokeRect(56, 34, 48, 7);
      break;
    }
    case 'taoist': {
      // 医仙道髻发簪
      ctx.fillStyle = '#2a2220';
      ctx.beginPath();
      ctx.arc(80, 23, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = appearance.accentColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(58, 23);
      ctx.lineTo(102, 23);
      ctx.stroke();
      break;
    }
    case 'bandit_mask': {
      // 绿林飞贼侠盗头巾与飘带
      ctx.fillStyle = appearance.capeColor;
      ctx.beginPath();
      roundedRectPath(ctx, 47, 30, 66, 15, 7);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(49, 38);
      ctx.lineTo(28, 48);
      ctx.lineTo(35, 32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'headband': {
      // 黄巾 / 草寇抹额头带
      ctx.fillStyle = appearance.accentColor;
      ctx.beginPath();
      roundedRectPath(ctx, 46, 34, 68, 13, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(48, 40);
      ctx.lineTo(28, 52);
      ctx.lineTo(36, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'straw_hat': {
      // 游侠斗笠
      ctx.fillStyle = '#d4a373';
      ctx.beginPath();
      ctx.moveTo(26, 42);
      ctx.quadraticCurveTo(80, 8, 134, 42);
      ctx.quadraticCurveTo(80, 48, 26, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = appearance.accentColor;
      ctx.fillRect(58, 30, 44, 6);
      break;
    }
    case 'boss_horns': {
      // 黑风大当家：双牛角鬼面战盔
      ctx.fillStyle = '#3a2420';
      ctx.beginPath();
      ctx.arc(80, 44, 35, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 鎏金弯角
      ctx.fillStyle = '#f4a261';
      ctx.beginPath();
      ctx.moveTo(52, 36);
      ctx.quadraticCurveTo(32, 16, 44, 8);
      ctx.quadraticCurveTo(50, 22, 62, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(108, 36);
      ctx.quadraticCurveTo(128, 16, 116, 8);
      ctx.quadraticCurveTo(110, 22, 98, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 额前玄女玉符红宝石
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.arc(80, 32, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'crown': {
      // 群雄奇士紫金冠
      ctx.fillStyle = appearance.accentColor;
      ctx.beginPath();
      ctx.moveTo(56, 38);
      ctx.lineTo(62, 18);
      ctx.lineTo(74, 28);
      ctx.lineTo(80, 14);
      ctx.lineTo(86, 28);
      ctx.lineTo(98, 18);
      ctx.lineTo(104, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
}

function drawWeapon(
  ctx: CanvasRenderingContext2D,
  weapon: ChibiAppearance['weapon'],
  accentColor: string,
  outline: string,
): void {
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;

  switch (weapon) {
    case 'spear':
    case 'halberd': {
      // 长枪 / 方天画戟
      ctx.strokeStyle = '#6f4e37';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(114, 142);
      ctx.lineTo(126, 28);
      ctx.stroke();

      ctx.strokeStyle = outline;
      ctx.lineWidth = 3.5;
      ctx.fillStyle = '#dbe4ee';
      ctx.beginPath();
      ctx.moveTo(126, 10);
      ctx.lineTo(136, 34);
      ctx.lineTo(126, 40);
      ctx.lineTo(118, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (weapon === 'halberd') {
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(136, 36, 10, -Math.PI * 0.4, Math.PI * 0.55);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'fan': {
      // 谋士羽扇
      ctx.fillStyle = '#f8f9fa';
      ctx.beginPath();
      ctx.moveTo(108, 104);
      ctx.arc(108, 104, 32, -Math.PI * 0.65, -Math.PI * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(108, 104);
      ctx.lineTo(124, 79);
      ctx.moveTo(108, 104);
      ctx.lineTo(134, 91);
      ctx.stroke();
      break;
    }
    case 'gourd': {
      // 医仙药葫芦
      ctx.fillStyle = '#e09f3e';
      ctx.beginPath();
      ctx.arc(124, 114, 13, 0, Math.PI * 2);
      ctx.arc(124, 96, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b8332a';
      ctx.fillRect(114, 101, 20, 5);
      break;
    }
    case 'daggers': {
      // 盗贼/游侠双匕首
      ctx.fillStyle = '#ced4da';
      ctx.beginPath();
      ctx.moveTo(112, 100);
      ctx.lineTo(142, 82);
      ctx.lineTo(130, 106);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(48, 102);
      ctx.lineTo(20, 88);
      ctx.lineTo(32, 110);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'blade': {
      // 环首大刀
      ctx.fillStyle = '#ced4da';
      ctx.beginPath();
      ctx.moveTo(110, 104);
      ctx.quadraticCurveTo(132, 74, 138, 52);
      ctx.lineTo(124, 56);
      ctx.quadraticCurveTo(116, 78, 104, 98);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'staff': {
      // 道门法杖
      ctx.strokeStyle = '#5e4028';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(116, 140);
      ctx.lineTo(124, 38);
      ctx.stroke();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3.5;
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(124, 34, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
}

const avatarCache = new Map<string, string>();

/** 为 React UI 生成并缓存 2x 高分 Q 版头像 DataURL（零反复绘制开销） */
export function getChibiAvatarDataUrl(appearance: ChibiAppearance): string {
  const key = `${appearance.textureKey}_${appearance.bodyColor}_${appearance.headgear}_${appearance.weapon}`;
  const cached = avatarCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  drawChibiToCanvas(canvas, appearance, 'right');
  const dataUrl = canvas.toDataURL('image/png');
  avatarCache.set(key, dataUrl);
  return dataUrl;
}
