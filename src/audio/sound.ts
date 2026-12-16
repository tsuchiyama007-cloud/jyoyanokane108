/**
 * 効果音（GAME_SPEC 15.1）。音はプログラムで作った WAV（assets/sounds/、作り方は ART_ASSET_LIST.md）。
 * 音が出せなくてもゲームは止めない（GAME_SPEC 17「音声再生失敗：ゲーム進行を止めない」）。
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import type { SoundId } from '../game/GameEngine';

const SOURCES: Record<SoundId, number> = {
  strike: require('../../assets/sounds/strike.wav'),
  perfect: require('../../assets/sounds/perfect.wav'),
  good: require('../../assets/sounds/good.wav'),
  miss: require('../../assets/sounds/miss.wav'),
  event: require('../../assets/sounds/event.wav'),
  warn: require('../../assets/sounds/warn.wav'),
  boss: require('../../assets/sounds/boss.wav'),
  clear: require('../../assets/sounds/clear.wav'),
  explode: require('../../assets/sounds/explode.wav'),
  revive: require('../../assets/sounds/revive.wav'),
  bonus: require('../../assets/sounds/bonus.wav'),
};

/** 連続して鳴る音は、同時に重ねられるよう複数用意する */
const POOL: Partial<Record<SoundId, number>> = { strike: 3, perfect: 2, good: 2, miss: 2 };

class SoundManager {
  private players = new Map<SoundId, AudioPlayer[]>();
  private next = new Map<SoundId, number>();
  private ready = false;
  private failed = false;
  volume = 0.7;

  /** 最初のタップのあとに呼ぶ（ブラウザ・iPhone はユーザー操作の後でないと音が出ないため） */
  init(): void {
    if (this.ready || this.failed) return;
    try {
      // iPhone のマナーモードでは鳴らさない。ほかのアプリの音楽は止めない
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
      for (const id of Object.keys(SOURCES) as SoundId[]) {
        const n = POOL[id] ?? 1;
        this.players.set(id, Array.from({ length: n }, () => createAudioPlayer(SOURCES[id])));
      }
      this.ready = true;
    } catch {
      this.failed = true;
    }
  }

  play(id: SoundId): void {
    if (this.volume <= 0) return;
    if (!this.ready) this.init();
    const list = this.players.get(id);
    if (!list || list.length === 0) return;
    const i = (this.next.get(id) ?? 0) % list.length;
    this.next.set(id, i + 1);
    const p = list[i];
    try {
      p.volume = this.volume * (id === 'strike' ? 0.9 : 0.7);
      p.seekTo(0).catch(() => {});
      p.play();
    } catch {
      // 鳴らせなくても続ける
    }
  }
}

export const sound = new SoundManager();
