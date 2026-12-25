import type { SkillVfxId } from '@sanguo/core';
import { useEffect, useState } from 'react';

const MUTE_STORAGE_KEY = 'sanguo_ol_sound_muted_v1';

/**
 * 轻量零外链 Web Audio 古风武侠音效合成器：
 * 无需外部音频素材与网络加载，按五声音阶与打击瞬态实时合成清脆战斗反馈音。
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean;
  private listeners = new Set<(muted: boolean) => void>();

  constructor() {
    this.muted = this.readInitialMute();
  }

  private readInitialMute(): boolean {
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      // 无痕模式或存储受限时忽略持久化失败
    }
    this.listeners.forEach((fn) => fn(this.muted));
    if (!this.muted) {
      this.playUiClick();
    }
    return this.muted;
  }

  public subscribe(listener: (muted: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    volume: number,
    delay = 0,
    q = 1.2,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(Math.max(60, freqStart), now);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), now + duration);
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.018, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public playUiClick(): void {
    this.playTone(620, 440, 0.055, 'triangle', 0.07);
  }

  public playSkillVfx(vfx: SkillVfxId): void {
    switch (vfx) {
      case 'slash':
        this.playNoise(0.11, 'bandpass', 2400, 680, 0.16, 0, 1.8);
        this.playTone(540, 210, 0.09, 'sawtooth', 0.07);
        break;
      case 'twin_strike':
        this.playNoise(0.09, 'bandpass', 2800, 900, 0.15, 0, 2.0);
        this.playTone(660, 280, 0.08, 'triangle', 0.08, 0);
        this.playNoise(0.1, 'bandpass', 3100, 820, 0.16, 0.1, 2.0);
        this.playTone(760, 300, 0.09, 'triangle', 0.09, 0.1);
        break;
      case 'blood_sacrifice':
        this.playTone(130, 320, 0.16, 'sawtooth', 0.12, 0);
        this.playTone(220, 58, 0.28, 'sawtooth', 0.16, 0.1);
        this.playNoise(0.24, 'lowpass', 1600, 260, 0.2, 0.1, 0.9);
        break;
      case 'fire_storm':
      case 'boss_inferno':
        this.playNoise(0.38, 'lowpass', 1400, 320, 0.22, 0, 0.8);
        this.playTone(180, 85, 0.32, 'sawtooth', 0.09, 0.03);
        break;
      case 'thunder_stun':
      case 'boss_cleave':
        this.playTone(160, 42, 0.26, 'sine', 0.22, 0);
        this.playNoise(0.18, 'lowpass', 950, 180, 0.2, 0, 0.8);
        break;
      case 'silence_seal':
        this.playTone(1046, 784, 0.18, 'sine', 0.11, 0);
        this.playTone(784, 523, 0.22, 'triangle', 0.09, 0.08);
        break;
      case 'earth_prison':
        this.playTone(880, 660, 0.12, 'square', 0.06, 0);
        this.playTone(587, 440, 0.16, 'triangle', 0.1, 0.07);
        this.playNoise(0.14, 'bandpass', 2200, 1100, 0.14, 0.04, 3.0);
        break;
      case 'heal_light':
      case 'heal_wave':
        this.playHeal();
        break;
      case 'shield_aura':
        this.playTone(392, 523, 0.22, 'triangle', 0.1, 0);
        this.playTone(587, 784, 0.26, 'sine', 0.09, 0.08);
        break;
      case 'capture_seal':
        this.playTone(523, 784, 0.16, 'sine', 0.09, 0);
        this.playTone(659, 988, 0.18, 'triangle', 0.08, 0.09);
        break;
      default:
        break;
    }
  }

  public playHit(heavy = false): void {
    if (heavy) {
      this.playTone(155, 44, 0.2, 'sine', 0.22);
      this.playTone(320, 95, 0.14, 'sawtooth', 0.1);
      this.playNoise(0.14, 'bandpass', 1800, 420, 0.18, 0, 1.1);
    } else {
      this.playTone(190, 65, 0.11, 'sine', 0.16);
      this.playNoise(0.08, 'bandpass', 1600, 520, 0.12, 0, 1.4);
    }
  }

  public playHeal(): void {
    // 五声音阶（C5-E5-G5-A5）柔和古筝拨弦感
    const notes = [523.25, 659.25, 783.99, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.005, 0.2, 'sine', 0.085, idx * 0.055);
    });
  }

  public playDefend(): void {
    this.playTone(330, 440, 0.14, 'triangle', 0.1);
    this.playNoise(0.09, 'bandpass', 1800, 1200, 0.08, 0, 2.5);
  }

  public playBossCharge(): void {
    // 低沉战鼓两连敲 + 上行警示号音
    this.playTone(110, 52, 0.18, 'sine', 0.22, 0);
    this.playTone(110, 48, 0.22, 'sine', 0.24, 0.15);
    this.playTone(220, 330, 0.3, 'sawtooth', 0.08, 0.12);
  }

  public playBossInterrupt(): void {
    // 破招打断清脆锣鸣 + 碎裂上扬音
    this.playNoise(0.16, 'highpass', 1600, 650, 0.18, 0, 1.2);
    this.playTone(587.33, 880, 0.16, 'triangle', 0.14, 0);
    this.playTone(880, 1174.66, 0.24, 'sine', 0.14, 0.07);
    this.playTone(1174.66, 1567.98, 0.28, 'sine', 0.1, 0.14);
  }

  public playCapture(success: boolean): void {
    if (success) {
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((f, i) => this.playTone(f, f, 0.28, 'triangle', 0.11, i * 0.07));
    } else {
      this.playTone(360, 210, 0.18, 'sawtooth', 0.09, 0);
    }
  }

  public playBattleOutcome(victory: boolean): void {
    if (victory) {
      const fanfare = [523.25, 659.25, 783.99, 1046.5];
      fanfare.forEach((f, i) => {
        this.playTone(f, f, i === fanfare.length - 1 ? 0.42 : 0.16, 'triangle', 0.12, i * 0.1);
      });
    } else {
      const notes = [392, 349.23, 293.66, 220];
      notes.forEach((f, i) => {
        this.playTone(f, f * 0.98, 0.26, 'sine', 0.1, i * 0.12);
      });
    }
  }
}

export const soundEngine = new SoundEngine();

/** React 订阅全局静音状态的轻量 Hook */
export function useSoundMuted(): [boolean, () => void] {
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  useEffect(() => soundEngine.subscribe(setMuted), []);
  return [muted, () => soundEngine.toggleMute()];
}
