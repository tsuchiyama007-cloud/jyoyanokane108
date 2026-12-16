// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/**
 * イベントの抽選（GAME_SPEC 7.2）と、難易度の微調整（GAME_SPEC 6.1）。
 * 乱数は外から渡すので、同じシードなら同じイベント順になる（テスト・デイリーチャレンジ用）。
 */
import { BOSS, DIFFICULTY, EVENT_SCHEDULE, PHASES } from '../config.ts';
import type { Rng } from '../rng.ts';
import { canCoexist, EVENT_DEFINITIONS, EVENT_IDS } from './definitions.ts';
import type { EventDefinition, EventId } from './types.ts';

export type Phase = 1 | 2 | 3;

/** 「次に鳴らすのが何回目の鐘か」からフェーズを決める */
export function phaseForNextHit(hits: number): Phase {
  const n = hits + 1;
  for (const p of PHASES) if (n <= p.lastHit) return p.phase;
  return 3;
}

export function phaseRules(phase: Phase) {
  return PHASES.find((p) => p.phase === phase)!;
}

export interface DrawInput {
  phase: Phase;
  hits: number;
  /** いま予告中・効果中のイベント */
  active: readonly EventDefinition[];
  /** 苦戦中は強度予算を減らす（難易度の微調整） */
  budgetPenalty?: number;
}

/** プレイヤーの調子（難易度の微調整に使う） */
export interface Condition {
  gauge: number;
  /** 直近の打鐘のMISSの割合（0〜1） */
  recentMissRate: number;
  /** 続けて失敗したイベントの数 */
  eventFailStreak: number;
}

export type Pressure = 'struggling' | 'normal' | 'cruising';

export function judgePressure(c: Condition): Pressure {
  if (c.gauge >= DIFFICULTY.struggleGauge || c.eventFailStreak >= 2 || c.recentMissRate >= DIFFICULTY.struggleMissRate) return 'struggling';
  if (c.gauge <= DIFFICULTY.cruiseGauge && c.recentMissRate === 0 && c.eventFailStreak === 0) return 'cruising';
  return 'normal';
}

export class EventDirector {
  private rng: Rng;
  private lastId: EventId | null = null;
  private lastStartHits: Partial<Record<EventId, number>> = {};
  /** 次にイベントを抽選する成功回数 */
  nextAt: number;
  /** ボスを出す成功回数（第三部の中） */
  readonly bossAt: number;
  bossStarted = false;
  /** プレイヤーの調子で難易度を変えるか（デイリーチャレンジでは false：GAME_SPEC 6.1・13.2） */
  readonly adaptive: boolean;
  pressure: Pressure = 'normal';

  constructor(rng: Rng, adaptive = true) {
    this.rng = rng;
    this.adaptive = adaptive;
    this.nextAt = rng.int(EVENT_SCHEDULE.firstAt.min, EVENT_SCHEDULE.firstAt.max);
    this.bossAt = rng.int(BOSS.atMin, BOSS.atMax);
  }

  /** 候補の一覧（GAME_SPEC 7.2 の 2〜7） */
  candidates({ phase, hits, active, budgetPenalty = 0 }: DrawInput): EventDefinition[] {
    const rules = phaseRules(phase);
    if (active.length >= rules.maxEvents) return []; // 6. 同時イベント上限
    const used = active.reduce((sum, d) => sum + d.intensity, 0);
    const budget = Math.max(1, rules.budget - budgetPenalty);
    return EVENT_IDS.map((id) => EVENT_DEFINITIONS[id]).filter((def) => {
      if (def.weight <= 0) return false; // ボスは抽選しない
      if (def.phaseFrom > phase) return false; // 2. 解禁済みのみ
      const last = this.lastStartHits[def.id];
      if (last !== undefined && hits - last < def.cooldownHits) return false; // 3. クールダウン
      if (!active.every((a) => canCoexist(a, def))) return false; // 4. 同時発生禁止
      if (def.id === this.lastId) return false; // 5. 同じイベントの連続を禁止
      if (used + def.intensity > budget) return false; // 7. 強度予算
      return true;
    });
  }

  /** 重み付き抽選。候補がなければ null（イベントなしで通常プレイを続ける） */
  draw(input: DrawInput): EventDefinition | null {
    const list = this.candidates({ ...input, budgetPenalty: input.budgetPenalty ?? (this.pressure === 'struggling' ? 1 : 0) });
    if (list.length === 0) return null;
    const w = (d: EventDefinition) => (d.phaseFrom === input.phase && input.phase > 1 ? d.weight * EVENT_SCHEDULE.newEventWeightBoost : d.weight);
    const total = list.reduce((s, d) => s + w(d), 0);
    let r = this.rng.next() * total;
    for (const def of list) {
      r -= w(def);
      if (r < 0) return def;
    }
    return list[list.length - 1];
  }

  /** イベントを始めたことを記録する */
  markStarted(id: EventId, hits: number): void {
    this.lastId = id;
    this.lastStartHits[id] = hits;
  }

  /** プレイヤーの調子を伝える（adaptive のときだけ反映） */
  setCondition(c: Condition): void {
    this.pressure = this.adaptive ? judgePressure(c) : 'normal';
  }

  /** 次の抽選タイミングを決める */
  scheduleNext(hits: number, phase: Phase, anyActive: boolean): void {
    const gap = EVENT_SCHEDULE.gap[phase];
    let next = hits + this.rng.int(gap.min, gap.max);
    // 第三部に入ったら、すぐ最初のイベントが来るようにする（第三部は短いので）
    const phase3Start = PHASES[1].lastHit + 1;
    if (hits < phase3Start && next > phase3Start + 1) next = Math.max(hits + 3, phase3Start + this.rng.int(0, 2));
    // 乱数の使い方は調子によらず同じにする（同じシードで同じ展開になりやすいように）
    const overlapRoll = this.rng.next();
    const overlapGap = this.rng.int(EVENT_SCHEDULE.overlapGap.min, EVENT_SCHEDULE.overlapGap.max);
    if (this.pressure === 'struggling') {
      next += DIFFICULTY.struggleExtraGap; // 苦戦中は間を空け、重ねない
    } else {
      if (this.pressure === 'cruising') next -= DIFFICULTY.cruiseGapCut;
      // 第二部以降は、イベント中に次のイベントを重ねることがある（イベント重複型）
      if (phase >= 2 && anyActive && overlapRoll < EVENT_SCHEDULE.overlapChance) next = hits + overlapGap;
    }
    this.nextAt = next;
  }

  /** 失敗の後は少し間を空けて立て直す時間をつくる（GAME_SPEC 7.5） */
  giveRecoveryTime(hits: number, minGap = 4): void {
    this.nextAt = Math.max(this.nextAt, hits + minGap);
  }
}
