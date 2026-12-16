// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/**
 * イベントの動き（E01〜E19。E20 煩悩大王は boss.ts）。
 * 時刻はすべて「ゲーム内時刻（ミリ秒）」。一時停止中は進まない。
 */
import { FIELD } from '../config.ts';
import type { Judgement } from '../scoring.ts';
import { BossEvent } from './boss.ts';
import { EVENT_DEFINITIONS } from './definitions.ts';
import { BeatCountEvent, GameEvent, type EventOutcome } from './GameEvent.ts';
import { BellHopper, dist, inRect, lerp, wave } from './helpers.ts';
import type { EventContext, EventId, EventVisual, FakeItem, Interval, ObstacleHit } from './types.ts';

const D = EVENT_DEFINITIONS;

// ---------------------------------------------------------------------------
// E01 鐘が逃げる：2打ごとに鐘が左右へ移動。移動先は1打前から点線で予告する
// ---------------------------------------------------------------------------
export class BellEscapeEvent extends GameEvent {
  private hop = new BellHopper(4, 2);
  constructor(ctx: EventContext) {
    super(D.E01, ctx);
  }
  onBeatResolved(ctx: EventContext): void {
    if (ctx.now < this.effectStart || this.status === 'ended') return;
    this.hop.step(ctx);
    if (this.hop.done) this.effectEnd = ctx.now;
  }
  progress(t: number) {
    return t < this.effectStart ? 0 : Math.min(1, this.hop.count / this.hop.total);
  }
  dispose(ctx: EventContext) {
    this.hop.reset(ctx);
  }
  visual(): EventVisual {
    return { kind: 'escape' };
  }
}

// ---------------------------------------------------------------------------
// E02 巨大餅襲来：鏡餅が2回横切る。重なっている間は打鐘なし。餅をタップするとMISS
// ---------------------------------------------------------------------------
export class MochiEvent extends GameEvent {
  static readonly W = 170;
  static readonly H = 120;
  static readonly PASS_MS = 1800;
  static readonly GAP_MS = 900;
  private passes: { start: number; dir: 1 | -1 }[];
  private bellX: number;
  private fromX = -MochiEvent.W / 2;
  private toX = FIELD.width + MochiEvent.W / 2;

  constructor(ctx: EventContext) {
    super(D.E02, ctx);
    const first: 1 | -1 = ctx.rng.next() < 0.5 ? 1 : -1;
    const p2 = this.effectStart + MochiEvent.PASS_MS + MochiEvent.GAP_MS;
    this.passes = [
      { start: this.effectStart, dir: first },
      { start: p2, dir: (first * -1) as 1 | -1 },
    ];
    this.effectEnd = p2 + MochiEvent.PASS_MS + 200;
    this.bellX = ctx.bell.targetX();
  }

  private mochiX(t: number): { x: number; dir: 1 | -1 } | null {
    for (const p of this.passes) {
      if (t >= p.start && t <= p.start + MochiEvent.PASS_MS) {
        const k = (t - p.start) / MochiEvent.PASS_MS;
        return { x: p.dir === 1 ? lerp(this.fromX, this.toX, k) : lerp(this.toX, this.fromX, k), dir: p.dir };
      }
    }
    return null;
  }

  blocks(): Interval[] {
    const reach = MochiEvent.W / 2 + FIELD.bellRadius;
    const speed = (this.toX - this.fromX) / MochiEvent.PASS_MS;
    return this.passes.map((p) => {
      const enterDist = p.dir === 1 ? this.bellX - reach - this.fromX : this.toX - (this.bellX + reach);
      const start = p.start + enterDist / speed;
      return { start, end: start + (2 * reach) / speed };
    });
  }

  hitObstacle(x: number, y: number, t: number): ObstacleHit | null {
    const m = this.mochiX(t);
    if (m && inRect(x, y, m.x, FIELD.bellY + 10, MochiEvent.W, MochiEvent.H)) return { kind: 'miss', label: 'もちっ！' };
    return null;
  }

  visual(t: number): EventVisual | null {
    const m = this.mochiX(t);
    if (m) return { kind: 'mochi', x: m.x, y: FIELD.bellY + 10, w: MochiEvent.W, h: MochiEvent.H, dir: m.dir, incoming: false };
    const next = this.passes.find((p) => p.start > t && p.start - t < 900);
    if (next) {
      return { kind: 'mochi', x: next.dir === 1 ? 14 : FIELD.width - 14, y: FIELD.bellY + 10, w: MochiEvent.W, h: MochiEvent.H, dir: next.dir, incoming: true };
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// E03 住職居眠り：住職が眠る。起きる（「!」）まで打鐘なし。寝ている間に叩くとフライング
// ---------------------------------------------------------------------------
export class SleepEvent extends GameEvent {
  readonly wakeAt: number;
  constructor(ctx: EventContext) {
    super(D.E03, ctx);
    this.wakeAt = this.effectStart + ctx.rng.int(1700, 2800);
    this.effectEnd = this.wakeAt + ctx.intervalMs * 2;
  }
  blocks(): Interval[] {
    return [{ start: this.effectStart, end: this.wakeAt }];
  }
  forbiddenTap(t: number): string | null {
    return t >= this.effectStart && t < this.wakeAt ? 'フライング！' : null;
  }
  visual(t: number): EventVisual | null {
    if (t < this.effectStart) return null;
    return { kind: 'sleep', state: t < this.wakeAt ? 'sleep' : 'wake' };
  }
}

// ---------------------------------------------------------------------------
// E04 鐘が宇宙へ：鐘は空の上。地面の影（着地点）が叩く場所。影は2打ごとに移動（1打前に予告）
// ---------------------------------------------------------------------------
export class SpaceEvent extends GameEvent {
  private hop = new BellHopper(3, 2);
  constructor(ctx: EventContext) {
    super(D.E04, ctx);
  }
  onBeatResolved(ctx: EventContext): void {
    if (ctx.now < this.effectStart || this.status === 'ended') return;
    this.hop.step(ctx);
    if (this.hop.done) this.effectEnd = ctx.now;
  }
  progress(t: number) {
    return t < this.effectStart ? 0 : Math.min(1, this.hop.count / this.hop.total);
  }
  dispose(ctx: EventContext) {
    this.hop.reset(ctx);
  }
  visual(t: number): EventVisual | null {
    return t < this.effectStart ? null : { kind: 'space' };
  }
}

// ---------------------------------------------------------------------------
// E05 煩悩の誘惑：鐘のまわりに誘惑アイテムが出る。タップするとMISS。3打ごとに入れ替わる
// ---------------------------------------------------------------------------
const FAKE_SLOTS = [
  { x: 62, y: 108 },
  { x: 180, y: 96 },
  { x: 298, y: 108 },
  { x: 78, y: 425 },
  { x: 282, y: 425 },
];
const FAKE_TYPES: { type: FakeItem['type']; label: string }[] = [
  { type: 'cake', label: 'ケーキ食べよ？' },
  { type: 'game', label: 'ゲームしよ？' },
  { type: 'money', label: 'お金あげる♡' },
  { type: 'futon', label: 'もう寝よ？' },
];

export class TemptationEvent extends BeatCountEvent {
  protected readonly beats = 7;
  private items: FakeItem[] = [];
  constructor(ctx: EventContext) {
    super(D.E05, ctx);
    this.shuffle(ctx);
  }
  private shuffle(ctx: EventContext) {
    const slots = [...FAKE_SLOTS];
    const types = [...FAKE_TYPES];
    this.items = [];
    for (let i = 0; i < 3; i++) {
      const s = slots.splice(ctx.rng.int(0, slots.length - 1), 1)[0];
      const k = types.splice(ctx.rng.int(0, types.length - 1), 1)[0];
      this.items.push({ x: s.x, y: s.y, r: 40, type: k.type, label: k.label });
    }
  }
  protected onCount(ctx: EventContext): void {
    if (this.resolved % 3 === 0) this.shuffle(ctx);
  }
  hitObstacle(x: number, y: number, t: number): ObstacleHit | null {
    if (t < this.effectStart) return null;
    const hit = this.items.find((it) => dist(x, y, it.x, it.y) <= it.r + 6);
    return hit ? { kind: 'miss', label: 'ゆ、誘惑…！' } : null;
  }
  visual(t: number): EventVisual | null {
    return t < this.effectStart ? null : { kind: 'fakes', items: this.items };
  }
}

// ---------------------------------------------------------------------------
// E06 上下逆転：背景・住職が逆さまに。鐘は元の場所のまま、光る枠で示す（見た目だけ）
// ---------------------------------------------------------------------------
export class FlipEvent extends BeatCountEvent {
  protected readonly beats = 7;
  constructor(ctx: EventContext) {
    super(D.E06, ctx);
  }
  visual(t: number): EventVisual | null {
    return t < this.effectStart ? null : { kind: 'flip' };
  }
}

// ---------------------------------------------------------------------------
// E07 鐘が分裂：鐘が3つ。★の本物以外を叩くとMISS。本物は3打ごとに移動（1打前に予告）
// ---------------------------------------------------------------------------
export class SplitEvent extends GameEvent {
  private hop = new BellHopper(2, 3);
  private bell: EventContext['bell'] | null = null;
  constructor(ctx: EventContext) {
    super(D.E07, ctx);
    this.bell = ctx.bell;
  }
  private fakeXs(): number[] {
    const real = this.bell!.targetX();
    return FIELD.bellXs.filter((x) => x !== real);
  }
  onBeatResolved(ctx: EventContext): void {
    if (ctx.now < this.effectStart || this.status === 'ended') return;
    this.hop.step(ctx);
    if (this.hop.done) this.effectEnd = ctx.now;
  }
  hitObstacle(x: number, y: number, t: number): ObstacleHit | null {
    if (t < this.effectStart) return null;
    // 偽物は真ん中あたりだけを当たりにする（隣の本物を押しやすく）
    const hit = this.fakeXs().some((fx) => Math.abs(x - fx) < 44 && Math.abs(y - FIELD.bellY) < 70);
    return hit ? { kind: 'miss', label: 'それは偽物！' } : null;
  }
  progress(t: number) {
    return t < this.effectStart ? 0 : Math.min(1, this.hop.count / this.hop.total);
  }
  dispose(ctx: EventContext) {
    this.hop.reset(ctx);
  }
  visual(t: number): EventVisual | null {
    return t < this.effectStart ? null : { kind: 'split', fakeXs: this.fakeXs() };
  }
}

// ---------------------------------------------------------------------------
// E08 住職スーパー化：住職が金色に。打鐘の間隔が 0.6秒 になる（8打）
// ---------------------------------------------------------------------------
export class SuperMonkEvent extends BeatCountEvent {
  protected readonly beats = 8;
  constructor(ctx: EventContext) {
    super(D.E08, ctx);
  }
  intervalMs(_base: number, t: number): number | null {
    return t >= this.effectStart ? 600 : null;
  }
  visual(t: number): EventVisual | null {
    return t < this.effectStart ? null : { kind: 'super' };
  }
}

// ---------------------------------------------------------------------------
// E09 鐘が透明化：鐘が薄くなる（輪郭・影は残す）
// ---------------------------------------------------------------------------
export class ClearBellEvent extends BeatCountEvent {
  protected readonly beats = 7;
  constructor(ctx: EventContext) {
    super(D.E09, ctx);
  }
  visual(t: number): EventVisual | null {
    return t < this.effectStart ? null : { kind: 'clear' };
  }
}

// ---------------------------------------------------------------------------
// E10 超スローモーション：打鐘の間隔が 1.3秒 になる（5打）
// ---------------------------------------------------------------------------
export class SlowEvent extends BeatCountEvent {
  protected readonly beats = 5;
  constructor(ctx: EventContext) {
    super(D.E10, ctx);
  }
  intervalMs(_base: number, t: number): number | null {
    return t >= this.effectStart ? 1300 : null;
  }
  visual(t: number): EventVisual | null {
    return t < this.effectStart ? null : { kind: 'slow' };
  }
}

// ---------------------------------------------------------------------------
// E11 高速108連打：2打ごとに速くなる（0.7 → 0.62 → 0.54 → 0.48秒。下限 0.45秒より遅い）
// ---------------------------------------------------------------------------
export const RUSH_STEPS = [700, 620, 540, 480];
export class RushEvent extends BeatCountEvent {
  protected readonly beats = 8;
  constructor(ctx: EventContext) {
    super(D.E11, ctx);
  }
  private level() {
    return Math.min(RUSH_STEPS.length - 1, Math.floor(this.resolved / 2));
  }
  intervalMs(_base: number, t: number): number | null {
    return t >= this.effectStart ? RUSH_STEPS[this.level()] : null;
  }
  visual(t: number): EventVisual | null {
    return t < this.effectStart ? null : { kind: 'rush', level: this.level() };
  }
}

// ---------------------------------------------------------------------------
// E12 鐘が巨大化：鐘が 1.6倍 に（当たり判定も広がる）。タイミングはいつも通り
// ---------------------------------------------------------------------------
export class GiantEvent extends BeatCountEvent {
  protected readonly beats = 6;
  constructor(ctx: EventContext) {
    super(D.E12, ctx);
  }
  update(ctx: EventContext): void {
    if (ctx.now >= this.effectStart && ctx.bell.scale() === 1) ctx.bell.setScale(1.6);
  }
  dispose(ctx: EventContext): void {
    ctx.bell.setScale(1);
  }
  visual(t: number): EventVisual | null {
    return t < this.effectStart ? null : { kind: 'giant' };
  }
}

// ---------------------------------------------------------------------------
// E13 煩悩爆弾：7打のうちに5回成功させれば解除。できなければ爆発（失敗）
// ---------------------------------------------------------------------------
export class BombEvent extends BeatCountEvent {
  static readonly FUSE = 7;
  static readonly NEED = 5;
  protected readonly beats = BombEvent.FUSE;
  private hits = 0;
  private result: 'defused' | 'exploded' | null = null;
  private endedAt = 0;
  constructor(ctx: EventContext) {
    super(D.E13, ctx);
  }
  protected onCount(ctx: EventContext, j: Judgement): void {
    if (j !== 'MISS') this.hits++;
    if (this.hits >= BombEvent.NEED) {
      this.result = 'defused';
      this.effectEnd = ctx.now;
    } else if (this.resolved >= BombEvent.FUSE) {
      this.result = 'exploded';
    }
    this.endedAt = ctx.now;
  }
  outcome(): EventOutcome {
    return this.result === 'defused' ? 'success' : 'fail';
  }
  get exploded() {
    return this.result === 'exploded';
  }
  visual(t: number): EventVisual | null {
    if (t < this.effectStart) return null;
    return {
      kind: 'bomb',
      x: FIELD.centerX,
      y: 400,
      left: Math.max(0, BombEvent.FUSE - this.resolved),
      need: Math.max(0, BombEvent.NEED - this.hits),
      exploded: this.result === 'exploded' && t - this.endedAt < 600,
      defused: this.result === 'defused',
    };
  }
}

// ---------------------------------------------------------------------------
// E14 お年玉降臨：お年玉袋をタップするとボーナス＋煩悩 −15%。取り逃してもペナルティなし
// ---------------------------------------------------------------------------
const BAG_SLOTS = [
  { x: 180, y: 108 },
  { x: 64, y: 420 },
  { x: 296, y: 420 },
];
export class OtoshidamaEvent extends GameEvent {
  private slot: { x: number; y: number };
  private taken = false;
  static readonly R = 30;
  constructor(ctx: EventContext) {
    super(D.E14, ctx);
    this.slot = ctx.rng.pick(BAG_SLOTS);
    this.effectEnd = this.effectStart + 2800;
  }
  private pos(t: number) {
    const k = Math.min(1, (t - this.effectStart) / 400);
    return { x: this.slot.x, y: lerp(-40, this.slot.y, 1 - (1 - k) * (1 - k)) + wave(t, 1600) * 4 };
  }
  hitObstacle(x: number, y: number, t: number): ObstacleHit | null {
    if (t < this.effectStart || this.taken) return null;
    const p = this.pos(t);
    return dist(x, y, p.x, p.y) <= OtoshidamaEvent.R + 12 ? { kind: 'bonus', label: 'お年玉ゲット！' } : null;
  }
  onBonus(ctx: EventContext): void {
    this.taken = true;
    this.effectEnd = ctx.now;
  }
  outcome(): EventOutcome {
    return this.taken ? 'success' : 'fail';
  }
  visual(t: number): EventVisual | null {
    if (t < this.effectStart) return null;
    const p = this.pos(t);
    return { kind: 'otoshidama', x: p.x, y: p.y, r: OtoshidamaEvent.R, taken: this.taken };
  }
}

// ---------------------------------------------------------------------------
// E15 鐘が逃げ回る：打鐘と打鐘の間は動き回り、打鐘の 0.38秒前に「とまる」の場所で止まる
// ---------------------------------------------------------------------------
export class RunawayEvent extends GameEvent {
  static readonly BEATS = 8;
  private resolved = 0;
  private stopX: number = FIELD.centerX;
  private prevX: number = FIELD.centerX;
  private lastResolve = 0;
  private beatT = Infinity;
  private started = false;
  constructor(ctx: EventContext) {
    super(D.E15, ctx);
  }
  private wander(t: number) {
    return FIELD.centerX + 125 * (0.65 * wave(t, 1000) + 0.35 * wave(t, 2600));
  }
  private xAt(t: number): number {
    const settle = this.beatT - 380;
    if (t >= settle) return lerp(this.wander(settle), this.stopX, (t - settle) / 150);
    if (t < this.lastResolve + 150) return lerp(this.prevX, this.wander(t), (t - this.lastResolve) / 150);
    return this.wander(t);
  }
  update(ctx: EventContext): void {
    this.beatT = ctx.beatTime;
    if (!this.started && ctx.now >= this.effectStart) {
      this.started = true;
      this.prevX = ctx.bell.x(ctx.now);
      this.lastResolve = ctx.now;
      this.stopX = ctx.rng.pick(FIELD.bellXs);
      ctx.bell.setGhost(this.stopX);
      ctx.bell.setOverride((t) => this.xAt(t));
    }
  }
  onBeatResolved(ctx: EventContext): void {
    if (!this.started || this.status === 'ended') return;
    this.resolved++;
    this.prevX = this.stopX;
    this.lastResolve = ctx.now;
    this.beatT = ctx.beatTime;
    if (this.resolved >= RunawayEvent.BEATS) {
      this.effectEnd = ctx.now;
      return;
    }
    this.stopX = ctx.rng.pick(FIELD.bellXs);
    ctx.bell.setGhost(this.stopX);
  }
  progress(t: number) {
    return t < this.effectStart ? 0 : Math.min(1, this.resolved / RunawayEvent.BEATS);
  }
  dispose(ctx: EventContext): void {
    const cur = ctx.bell.x(ctx.now);
    ctx.bell.setOverride(null);
    ctx.bell.setGhost(null);
    ctx.bell.moveTo(FIELD.centerX, ctx.now, cur);
  }
  visual(t: number): EventVisual | null {
    return t < this.effectStart ? null : { kind: 'escape' };
  }
}

// ---------------------------------------------------------------------------
// E16 住職分身：住職が3人。輪っかは消え、本物（数珠が光る）のかけ声が合図。偽物はずれたかけ声
// ---------------------------------------------------------------------------
export class ClonesEvent extends BeatCountEvent {
  protected readonly beats = 7;
  static readonly XS = [70, 180, 290];
  private real: number;
  private beatT = Infinity;
  private gap: number;
  private fakeShift: number[];
  constructor(ctx: EventContext) {
    super(D.E16, ctx);
    this.real = ctx.rng.int(0, 2);
    this.gap = ctx.intervalMs;
    this.fakeShift = [0.42, 0.62].map((k) => k * ctx.intervalMs);
  }
  update(ctx: EventContext): void {
    this.beatT = ctx.beatTime;
  }
  hidesRing(t: number): boolean {
    return t >= this.effectStart;
  }
  /** 最適タイミングまでの残り時間 rem からかけ声を決める */
  private call(rem: number): string {
    if (rem > this.gap * 0.7 || rem < -200) return '';
    if (rem > this.gap * 0.4) return 'せー';
    if (rem > 140) return 'の…';
    return 'ドン！';
  }
  visual(t: number): EventVisual | null {
    if (t < this.effectStart) return null;
    let f = 0;
    const count = ClonesEvent.XS.map((_, i) => {
      if (i === this.real) return this.call(this.beatT - t);
      const shift = this.fakeShift[f++];
      return this.call(this.beatT - t - shift);
    });
    return { kind: 'clones', xs: ClonesEvent.XS, real: this.real, count };
  }
}

// ---------------------------------------------------------------------------
// E17 画面真っ暗：背景が暗くなる（鐘の輪郭・輪っか・目印は残す）
// ---------------------------------------------------------------------------
export class DarkEvent extends BeatCountEvent {
  protected readonly beats = 7;
  constructor(ctx: EventContext) {
    super(D.E17, ctx);
  }
  visual(t: number): EventVisual | null {
    return t < this.effectStart ? null : { kind: 'dark' };
  }
}

// ---------------------------------------------------------------------------
// E18 猫乱入：猫が鐘の前で寝る → ぴくっとしてから横へどく → また戻って寝る → 去る
// ---------------------------------------------------------------------------
type CatKey = { at: number; x: number; y: number; pose: 'walk' | 'sleep' | 'twitch' | 'sit' | 'look' };

export class CatEvent extends GameEvent {
  static readonly W = 140;
  static readonly H = 90;
  private keys: CatKey[];
  private blockList: Interval[];
  private flipSide: boolean;

  constructor(ctx: EventContext) {
    super(D.E18, ctx);
    const s = this.effectStart;
    const bx = ctx.bell.targetX();
    const onY = FIELD.bellY + 34;
    const asideRight = bx <= FIELD.centerX;
    const ax = asideRight ? FIELD.width - 62 : 62;
    const ay = 410;
    const enterX = asideRight ? -CatEvent.W : FIELD.width + CatEvent.W;
    this.flipSide = !asideRight;
    const k = (ms: number, x: number, y: number, pose: CatKey['pose']): CatKey => ({ at: s + ms, x, y, pose });
    this.keys = [
      k(0, enterX, onY, 'walk'),
      k(500, bx, onY, 'sleep'),
      k(2200, bx, onY, 'twitch'),
      k(2600, bx, onY, 'walk'),
      k(3000, ax, ay, 'sit'),
      k(5000, ax, ay, 'look'),
      k(5400, ax, ay, 'walk'),
      k(5800, bx, onY, 'sleep'),
      k(7400, bx, onY, 'walk'),
      k(8000, asideRight ? FIELD.width + CatEvent.W : -CatEvent.W, onY, 'walk'),
    ];
    this.effectEnd = s + 8000;
    this.blockList = [
      { start: s, end: s + 2850 },
      { start: s + 5500, end: s + 7750 },
    ];
  }

  private pose(t: number): { x: number; y: number; pose: CatKey['pose'] } | null {
    if (t < this.effectStart || t > this.effectEnd) return null;
    for (let i = 0; i < this.keys.length - 1; i++) {
      const a = this.keys[i];
      const b = this.keys[i + 1];
      if (t >= a.at && t <= b.at) {
        const k = (t - a.at) / (b.at - a.at);
        const moving = a.pose === 'walk';
        return { x: moving ? lerp(a.x, b.x, k) : a.x, y: moving ? lerp(a.y, b.y, k) : a.y, pose: a.pose };
      }
    }
    return null;
  }

  blocks(): Interval[] {
    return this.blockList;
  }

  hitObstacle(x: number, y: number, t: number): ObstacleHit | null {
    const p = this.pose(t);
    if (p && inRect(x, y, p.x, p.y, CatEvent.W, CatEvent.H)) return { kind: 'miss', label: 'にゃっ！' };
    return null;
  }

  visual(t: number): EventVisual | null {
    const p = this.pose(t);
    if (!p) return null;
    const goingRight = this.keys.some((key, i) => {
      const next = this.keys[i + 1];
      return next && t >= key.at && t <= next.at && next.x > key.x;
    });
    return { kind: 'cat', x: p.x, y: p.y, w: CatEvent.W, h: CatEvent.H, pose: p.pose, flip: p.pose === 'walk' ? !goingRight : this.flipSide };
  }
}

// ---------------------------------------------------------------------------
// E19 全員で鐘を叩く：参拝客といっしょに 0.65秒 間隔で10打。成功1回ごとにボーナス（ペナルティなし）
// ---------------------------------------------------------------------------
export class CrowdEvent extends BeatCountEvent {
  protected readonly beats = 10;
  private hits = 0;
  constructor(ctx: EventContext) {
    super(D.E19, ctx);
  }
  protected onCount(_ctx: EventContext, j: Judgement): void {
    if (j !== 'MISS') this.hits++;
  }
  intervalMs(_base: number, t: number): number | null {
    return t >= this.effectStart ? 650 : null;
  }
  outcome(): EventOutcome {
    return this.hits > 0 ? 'success' : 'fail';
  }
  rewardAmount(): number {
    return this.def.reward * this.hits;
  }
  visual(t: number): EventVisual | null {
    return t < this.effectStart ? null : { kind: 'crowd', hits: this.hits };
  }
}

export function createEvent(id: EventId, ctx: EventContext): GameEvent {
  switch (id) {
    case 'E01': return new BellEscapeEvent(ctx);
    case 'E02': return new MochiEvent(ctx);
    case 'E03': return new SleepEvent(ctx);
    case 'E04': return new SpaceEvent(ctx);
    case 'E05': return new TemptationEvent(ctx);
    case 'E06': return new FlipEvent(ctx);
    case 'E07': return new SplitEvent(ctx);
    case 'E08': return new SuperMonkEvent(ctx);
    case 'E09': return new ClearBellEvent(ctx);
    case 'E10': return new SlowEvent(ctx);
    case 'E11': return new RushEvent(ctx);
    case 'E12': return new GiantEvent(ctx);
    case 'E13': return new BombEvent(ctx);
    case 'E14': return new OtoshidamaEvent(ctx);
    case 'E15': return new RunawayEvent(ctx);
    case 'E16': return new ClonesEvent(ctx);
    case 'E17': return new DarkEvent(ctx);
    case 'E18': return new CatEvent(ctx);
    case 'E19': return new CrowdEvent(ctx);
    case 'E20': return new BossEvent(ctx);
  }
}
