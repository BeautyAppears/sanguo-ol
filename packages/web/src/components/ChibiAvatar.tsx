import type { ChibiAppearance } from '@sanguo/core';
import { useMemo } from 'react';
import { getChibiAssetUrl } from '../game/chibiAssets.js';
import { getChibiAvatarDataUrl } from '../game/chibiRenderer.js';

interface ChibiAvatarProps {
  appearance: ChibiAppearance;
  size?: number;
  className?: string;
}

/** 优先加载高清透明 Q 版立绘 PNG，未配置时回退至缓存的高分 Canvas 头像 */
export function ChibiAvatar({ appearance, size = 56, className = '' }: ChibiAvatarProps) {
  const hdUrl = getChibiAssetUrl(appearance.textureKey);
  const src = useMemo(
    () => hdUrl ?? getChibiAvatarDataUrl(appearance),
    [hdUrl, appearance],
  );

  return (
    <img
      src={src}
      alt={appearance.textureKey}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`shrink-0 select-none object-contain ${className}`}
      draggable={false}
    />
  );
}
