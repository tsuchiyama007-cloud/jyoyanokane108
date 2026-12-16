/**
 * 記録の送信（GAME_SPEC 13.3「通信断・送信失敗時はローカル記録を保持し、後で再送」）。
 * - 送る記録は、まず端末に保存（送信待ち）してから送る
 * - 送れなかった（電波がない・サーバーが止まっている）ものは残しておき、あとで再送する
 * - 同じ記録を2回送っても、サーバーは1回分として扱う（submissionId）
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { ENGINE } from '../game/config';
import type { GameResult } from '../game/GameEngine';
import { SUBMISSION_FORMAT, type GameMode, type Submission } from '../game/verify';
import { NetworkError, submitScore } from './api';
import { APP_VERSION, isOnlineConfigured } from './config';
import { getIdentity } from './identity';

const KEY = 'joya108.pending';
const MAX_PENDING = 30;
/** サーバーのエラーが続いた記録は、この回数で諦める（1件のせいで後ろの記録が送れなくなるのを防ぐ） */
const MAX_SERVER_ERRORS = 5;

type Pending = Submission & { serverErrors?: number };

export type SendStatus =
  | { state: 'pending' }
  | { state: 'sending' }
  | { state: 'sent'; rank: { board: string; rank: number; total: number } | null }
  | { state: 'rejected'; reason: string }
  | { state: 'off'; why: 'unconfigured' | 'disabled' };

export interface PlayRecord {
  result: GameResult;
  mode: GameMode;
  challengeId: string | null;
  seed: number;
  inputs: number[];
  pauseCount: number;
  pausedMs: number;
}

/** 送れなかった理由を画面向けの言葉にする */
export function reasonText(reason: string): string {
  switch (reason) {
    case 'daily_limit':
      return '今日のデイリーチャレンジは3回まで送信済みです';
    case 'old_version':
      return 'アプリが古いため送れませんでした。アプリを更新してください';
    case 'bad_challenge':
      return 'デイリーチャレンジの受付期間を過ぎていました';
    case 'mismatch':
    case 'impossible':
    case 'too_fast_input':
      return '記録を確認できなかったため、ランキングには入りません';
    default:
      return '送信できませんでした';
  }
}

class Service {
  private statuses = new Map<string, SendStatus>();
  private listeners = new Set<() => void>();
  private flushing: Promise<void> | null = null;
  pendingCount = 0;

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  status(id: string): SendStatus | undefined {
    return this.statuses.get(id);
  }

  private set(id: string, s: SendStatus) {
    this.statuses.set(id, s);
    this.listeners.forEach((fn) => fn());
  }

  private async load(): Promise<Pending[]> {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  private async save(list: Pending[]) {
    this.pendingCount = list.length;
    await AsyncStorage.setItem(KEY, JSON.stringify(list.slice(-MAX_PENDING))).catch(() => {});
    this.listeners.forEach((fn) => fn());
  }

  /** 1プレイの記録を送信待ちに入れて、送る。戻り値は記録のID（送信状態を見るため） */
  async submit(rec: PlayRecord, enabled: boolean): Promise<string> {
    const submissionId = Crypto.randomUUID().toLowerCase();
    if (!isOnlineConfigured()) {
      this.set(submissionId, { state: 'off', why: 'unconfigured' });
      return submissionId;
    }
    if (!enabled) {
      this.set(submissionId, { state: 'off', why: 'disabled' });
      return submissionId;
    }
    const id = await getIdentity();
    const r = rec.result;
    const sub: Submission = {
      format: SUBMISSION_FORMAT,
      engineVersion: ENGINE.version,
      submissionId,
      playerId: id.playerId,
      secret: id.secret,
      mode: rec.mode,
      challengeId: rec.challengeId,
      seed: rec.seed,
      inputs: rec.inputs,
      claimed: { score: r.score, hits: r.hits, perfect: r.perfect, good: r.good, miss: r.miss, maxCombo: r.maxCombo, cleared: r.cleared, clearTimeMs: r.clearTimeMs },
      pauseCount: rec.pauseCount,
      pausedMs: Math.round(rec.pausedMs),
      appVersion: APP_VERSION,
      playedAt: new Date().toISOString(),
    };
    const list = await this.load();
    list.push(sub);
    await this.save(list);
    this.set(submissionId, { state: 'pending' });
    this.flush();
    return submissionId;
  }

  /** 送信待ちを順に送る（同時に2回は走らない） */
  flush(): Promise<void> {
    if (!isOnlineConfigured()) return Promise.resolve();
    if (!this.flushing) {
      this.flushing = this.doFlush().finally(() => {
        this.flushing = null;
      });
    }
    return this.flushing;
  }

  private async doFlush() {
    let list = await this.load();
    this.pendingCount = list.length;
    while (list.length > 0) {
      const sub = list[0];
      this.set(sub.submissionId, { state: 'sending' });
      let res: { status: number; data: any };
      try {
        const { serverErrors: _ignored, ...body } = sub;
        res = await submitScore(body);
      } catch (e) {
        if (e instanceof NetworkError) this.set(sub.submissionId, { state: 'pending' });
        break; // 電波がない：あとで再送
      }
      const reason = String(res.data?.reason ?? `status_${res.status}`);
      if (res.status === 200 && res.data?.ok) {
        this.set(sub.submissionId, { state: 'sent', rank: res.data.rank ?? null });
      } else if ([400, 403, 409, 422].includes(res.status) || reason === 'daily_limit') {
        this.set(sub.submissionId, { state: 'rejected', reason }); // 送り直しても通らないので捨てる
      } else {
        // 混雑・サーバーの不調：あとで再送。何度も続くときは諦める
        const errors = (sub.serverErrors ?? 0) + 1;
        if (errors < MAX_SERVER_ERRORS) {
          list[0] = { ...sub, serverErrors: errors };
          await this.save(list);
          this.set(sub.submissionId, { state: 'pending' });
          break;
        }
        this.set(sub.submissionId, { state: 'rejected', reason: 'server_error' });
      }
      list = list.slice(1);
      await this.save(list);
    }
    this.pendingCount = list.length;
    this.listeners.forEach((fn) => fn());
  }

  /** 送信待ちを捨てる（データ削除のとき） */
  async clearPending() {
    await this.save([]);
  }
}

export const online = new Service();
