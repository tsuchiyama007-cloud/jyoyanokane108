// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/**
 * ゲーム本体（状態・打鐘・判定・イベント・緊急チャレンジ・終了判定）。画面からは独立している。
 *
 * 使い方（画面側）：
 *   const engine = new GameEngine({ seed });
 *   毎フレーム engine.update(経過ミリ秒)   ← 一時停止中は呼ばない（時間が進まない）
 *   タップされたら engine.tap(x, y)       ← 座標は FIELD の論理座標
 *   描くときは engine.view()、効果音は engine.takeSounds() を読む
 */
import { BOSS, DIFFICULTY, EMERGENCY, ENGINE, EVENT_SCHEDULE, FIELD, INTRO_MS, JUDGE, POINTS, TARGET_HITS, TEMPO } from './config.ts';
import { BossEvent } from './events/boss.ts';
import { createEvent } from './events/catalog.ts';
import { EVENT_DEFINITIONS, canCoexist } from './events/definitions.ts';
import { EventDirector, phaseForNextHit, phaseRules, type Phase } from './events/EventDirector.ts';
import { dist } from './events/helpers.ts';
import { GameEvent, inInterval } from './events/GameEvent.ts';
import type { BellControl, EventContext, EventDefinition, EventId, EventVisual } from './events/types.ts';
import { createRng, mixSeed, type Rng } from './rng.ts';
import { applyJudgement, clampGauge, createScoreState, judgeTiming, type Judgement, type ScoreState } from './scoring.ts';

export type GameStatus = 'intro' | 'playing' | 'emergency' | 'cleared' | 'gameover';

export type SoundId = 'strike' | 'perfect' | 'good' | 'miss' | 'event' | 'warn' | 'boss' | 'clear' | 'explode' | 'revive' | 'bonus';

export type PopupKind = 'PERFECT' | 'GOOD' | 'MISS' | 'bonus' | 'event-ok' | 'event-ng' | 'info';
export interface Popup {
  id: number;
  kind: PopupKind;
  text: string;
  sub?: string;
  at: number;
  x: number;
  y: number;
}

export interface EventLogEntry {
  id: EventId;
  name: string;
  startedAtHits: number;
  result: 'success' | 'partial' | 'fail' | 'interrupted';
}

export interface GameResult {
  cleared: boolean;
  score: number;
  hits: number;
  perfect: number;
  good: number;
  miss: number;
  maxCombo: number;
  /** クリアまでの時間（ミリ秒、一時停止中を除く）。ゲームオーバーなら null */
  clearTimeMs: number | null;
  playTimeMs: number;
  events: EventLogEntry[];
  /** 煩悩ゲージが100%になったか */
  reachedFullGauge: boolean;
  emergency: 'none' | 'success' | 'fail';
  /** ボスの成功段階数（ボスが出なければ null） */
  bossStages: number | null;
}

export interface GameEngineOptions {
  seed: number;
  /** 打鐘間隔（テスト用に変えられる） */
  intervalMs?: number;
  /** プレイヤーの調子による難易度の微調整（デイリーチャレンジでは false） */
  adaptive?: boolean;
  /**
   * イベントの予定表（デイリーチャレンジ用）。指定すると抽選せず、この順番でイベントを出す。
   * 全員が同じ順番・同じ中身のイベントに挑戦できる（GAME_SPEC 13.2）
   */
  plan?: PlanEntry[];
}

/** イベントの予定：成功回数が atHits に達したら（同時発生のルールを守れるようになったら）始める */
export interface PlanEntry {
  id: EventId;
  atHits: number;
}

/**
 * 入力の記録（サーバーでプレイを再現して検証するため）。1タップ = [step, d, x, y]
 * step：そのときのゲーム内時刻 ÷ STEP、d：その時刻からタップまでのずれ（ミリ秒）、x・y：論理座標
 */
export type InputLog = number[];

const round1 = (v: number) => Math.round(v * 10) / 10;

const POPUP_LIFE_MS = 900;
const SLIDE_MS = 180;

interface EmergencyState {
  start: number;
  signals: number[];
  index: number;
}

export class GameEngine {
  readonly seed: number;
  readonly intervalMs: number;
  status: GameStatus = 'intro';
  /** ゲーム内時刻（ミリ秒）。update でだけ進む */
  time = 0;
  readonly score: ScoreState = createScoreState();
  /** 次に判定する打鐘の「最適タイミング」 */
  beatTime = Infinity;
  /** 次の打鐘の、前の打鐘からの間隔（輪っかの速さ・入力受付の範囲に使う） */
  beatGap: number;
  events: GameEvent[] = [];
  readonly eventLog: EventLogEntry[] = [];
  popups: Popup[] = [];
  /** 最後に鐘を鳴らした時刻（住職と鐘の揺れの演出用） */
  lastStrikeAt = -Infinity;
  lastMissAt = -Infinity;
  lastJudgement: { judgement: Judgement; at: number } | null = null;
  emergency: EmergencyState | null = null;
  emergencyUsed = false;
  reachedFullGauge = false;
  revivedAt = -Infinity;
  private emergencyResult: GameResult['emergency'] = 'none';
  private bossStages: number | null = null;

  private director: EventDirector;
  private readonly plan: PlanEntry[] | null;
  private planIndex = 0;
  private eventSeq = 0;
  private eventRngs = new Map<GameEvent, Rng>();
  /** update で受け取った時間のうち、まだ進めていない分（STEP 未満） */
  private acc = 0;
  /** 入力の記録 */
  readonly inputs: InputLog = [];
  /** 一時停止の回数と合計時間（画面が記録する。ランキングの送信に使う） */
  pauseCount = 0;
  pausedMs = 0;
  private playStart = 0;
  private endTime = 0;
  private popupSeq = 0;
  private bellState = { from: FIELD.centerX as number, to: FIELD.centerX as number, start: -Infinity };
  private ghostX: number | null = null;
  private bellOverride: ((t: number) => number) | null = null;
  private bellScale = 1;
  private sounds: SoundId[] = [];
  private recent: boolean[] = [];
  private eventFailStreak = 0;
  private listeners: Array<(e: GameEngine) => void> = [];

  constructor(opts: GameEngineOptions) {
    this.seed = opts.seed;
    this.intervalMs = opts.intervalMs ?? TEMPO.baseIntervalMs;
    this.beatGap = this.intervalMs;
    this.plan = opts.plan ? [...opts.plan] : null;
    this.director = new EventDirector(createRng(opts.seed ^ 0x9e3779b9), this.plan ? false : (opts.adaptive ?? true));
  }

  // ----------------------------------------------------------------- 鐘の位置・大きさ
  readonly bell: BellControl = {
    x: (t) => {
      if (this.bellOverride) return this.bellOverride(t);
      const b = this.bellState;
      const k = Math.min(1, Math.max(0, (t - b.start) / SLIDE_MS));
      const ease = 1 - (1 - k) * (1 - k);
      return b.from + (b.to - b.from) * ease;
    },
    targetX: () => this.bellState.to,
    moveTo: (x, t, fromX) => {
      this.bellState = { from: fromX ?? this.bell.x(t), to: x, start: t };
    },
    setGhost: (x) => {
      this.ghostX = x;
    },
    setOverride: (fn) => {
      this.bellOverride = fn;
    },
    scale: () => this.bellScale,
    setScale: (s) => {
      this.bellScale = s;
    },
  };

  get bellGhostX(): number | null {
    return this.ghostX;
  }

  /** 次のタップが何フェーズ目か */
  get phase(): Phase {
    return phaseForNextHit(this.score.hits);
  }

  get isOver(): boolean {
    return this.status === 'cleared' || this.status === 'gameover';
  }

  /** ゲームが終わったときに1回だけ呼ばれる */
  onEnd(fn: (e: GameEngine) => void): void {
    this.listeners.push(fn);
  }

  /** たまった効果音を取り出す（画面が毎フレーム呼ぶ） */
  takeSounds(): SoundId[] {
    const s = this.sounds;
    this.sounds = [];
    return s;
  }

  private sound(id: SoundId) {
    if (this.sounds.length < 8) this.sounds.push(id);
  }

  /**
   * イベントに渡す情報。乱数はイベントごとに別（シードと「何番目のイベントか」で決まる）なので、
   * ほかのイベントの重なり方に関係なく、同じイベントは同じ動きになる
   */
  private ctx(ev: GameEvent, t = this.time): EventContext {
    return { now: t, rng: this.eventRngs.get(ev)!, intervalMs: this.intervalMs, beatTime: this.beatTime, bell: this.bell };
  }

  private activeEvents(): GameEvent[] {
    return this.events.filter((e) => e.status !== 'ended');
  }

  /** 打鐘時刻 T がイベントで止められているか */
  isBeatBlocked(t: number): boolean {
    return this.activeEvents().some((e) => e.blocks().some((iv) => inInterval(t, iv, JUDGE.goodMs)));
  }

  /** 時刻 t に予約する、次の打鐘までの間隔（イベントでテンポが変わる。下限 0.45秒） */
  currentInterval(t = this.time): number {
    for (const ev of this.activeEvents()) {
      const v = ev.intervalMs(this.intervalMs, t);
      if (v !== null) return Math.max(TEMPO.minIntervalMs, v);
    }
    return this.intervalMs;
  }

  private advanceBeat(t: number): void {
    this.beatGap = this.currentInterval(t);
    this.beatTime += this.beatGap;
  }

  // ----------------------------------------------------------------- 進行
  /**
   * 時間を進める。中では STEP（5ミリ秒）ずつ進めるので、画面のフレームの間隔が端末ごとに違っても、
   * 同じ入力なら必ず同じ結果になる（サーバーで同じプレイを再現できる）
   */
  update(dtMs: number): void {
    if (this.isOver) return;
    this.acc += Math.max(0, Math.min(dtMs, 100));
    while (this.acc >= ENGINE.stepMs && !this.isOver) {
      this.acc -= ENGINE.stepMs;
      this.step();
    }
    if (this.isOver) this.acc = 0;
  }

  /** まだ進めていない時間（ミリ秒） */
  get pendingMs(): number {
    return this.acc;
  }

  private step(): void {
    this.time += ENGINE.stepMs;
    const t = this.time;

    if (this.status === 'intro') {
      if (t >= INTRO_MS) {
        this.status = 'playing';
        this.playStart = t;
        this.beatTime = t + this.intervalMs;
      }
      return;
    }

    if (this.status === 'emergency') {
      this.updateEmergency(t);
      this.prunePopups(t);
      return;
    }

    // イベント：予告 → 効果中 → 終了
    for (const ev of this.activeEvents()) {
      if (ev.status === 'warning' && t >= ev.effectStart) ev.status = 'active';
      ev.update(this.ctx(ev));
      if (t >= ev.effectEnd) this.finishEvent(ev);
      if (this.isOver || this.status !== 'playing') return;
    }

    // 止められている打鐘は飛ばす（MISSにしない）
    let guard = 0;
    while (this.isBeatBlocked(this.beatTime) && guard++ < 100) this.advanceBeat(t);

    // 判定幅を過ぎても叩かれなかった打鐘はMISS
    if (t > this.beatTime + JUDGE.goodMs) {
      this.resolveBeat('MISS', t, '見逃し');
    }

    this.prunePopups(t);
  }

  private prunePopups(t: number) {
    this.popups = this.popups.filter((p) => t - p.at < POPUP_LIFE_MS);
  }

  // ----------------------------------------------------------------- 入力
  /**
   * 画面のタップ（論理座標）。lateMs は「最後の update からタップまでの時間」。
   * 戻り値は、反応があったかどうか（振動などに使う）。
   */
  tap(x: number, y: number, lateMs = 0): Judgement | 'flying' | 'bonus' | null {
    if (this.status !== 'playing' && this.status !== 'emergency') return null; // 1. 入力受付可否（演出中はカウントしない）
    // 記録と再現で同じ値になるよう、0.1 単位にそろえてから使う
    const d = round1(Math.max(0, Math.min(this.acc + lateMs, 50)));
    const rx = round1(x);
    const ry = round1(y);
    this.inputs.push(this.time / ENGINE.stepMs, d, rx, ry);
    return this.tapAt(rx, ry, this.time + d);
  }

  /**
   * 記録した入力を再現する（サーバーでの検証用）。step の時刻まで進めてからタップする
   */
  replayInput(step: number, d: number, x: number, y: number): void {
    while (this.time < step * ENGINE.stepMs && !this.isOver) this.step();
    if (this.isOver) return;
    this.inputs.push(step, d, x, y);
    this.tapAt(x, y, this.time + d);
  }

  /** 入力なしで時間だけ進める（再現の最後に使う） */
  replayIdle(untilMs: number): void {
    while (this.time < untilMs && !this.isOver) this.step();
  }

  private tapAt(x: number, y: number, t: number): Judgement | 'flying' | 'bonus' | null {
    if (this.status === 'emergency') return this.tapEmergency(x, y, t);
    if (this.status !== 'playing') return null;
    const inInputZone = t >= this.beatTime - this.beatGap / 2;

    // イベントの物（餅・猫・偽物・お年玉）
    for (const ev of this.activeEvents()) {
      if (!ev.isEffectActive(t)) continue;
      const hit = ev.hitObstacle(x, y, t);
      if (!hit) continue;
      if (hit.kind === 'bonus') {
        ev.onBonus(this.ctx(ev, t));
        this.popup('bonus', hit.label, x, y - 30, t);
        this.sound('bonus');
        return 'bonus';
      }
      // 誤入力 → MISS
      if (inInputZone && !this.isBeatBlocked(this.beatTime)) this.resolveBeat('MISS', t, hit.label, x, y);
      else this.missWithoutBeat(t, hit.label, x, y);
      return 'MISS';
    }

    // 鐘に当たっていなければ何もしない
    const bx = this.bell.x(t);
    if (dist(x, y, bx, FIELD.bellY) > FIELD.bellHitRadius * this.bellScale) return null;

    // 住職が寝ている・ボスのビーム中などは、叩いてはいけない
    for (const ev of this.activeEvents()) {
      if (!ev.isEffectActive(t)) continue;
      const label = ev.forbiddenTap(t);
      if (label) {
        ev.onForbiddenTap(t);
        this.popup('event-ng', label, bx, FIELD.bellY - 40, t);
        this.sound('warn');
        return 'flying';
      }
    }

    // 早すぎるタップ（前の打鐘の直後）は無視。1打鐘につき1回だけ受け付ける
    if (!inInputZone) return null;
    const judgement = judgeTiming(t - this.beatTime);
    this.resolveBeat(judgement, t, undefined, bx, FIELD.bellY);
    return judgement;
  }

  // ----------------------------------------------------------------- 判定の反映
  private resolveBeat(judgement: Judgement, t: number, missLabel?: string, px: number = this.bell.x(t), py: number = FIELD.bellY): void {
    const gaugeBefore = this.score.gauge;
    const result = applyJudgement(this.score, judgement); // GAME_SPEC 5.4 の 3〜7
    this.warnGauge(gaugeBefore);
    this.advanceBeat(t);
    this.lastJudgement = { judgement, at: t };
    this.remember(judgement === 'MISS');

    if (judgement === 'MISS') {
      this.markEventsFailed(t);
      this.lastMissAt = t;
      this.popup('MISS', 'MISS', px, py - 50, t, missLabel);
      this.sound('miss');
    } else {
      this.lastStrikeAt = t;
      this.sound('strike');
      this.sound(judgement === 'PERFECT' ? 'perfect' : 'good');
      this.popup(judgement, judgement === 'PERFECT' ? 'PERFECT!' : 'GOOD', px, py - 60, t, result.multiplier > 1 ? `×${result.multiplier}` : undefined);
      if (result.milestoneBonus > 0) this.popup('bonus', `${this.score.combo}コンボ！`, FIELD.centerX, 372, t, `+${result.milestoneBonus}`);
    }

    for (const ev of this.activeEvents()) ev.onBeatResolved(this.ctx(ev, t), judgement);

    // 8. 108回達成・煩悩大爆発の確認（クリアを優先）
    if (this.checkEnd(t)) return;
    if (judgement !== 'MISS') this.maybeStartEvent(t);
  }

  /** 打鐘とは別の誤入力（打鐘が止まっている間に餅・猫を叩いたなど） */
  private missWithoutBeat(t: number, label: string, x: number, y: number): void {
    const gaugeBefore = this.score.gauge;
    applyJudgement(this.score, 'MISS');
    this.warnGauge(gaugeBefore);
    this.lastJudgement = { judgement: 'MISS', at: t };
    this.lastMissAt = t;
    this.remember(true);
    this.markEventsFailed(t);
    this.popup('MISS', 'MISS', x, y - 40, t, label);
    this.sound('miss');
    this.checkEnd(t);
  }

  /** 煩悩ゲージが 70%・90% を超えたら警告音（GAME_SPEC 15.1「段階的な警告音」） */
  private warnGauge(before: number) {
    const after = this.score.gauge;
    if ((before < 70 && after >= 70) || (before < 90 && after >= 90)) this.sound('warn');
  }

  private remember(miss: boolean) {
    this.recent.push(miss);
    if (this.recent.length > DIFFICULTY.recentBeats) this.recent.shift();
  }

  private markEventsFailed(t: number): void {
    for (const ev of this.activeEvents()) if (ev.isEffectActive(t)) ev.failed = true;
  }

  /** 終了・煩悩大爆発の確認。状態が変わったら true */
  private checkEnd(t: number): boolean {
    if (this.score.hits >= TARGET_HITS) {
      this.end('cleared', t);
      return true;
    }
    if (this.score.gauge >= 100) {
      this.reachedFullGauge = true;
      if (!this.emergencyUsed) this.startEmergency(t);
      else this.end('gameover', t);
      return true;
    }
    return false;
  }

  private interruptEvents(t: number) {
    for (const ev of this.activeEvents()) {
      if (ev.finish('interrupted', this.ctx(ev, t))) this.logEvent(ev, 'interrupted');
    }
    this.events = [];
    this.bellOverride = null;
    this.bellScale = 1;
    this.ghostX = null;
  }

  private end(status: 'cleared' | 'gameover', t: number): void {
    if (this.isOver) return; // 終了処理は1回だけ
    // 108回達成時はイベントを即終了（報酬もペナルティもなし）
    this.interruptEvents(t);
    if (status === 'cleared') {
      this.score.score += POINTS.clearBonus;
      this.popup('bonus', '108回達成！', FIELD.centerX, 372, t, `+${POINTS.clearBonus}`);
      this.sound('clear');
    }
    this.status = status;
    this.endTime = t;
    this.beatTime = Infinity;
    this.emergency = null;
    for (const fn of this.listeners) fn(this);
  }

  // ----------------------------------------------------------------- 緊急チャレンジ（GAME_SPEC 10）
  private startEmergency(t: number): void {
    this.emergencyUsed = true;
    this.interruptEvents(t); // 緊急チャレンジ中は他のイベントを停止
    this.status = 'emergency';
    this.beatTime = Infinity;
    this.emergency = { start: t, signals: EMERGENCY.signalsMs.map((ms) => t + ms), index: 0 };
    this.sound('explode');
  }

  private updateEmergency(t: number): void {
    const em = this.emergency!;
    const sig = em.signals[em.index];
    if (t > sig + JUDGE.goodMs || t > em.start + EMERGENCY.limitMs) this.emergencyFail(t, '間に合わなかった…');
  }

  private tapEmergency(x: number, y: number, t: number): Judgement | null {
    const em = this.emergency!;
    if (dist(x, y, FIELD.centerX, FIELD.bellY) > FIELD.bellHitRadius) return null;
    const sig = em.signals[em.index];
    const diff = t - sig;
    if (diff < -EMERGENCY.approachMs) return null; // 合図の前は数えない
    const j = judgeTiming(diff);
    if (j === 'MISS') {
      this.emergencyFail(t, 'タイミングがずれた…');
      return 'MISS';
    }
    em.index++;
    this.lastStrikeAt = t;
    this.sound('strike');
    this.popup(j, `${em.index}！`, FIELD.centerX, FIELD.bellY - 60, t);
    if (em.index >= em.signals.length) this.emergencySuccess(t);
    return j;
  }

  private emergencySuccess(t: number): void {
    this.emergencyResult = 'success';
    this.emergency = null;
    this.status = 'playing';
    this.score.gauge = clampGauge(EMERGENCY.gaugeAfter);
    this.score.combo = 0;
    this.revivedAt = t;
    this.beatGap = this.intervalMs;
    this.beatTime = t + EMERGENCY.resumeDelayMs;
    this.director.giveRecoveryTime(this.score.hits, 6);
    this.popup('event-ok', '煩悩を押さえこんだ！', FIELD.centerX, 372, t, '煩悩ゲージ 50%');
    this.sound('revive');
  }

  private emergencyFail(t: number, label: string): void {
    this.emergencyResult = 'fail';
    this.popup('event-ng', '煩悩大爆発…', FIELD.centerX, 372, t, label);
    this.sound('explode');
    this.end('gameover', t);
  }

  // ----------------------------------------------------------------- イベント
  private startEventDef(def: EventDefinition, t: number): void {
    const rng = createRng(mixSeed(this.seed, ++this.eventSeq));
    const base: EventContext = { now: t, rng, intervalMs: this.intervalMs, beatTime: this.beatTime, bell: this.bell };
    const ev = createEvent(def.id, base);
    this.eventRngs.set(ev, rng);
    ev.startedAtHits = this.score.hits;
    this.events.push(ev);
    this.director.markStarted(def.id, this.score.hits);
    this.sound(def.id === 'E20' ? 'boss' : 'event');
    // 予告より前から近づいている打鐘が止める時間に入ったら、その打鐘は取り消す
    while (this.isBeatBlocked(this.beatTime)) this.advanceBeat(t);
  }

  /** テスト・動作確認用：指定したイベントをすぐ始める（ゲーム中のふつうの流れでは使わない） */
  debugStartEvent(id: EventId): void {
    if (this.status !== 'playing') return;
    this.director.bossStarted = true;
    this.director.nextAt = Infinity;
    this.startEventDef(EVENT_DEFINITIONS[id], this.time);
  }

  private maybeStartEvent(t: number): void {
    const hits = this.score.hits;
    const phase = phaseForNextHit(hits);
    const active = this.activeEvents();

    // 予定表があるとき（デイリーチャレンジ）：抽選せず、予定の順番で出す。ルールを守れないときは待つ
    if (this.plan) {
      while (this.planIndex < this.plan.length && hits <= EVENT_SCHEDULE.lastStartHits) {
        const next = this.plan[this.planIndex];
        if (hits < next.atHits) break;
        const def = EVENT_DEFINITIONS[next.id];
        const now = this.activeEvents();
        const rules = phaseRules(phase);
        const used = now.reduce((sum, e) => sum + e.def.intensity, 0);
        const ok =
          now.length < rules.maxEvents && used + def.intensity <= Math.max(rules.budget, def.intensity) && now.every((a) => canCoexist(a.def, def));
        if (!ok) break;
        this.planIndex++;
        this.startEventDef(def, t);
      }
      return;
    }

    // ボス：第三部で1回。ほかのイベントが終わるのを待ってから出す
    if (phase === 3 && !this.director.bossStarted && hits >= this.director.bossAt) {
      if (active.length === 0) {
        this.director.bossStarted = true;
        this.startEventDef(EVENT_DEFINITIONS.E20, t);
        this.director.giveRecoveryTime(hits, 14); // ボスの間（12打）とその直後は、ふつうのイベントを始めない
        return;
      }
      if (hits < BOSS.giveUpAt) return; // 待つ間は新しいイベントを始めない
      // 出せなかった：代わりの終盤イベント（高速108連打）にする（GAME_SPEC 8.1）
      this.director.bossStarted = true;
      const alt = EVENT_DEFINITIONS.E11;
      if (active.every((a) => canCoexist(a.def, alt))) this.startEventDef(alt, t);
      return;
    }

    if (hits < this.director.nextAt || hits > EVENT_SCHEDULE.lastStartHits) return;
    if (!this.director.bossStarted && hits >= this.director.bossAt - BOSS.quietBefore) return;
    this.director.setCondition({
      gauge: this.score.gauge,
      recentMissRate: this.recent.length ? this.recent.filter(Boolean).length / this.recent.length : 0,
      eventFailStreak: this.eventFailStreak,
    });
    const def = this.director.draw({ phase, hits, active: active.map((e) => e.def) });
    if (def) this.startEventDef(def, t);
    this.director.scheduleNext(hits, phase, this.activeEvents().length > 0);
  }

  private finishEvent(ev: GameEvent): void {
    const t = this.time;
    if (!ev.finish('finished', this.ctx(ev, t))) return; // 二重終了を防ぐ
    const outcome = ev.outcome();
    const def = ev.def;
    if (outcome === 'fail') {
      const before = this.score.gauge;
      this.score.gauge = clampGauge(this.score.gauge + def.failGauge);
      this.warnGauge(before);
    } else {
      this.score.score += ev.rewardAmount(); // イベント報酬にコンボ倍率はかけない
      if (outcome === 'success') this.score.gauge = clampGauge(this.score.gauge + def.successGauge);
    }
    this.logEvent(ev, outcome);
    if (ev instanceof BossEvent) this.bossStages = ev.okCount;

    if (outcome === 'fail') {
      this.eventFailStreak = def.bonus ? this.eventFailStreak : this.eventFailStreak + 1;
      if (def.bonus) this.popup('info', `${def.name}…取り逃し`, FIELD.centerX, 410, t);
      else {
        this.popup('event-ng', `${def.name} 失敗…`, FIELD.centerX, 410, t, `煩悩 +${def.failGauge}%`);
        this.sound(def.id === 'E13' ? 'explode' : 'warn');
        this.director.giveRecoveryTime(this.score.hits);
      }
    } else {
      this.eventFailStreak = 0;
      const title = def.id === 'E20' ? (outcome === 'success' ? '煩悩大王 撃破！' : '煩悩大王 撃退！') : `${def.name} 攻略！`;
      const sub = `+${ev.rewardAmount()}${def.successGauge < 0 && outcome === 'success' ? `　煩悩 ${def.successGauge}%` : ''}`;
      this.popup('event-ok', title, FIELD.centerX, 410, t, sub);
      this.sound('bonus');
    }
    this.events = this.events.filter((e) => e.status !== 'ended');
    this.checkEnd(t);
  }

  private logEvent(ev: GameEvent, result: EventLogEntry['result']): void {
    this.eventLog.push({ id: ev.def.id, name: ev.def.name, startedAtHits: ev.startedAtHits, result });
  }

  private popup(kind: PopupKind, text: string, x: number, y: number, t: number, sub?: string): void {
    // 画面の端で文字が切れないよう、横位置を内側に寄せる
    const cx = Math.min(FIELD.width - 70, Math.max(70, x));
    this.popups.push({ id: ++this.popupSeq, kind, text, sub, at: t, x: cx, y });
    if (this.popups.length > 8) this.popups.shift();
  }

  // ----------------------------------------------------------------- 画面用
  /** 描画に必要な情報（毎フレーム呼ぶ） */
  view() {
    const t = this.time;
    const active = this.activeEvents();
    const visuals: EventVisual[] = [];
    for (const ev of active) {
      const v = ev.visual(t);
      if (v) visuals.push(v);
    }
    const untilBeat = this.beatTime - t;
    const ringHidden = active.some((ev) => ev.isEffectActive(t) && ev.hidesRing(t));
    let ring: number | null =
      this.status === 'playing' && !ringHidden && untilBeat <= this.beatGap && untilBeat >= -JUDGE.goodMs ? 1 - untilBeat / this.beatGap : null;
    let emergency: { leftMs: number; done: number; total: number } | null = null;
    if (this.status === 'emergency' && this.emergency) {
      const em = this.emergency;
      const until = em.signals[em.index] - t;
      ring = until <= EMERGENCY.approachMs ? 1 - until / EMERGENCY.approachMs : null;
      emergency = { leftMs: Math.max(0, em.start + EMERGENCY.limitMs - t), done: em.index, total: em.signals.length };
    }
    return {
      t,
      status: this.status,
      introLeftMs: this.status === 'intro' ? Math.max(0, INTRO_MS - t) : 0,
      bellX: this.status === 'emergency' ? FIELD.centerX : this.bell.x(t),
      bellScale: this.bellScale,
      ghostX: this.ghostX,
      /** 近づくリングの進み具合（0 = 出始め、1 = 叩きどき）。表示しないときは null */
      ring,
      tempo: this.beatGap,
      sinceStrike: t - this.lastStrikeAt,
      sinceMiss: t - this.lastMissAt,
      sinceRevive: t - this.revivedAt,
      gauge: this.score.gauge,
      emergency,
      visuals,
      events: active.map((ev) => ({
        id: ev.def.id,
        name: ev.def.name,
        hint: ev.def.hint,
        boss: ev.def.id === 'E20',
        warning: ev.status === 'warning' || t < ev.effectStart,
        progress: ev.progress(t),
      })),
      popups: this.popups,
    };
  }

  result(): GameResult {
    const end = this.isOver ? this.endTime : this.time;
    return {
      cleared: this.status === 'cleared',
      score: this.score.score,
      hits: this.score.hits,
      perfect: this.score.perfect,
      good: this.score.good,
      miss: this.score.miss,
      maxCombo: this.score.maxCombo,
      clearTimeMs: this.status === 'cleared' ? end - this.playStart : null,
      playTimeMs: Math.max(0, end - this.playStart),
      events: [...this.eventLog],
      reachedFullGauge: this.reachedFullGauge,
      emergency: this.emergencyResult,
      bossStages: this.bossStages,
    };
  }
}

export type GameView = ReturnType<GameEngine['view']>;
