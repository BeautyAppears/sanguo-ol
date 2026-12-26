import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

/**
 * 将纯白底 Q 版角色原图高质量转换为 512x512 透明背景 PNG：
 * 1. 四边 Flood-Fill 去除所有与外围连通的近白背景（绝不误伤人物内部白衣/眼白）
 * 2. 精准识别并清除人物手肘、武器与披风间围合的纯白背景孔洞
 * 3. 1px 边缘抗锯齿去白边（defringe），确保在深色夜战背景中轮廓干净利落
 * 4. 自动裁切紧凑包围盒、水平居中并统一脚底基线对齐
 */
async function processOneImage(inputPath, outputPath, targetSize = 512) {
  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  const total = width * height;
  const buf = new Uint8Array(data);
  const bgMask = new Uint8Array(total); // 1 表示确认透明背景

  const isNearWhite = (idx, minVal = 230, maxSpread = 24) => {
    const o = idx * 4;
    const r = buf[o];
    const g = buf[o + 1];
    const b = buf[o + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return min >= minVal && max - min <= maxSpread;
  };

  // 步骤 1：从图像四条边界 BFS 泛洪标记所有外部纯白背景
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const pushSeed = (x, y) => {
    const idx = y * width + x;
    if (!bgMask[idx] && isNearWhite(idx, 224, 28)) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x += 1) {
    pushSeed(x, 0);
    pushSeed(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    pushSeed(0, y);
    pushSeed(width - 1, y);
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % width;
    const cy = (curr - cx) / width;

    if (cx > 0) {
      const n = curr - 1;
      if (!bgMask[n] && isNearWhite(n, 228, 26)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cx + 1 < width) {
      const n = curr + 1;
      if (!bgMask[n] && isNearWhite(n, 228, 26)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy > 0) {
      const n = curr - width;
      if (!bgMask[n] && isNearWhite(n, 228, 26)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy + 1 < height) {
      const n = curr + width;
      if (!bgMask[n] && isNearWhite(n, 228, 26)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // 步骤 2：检测并清除角色手臂/武器/披风围成的封闭纯白背景空洞
  // 纯白背景洞内部含有成片 #FCFCFC~#FFFFFF 背景核，而角色眼白/衣领带暖色调与阴影渐变，几乎不含大面积纯白核
  const visitedHole = new Uint8Array(total);
  const compQueue = new Int32Array(total);

  for (let i = 0; i < total; i += 1) {
    if (bgMask[i] || visitedHole[i]) continue;
    if (!isNearWhite(i, 251, 6)) continue;

    let qh = 0;
    let qt = 0;
    visitedHole[i] = 1;
    compQueue[qt++] = i;
    let pureWhiteCount = 0;

    while (qh < qt) {
      const curr = compQueue[qh++];
      const o = curr * 4;
      if (buf[o] >= 251 && buf[o + 1] >= 251 && buf[o + 2] >= 251) {
        pureWhiteCount += 1;
      }
      const cx = curr % width;
      const cy = (curr - cx) / width;
      const neighbors = [
        cx > 0 ? curr - 1 : -1,
        cx + 1 < width ? curr + 1 : -1,
        cy > 0 ? curr - width : -1,
        cy + 1 < height ? curr + width : -1,
      ];
      for (const n of neighbors) {
        if (n < 0 || bgMask[n] || visitedHole[n]) continue;
        if (isNearWhite(n, 226, 26)) {
          visitedHole[n] = 1;
          compQueue[qt++] = n;
        }
      }
    }

    const pureRatio = pureWhiteCount / Math.max(1, qt);
    // 命中成片纯白背景核即可安全清除（同时避免触碰极小的高光点/眼白点）
    if (pureWhiteCount >= 90 && pureRatio >= 0.42) {
      for (let k = 0; k < qt; k += 1) {
        bgMask[compQueue[k]] = 1;
      }
    }
  }

  // 步骤 3：应用透明通道并对 1px 外缘做平滑去白边抗锯齿
  for (let i = 0; i < total; i += 1) {
    if (bgMask[i]) {
      buf[i * 4 + 3] = 0;
    }
  }

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const idx = y * width + x;
      if (bgMask[idx]) continue;
      const touchesBg =
        bgMask[idx - 1] || bgMask[idx + 1] || bgMask[idx - width] || bgMask[idx + width];
      if (!touchesBg) continue;

      const o = idx * 4;
      const r = buf[o];
      const g = buf[o + 1];
      const b = buf[o + 2];
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      const spread = Math.max(r, g, b) - Math.min(r, g, b);

      // 紧邻透明背景的高亮无色像素是 JPG 抗锯齿混入的白边，按亮度压低 Alpha 并轻微压暗去白晕
      if (lum > 185 && spread < 28) {
        const factor = Math.max(0, Math.min(1, (245 - lum) / 60));
        buf[o + 3] = Math.round(255 * factor);
        buf[o] = Math.round(r * 0.72);
        buf[o + 1] = Math.round(g * 0.72);
        buf[o + 2] = Math.round(b * 0.72);
      }
    }
  }

  // 步骤 4：计算有效前景包围盒
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const a = buf[(y * width + x) * 4 + 3];
      if (a > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const cropW = Math.max(1, maxX - minX + 1);
  const cropH = Math.max(1, maxY - minY + 1);

  // 缩放到目标画布内（留上下左右舒展边距，脚底固定对齐于 94% 高度线）
  const maxInnerW = Math.round(targetSize * 0.9);
  const maxInnerH = Math.round(targetSize * 0.88);
  const scale = Math.min(maxInnerW / cropW, maxInnerH / cropH);
  const resizedW = Math.max(1, Math.round(cropW * scale));
  const resizedH = Math.max(1, Math.round(cropH * scale));

  const croppedResized = await sharp(buf, { raw: { width, height, channels: 4 } })
    .extract({ left: minX, top: minY, width: cropW, height: cropH })
    .resize(resizedW, resizedH, { kernel: 'lanczos3' })
    .png()
    .toBuffer();

  const left = Math.round((targetSize - resizedW) / 2);
  const bottomLine = Math.round(targetSize * 0.94);
  const top = Math.max(4, bottomLine - resizedH);

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  const isWebp = outputPath.toLowerCase().endsWith('.webp');
  const pipeline = sharp({
    create: {
      width: targetSize,
      height: targetSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  }).composite([{ input: croppedResized, left, top }]);

  if (isWebp) {
    // 512x512 全真彩 32-bit 透明 WebP：无 256 色抖动、支持 WebGL 2 的幂次硬件 Mipmap 且体积极小
    await pipeline.webp({ quality: 92, alphaQuality: 100, effort: 4 }).toFile(outputPath);
  } else {
    await pipeline.png({ compressionLevel: 9, palette: false }).toFile(outputPath);
  }

  return { inputPath, outputPath, cropW, cropH, resizedW, resizedH };
}

/**
 * 核心透明抠图管线：四边 BFS 泛洪去纯白底 + 封闭白洞清除 + 1px 去白边抗锯齿，
 * 返回 RGBA 像素缓冲与前景包围盒 + 底部脚掌水平质心（供多帧精灵表精准脚底对齐）。
 */
async function cutoutWhiteBg(inputBuffer) {
  const { data, info } = await sharp(inputBuffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  const total = width * height;
  const buf = new Uint8Array(data);
  const bgMask = new Uint8Array(total);

  const isNearWhite = (idx, minVal = 230, maxSpread = 24) => {
    const o = idx * 4;
    const r = buf[o];
    const g = buf[o + 1];
    const b = buf[o + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return min >= minVal && max - min <= maxSpread;
  };

  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const pushSeed = (x, y) => {
    const idx = y * width + x;
    if (!bgMask[idx] && isNearWhite(idx, 224, 28)) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x += 1) {
    pushSeed(x, 0);
    pushSeed(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    pushSeed(0, y);
    pushSeed(width - 1, y);
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % width;
    const cy = (curr - cx) / width;

    if (cx > 0) {
      const n = curr - 1;
      if (!bgMask[n] && isNearWhite(n, 228, 26)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cx + 1 < width) {
      const n = curr + 1;
      if (!bgMask[n] && isNearWhite(n, 228, 26)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy > 0) {
      const n = curr - width;
      if (!bgMask[n] && isNearWhite(n, 228, 26)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy + 1 < height) {
      const n = curr + width;
      if (!bgMask[n] && isNearWhite(n, 228, 26)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  const visitedHole = new Uint8Array(total);
  const compQueue = new Int32Array(total);
  for (let i = 0; i < total; i += 1) {
    if (bgMask[i] || visitedHole[i]) continue;
    if (!isNearWhite(i, 251, 6)) continue;

    let qh = 0;
    let qt = 0;
    visitedHole[i] = 1;
    compQueue[qt++] = i;
    let pureWhiteCount = 0;

    while (qh < qt) {
      const curr = compQueue[qh++];
      const o = curr * 4;
      if (buf[o] >= 251 && buf[o + 1] >= 251 && buf[o + 2] >= 251) {
        pureWhiteCount += 1;
      }
      const cx = curr % width;
      const cy = (curr - cx) / width;
      const neighbors = [
        cx > 0 ? curr - 1 : -1,
        cx + 1 < width ? curr + 1 : -1,
        cy > 0 ? curr - width : -1,
        cy + 1 < height ? curr + width : -1,
      ];
      for (const n of neighbors) {
        if (n < 0 || bgMask[n] || visitedHole[n]) continue;
        if (isNearWhite(n, 226, 26)) {
          visitedHole[n] = 1;
          compQueue[qt++] = n;
        }
      }
    }

    const pureRatio = pureWhiteCount / Math.max(1, qt);
    if (pureWhiteCount >= 90 && pureRatio >= 0.42) {
      for (let k = 0; k < qt; k += 1) {
        bgMask[compQueue[k]] = 1;
      }
    }
  }

  for (let i = 0; i < total; i += 1) {
    if (bgMask[i]) buf[i * 4 + 3] = 0;
  }

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const idx = y * width + x;
      if (bgMask[idx]) continue;
      const touchesBg =
        bgMask[idx - 1] || bgMask[idx + 1] || bgMask[idx - width] || bgMask[idx + width];
      if (!touchesBg) continue;

      const o = idx * 4;
      const r = buf[o];
      const g = buf[o + 1];
      const b = buf[o + 2];
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      const spread = Math.max(r, g, b) - Math.min(r, g, b);

      if (lum > 185 && spread < 28) {
        const factor = Math.max(0, Math.min(1, (245 - lum) / 60));
        buf[o + 3] = Math.round(255 * factor);
        buf[o] = Math.round(r * 0.72);
        buf[o + 1] = Math.round(g * 0.72);
        buf[o + 2] = Math.round(b * 0.72);
      }
    }
  }

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (buf[(y * width + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // 计算底部 16% 脚掌区域水平重心，确保多帧动画播放时双脚稳稳钉在地面不左右漂移
  const footStartY = Math.max(minY, maxY - Math.round((maxY - minY + 1) * 0.16));
  let footSumX = 0;
  let footCount = 0;
  for (let y = footStartY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      if (buf[(y * width + x) * 4 + 3] > 40) {
        footSumX += x - minX;
        footCount += 1;
      }
    }
  }
  const footCenterX = footCount > 0 ? footSumX / footCount : (maxX - minX + 1) / 2;

  return {
    buf,
    width,
    height,
    minX,
    minY,
    cropW: Math.max(1, maxX - minX + 1),
    cropH: Math.max(1, maxY - minY + 1),
    footCenterX,
  };
}

/** 将 2x2 网格的 4 帧同角色序列图统一公共缩放并按脚掌中轴+底线对齐，拼成横排 4 帧透明 WebP 精灵表 */
async function processSpriteSheet2x2(inputFile, outputFile, frameSize = 512) {
  const meta = await sharp(inputFile).metadata();
  const w = meta.width ?? 2048;
  const h = meta.height ?? 2048;
  const halfW = Math.floor(w / 2);
  const halfH = Math.floor(h / 2);
  const quads = [
    { left: 0, top: 0, width: halfW, height: halfH },
    { left: halfW, top: 0, width: w - halfW, height: halfH },
    { left: 0, top: halfH, width: halfW, height: h - halfH },
    { left: halfW, top: halfH, width: w - halfW, height: h - halfH },
  ];

  const frames = [];
  for (const q of quads) {
    const qBuf = await sharp(inputFile).extract(q).png().toBuffer();
    frames.push(await cutoutWhiteBg(qBuf));
  }

  // 所有帧共享同一个统一缩放比，彻底杜绝角色呼吸帧之间忽大忽小
  const maxCropW = Math.max(...frames.map((f) => f.cropW));
  const maxCropH = Math.max(...frames.map((f) => f.cropH));
  const maxInnerW = Math.round(frameSize * 0.9);
  const maxInnerH = Math.round(frameSize * 0.88);
  const sharedScale = Math.min(maxInnerW / maxCropW, maxInnerH / maxCropH);

  const composites = [];
  const bottomLine = Math.round(frameSize * 0.94);

  for (let i = 0; i < frames.length; i += 1) {
    const f = frames[i];
    const resizedW = Math.max(1, Math.round(f.cropW * sharedScale));
    const resizedH = Math.max(1, Math.round(f.cropH * sharedScale));
    const scaledFootX = f.footCenterX * sharedScale;
    const framePng = await sharp(f.buf, { raw: { width: f.width, height: f.height, channels: 4 } })
      .extract({ left: f.minX, top: f.minY, width: f.cropW, height: f.cropH })
      .resize(resizedW, resizedH, { kernel: 'lanczos3' })
      .png()
      .toBuffer();

    const rawLeft = Math.round(frameSize / 2 - scaledFootX);
    const clampedLeft = Math.max(4, Math.min(frameSize - resizedW - 4, rawLeft));
    const top = Math.max(4, bottomLine - resizedH);
    composites.push({
      input: framePng,
      left: i * frameSize + clampedLeft,
      top,
    });
  }

  await fs.mkdir(path.dirname(outputFile), { recursive: true });
  await sharp({
    create: {
      width: frameSize * frames.length,
      height: frameSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .webp({ quality: 90, alphaQuality: 100, effort: 4 })
    .toFile(outputFile);

  return { width: frameSize * frames.length, height: frameSize, sharedScale };
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--spritesheet2x2' && args.length >= 3) {
    const [, inputFile, outputFile] = args;
    const res = await processSpriteSheet2x2(inputFile, outputFile, 512);
    console.log(`✓ [spritesheet] ${outputFile} (${res.width}x${res.height})`);
    return;
  }
  if (args[0] === '--grid2x2' && args.length >= 4) {
    const [, inputFile, outDir, namesCsv] = args;
    const names = namesCsv.split(',').map((s) => s.trim());
    if (names.length !== 4) {
      console.error('--grid2x2 需要以逗号提供 4 个象限输出名: tl,tr,bl,br');
      process.exit(1);
    }
    const meta = await sharp(inputFile).metadata();
    const w = meta.width ?? 2048;
    const h = meta.height ?? 2048;
    const halfW = Math.floor(w / 2);
    const halfH = Math.floor(h / 2);
    const quads = [
      { left: 0, top: 0, width: halfW, height: halfH, name: names[0] },
      { left: halfW, top: 0, width: w - halfW, height: halfH, name: names[1] },
      { left: 0, top: halfH, width: halfW, height: h - halfH, name: names[2] },
      { left: halfW, top: halfH, width: w - halfW, height: h - halfH, name: names[3] },
    ];
    await fs.mkdir(outDir, { recursive: true });
    for (const q of quads) {
      const tmpPath = `/tmp/opencode/chibi-previews/_quad_${q.name}.png`;
      await fs.mkdir(path.dirname(tmpPath), { recursive: true });
      await sharp(inputFile)
        .extract({ left: q.left, top: q.top, width: q.width, height: q.height })
        .png()
        .toFile(tmpPath);
      const res = await processOneImage(tmpPath, path.join(outDir, `${q.name}.webp`));
      console.log(`✓ [grid] ${q.name}.webp (${res.resizedW}x${res.resizedH})`);
    }
    return;
  }

  if (args.length < 2) {
    console.error('用法: node scripts/process-chibi.mjs <输入目录或文件> <输出目录或文件>');
    process.exit(1);
  }

  const [inArg, outArg] = args;
  const stat = await fs.stat(inArg);
  if (stat.isDirectory()) {
    const entries = await fs.readdir(inArg);
    const images = entries.filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f));
    for (const file of images) {
      const base = path.parse(file).name;
      const res = await processOneImage(path.join(inArg, file), path.join(outArg, `${base}.webp`));
      console.log(`✓ ${base}.webp (${res.resizedW}x${res.resizedH})`);
    }
  } else {
    const res = await processOneImage(inArg, outArg);
    console.log(`✓ ${path.basename(outArg)} (${res.resizedW}x${res.resizedH})`);
  }
}

await main();
