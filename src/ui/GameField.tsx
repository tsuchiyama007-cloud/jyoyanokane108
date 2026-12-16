/**
 * ゲーム画面の絵（鐘楼・鐘・住職・イベント・判定表示・緊急チャレンジ）。
 * engine.view() の値だけを見て描く。ゲームのルールはここに書かない。
 */
import { memo, type ReactNode } from 'react';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { BellId, MonkId } from '../collection/items';
import { FIELD } from '../game/config';
import type { GameView } from '../game/GameEngine';
import type { EventVisual } from '../game/events/types';
import { Bell, BellOutline, Bomb, Bonnou, Cat, Mochi, Monk, Pochi, Temptation, Villager, type BellFaceKind, type MonkPose } from './art/characters';
import { C } from './art/palette';

const W = FIELD.width;
const H = FIELD.height;
const BY = FIELD.bellY;
const MONK_Y = 488;

/** 背景（変化しない部分。一度だけ作る） */
const Backdrop = memo(function Backdrop() {
  const stars = Array.from({ length: 26 }, (_, i) => ({ x: (i * 97) % W, y: 8 + ((i * 53) % 150), r: 1 + (i % 3) * 0.6 }));
  return (
    <G>
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.night1} />
          <Stop offset="0.7" stopColor={C.night2} />
          <Stop offset="1" stopColor={C.night3} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={W} height={H} fill="url(#sky)" />
      {stars.map((s, i) => (
        <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill={C.snow} opacity={0.55} />
      ))}
      <Circle cx={300} cy={118} r={24} fill="#fff1b8" opacity={0.9} />
      <Circle cx={310} cy={110} r={22} fill={C.night2} opacity={0.9} />
      <Path d={`M 0 520 Q 90 506 180 514 Q 270 522 360 508 L 360 ${H} L 0 ${H} Z`} fill="#e9e6f7" />
      <Path d={`M 0 520 Q 90 506 180 514 Q 270 522 360 508`} fill="none" stroke="#c9c3e6" strokeWidth={3} />
      <Rect x={10} y={66} width={16} height={460} fill={C.wood} stroke={C.ink} strokeWidth={3} />
      <Rect x={W - 26} y={66} width={16} height={460} fill={C.wood} stroke={C.ink} strokeWidth={3} />
      <Rect x={4} y={70} width={W - 8} height={16} fill={C.woodDark} stroke={C.ink} strokeWidth={3} />
      <Path d={`M -10 66 Q 60 52 100 20 L 260 20 Q 300 52 370 66 Q 300 60 180 60 Q 60 60 -10 66 Z`} fill={C.roof} stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
      <Path d={`M 100 20 L 260 20`} stroke={C.roofEdge} strokeWidth={6} />
      <Circle cx={180} cy={14} r={7} fill={C.gold} stroke={C.ink} strokeWidth={2.5} />
      <Path d={`M 104 22 Q 140 14 180 20 Q 220 14 256 22`} fill="none" stroke={C.snow} strokeWidth={5} strokeLinecap="round" />
      {[44, W - 44].map((x) => (
        <G key={x} transform={`translate(${x} 104)`}>
          <Line x1={0} y1={-18} x2={0} y2={-6} stroke={C.ink} strokeWidth={2} />
          <Rect x={-12} y={-6} width={24} height={30} rx={11} fill={C.red} stroke={C.ink} strokeWidth={2.5} />
          <Rect x={-8} y={-8} width={16} height={4} fill={C.ink} />
          <Rect x={-8} y={22} width={16} height={4} fill={C.ink} />
        </G>
      ))}
    </G>
  );
});

function Snow({ t, speed = 1 }: { t: number; speed?: number }) {
  const flakes = [];
  for (let i = 0; i < 22; i++) {
    const sp = (18 + (i % 5) * 7) * speed;
    const y = (((t / 1000) * sp + i * 41) % (H + 20)) - 10;
    const x = ((i * 67) % W) + Math.sin(t / 900 + i) * 10;
    flakes.push(<Circle key={i} cx={x} cy={y} r={1.6 + (i % 3) * 0.7} fill={C.snow} opacity={0.8} />);
  }
  return <G>{flakes}</G>;
}

function OutlinedText({ x, y, size, color, children, opacity = 1 }: { x: number; y: number; size: number; color: string; children: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      <SvgText x={x} y={y} fontSize={size} fontWeight="900" fill={C.ink} stroke={C.ink} strokeWidth={6} strokeLinejoin="round" textAnchor="middle">
        {children}
      </SvgText>
      <SvgText x={x} y={y} fontSize={size} fontWeight="900" fill={color} textAnchor="middle">
        {children}
      </SvgText>
    </G>
  );
}

/** 鐘の手前・上に描くイベントの物 */
function EventLayer({ v, t }: { v: EventVisual; t: number }) {
  switch (v.kind) {
    case 'mochi':
      if (v.incoming) {
        const blink = Math.floor(t / 150) % 2 === 0;
        return (
          <G transform={`translate(${v.x} ${v.y})`} opacity={blink ? 1 : 0.4}>
            <Circle cx={0} cy={0} r={16} fill={C.red} stroke={C.ink} strokeWidth={2.5} />
            <SvgText x={0} y={7} fontSize={20} fontWeight="bold" fill="#fff" textAnchor="middle">!</SvgText>
            <Path d={v.dir === 1 ? 'M 20 0 L 34 0 M 28 -7 L 35 0 L 28 7' : 'M -20 0 L -34 0 M -28 -7 L -35 0 L -28 7'} stroke={C.goldLight} strokeWidth={4} strokeLinecap="round" fill="none" />
          </G>
        );
      }
      return (
        <G transform={`translate(${v.x} ${v.y}) rotate(${Math.sin(t / 90) * 4})`}>
          <Mochi w={v.w} h={v.h} />
        </G>
      );
    case 'cat':
      return (
        <G transform={`translate(${v.x} ${v.y}) scale(${v.flip ? -1 : 1} 1)`}>
          <Cat pose={v.pose} />
        </G>
      );
    case 'fakes':
      return (
        <G>
          {v.items.map((it, i) => (
            <G key={`${it.type}-${i}`} transform={`translate(${it.x} ${it.y + Math.sin(t / 220 + i * 2) * 4})`}>
              <Temptation type={it.type} r={it.r} />
              <SvgText x={0} y={it.r + 18} fontSize={12} fontWeight="bold" fill={C.goldLight} textAnchor="middle">{it.label}</SvgText>
            </G>
          ))}
        </G>
      );
    case 'bomb': {
      const shake = v.left <= 2 && !v.defused ? Math.sin(t / 30) * 3 : 0;
      if (v.exploded) {
        const k = (t % 600) / 600;
        return (
          <G transform={`translate(${v.x} ${v.y})`}>
            <Path d="M 0 -50 L 12 -16 L 48 -24 L 22 4 L 44 34 L 8 22 L 0 54 L -10 22 L -46 32 L -22 2 L -50 -26 L -12 -16 Z" fill={C.gold} stroke={C.red} strokeWidth={4} opacity={1 - k * 0.5} />
            <OutlinedText x={0} y={8} size={22} color={C.red}>ドカーン！</OutlinedText>
          </G>
        );
      }
      return (
        <G transform={`translate(${v.x + shake} ${v.y})`}>
          <Bomb fuse={v.left / 7} />
          <OutlinedText x={70} y={6} size={16} color={v.defused ? C.good : C.goldLight}>{v.defused ? '解除！' : `あと${v.need}回`}</OutlinedText>
        </G>
      );
    }
    case 'otoshidama':
      if (v.taken) return null;
      return (
        <G transform={`translate(${v.x} ${v.y}) rotate(${Math.sin(t / 200) * 8})`}>
          <Circle cx={0} cy={0} r={v.r + 10} fill={C.goldLight} opacity={0.35 + Math.sin(t / 120) * 0.15} />
          <Pochi />
        </G>
      );
    case 'crowd':
      return (
        <G>
          {[
            [56, 470, '#e87d5b', false],
            [304, 470, '#5b9be8', true],
            [100, 500, '#7cc46b', false],
            [262, 500, '#e8c25b', true],
          ].map(([x, y, c, f], i) => (
            <G key={i} transform={`translate(${x} ${(y as number) - Math.abs(Math.sin(t / 160 + i)) * 8}) scale(0.8)`}>
              <Villager color={c as string} flip={f as boolean} />
            </G>
          ))}
          <OutlinedText x={180} y={404} size={18} color={C.goldLight}>{`みんなで ${v.hits}回！`}</OutlinedText>
        </G>
      );
    default:
      return null;
  }
}

const POPUP_COLOR: Record<string, string> = {
  PERFECT: C.gold,
  GOOD: C.good,
  MISS: C.miss,
  bonus: C.goldLight,
  'event-ok': C.goldLight,
  'event-ng': '#ffb3b3',
  info: C.snow,
};

/** 判定の表示（色だけでなく、文字と形でも区別する：GAME_SPEC 4.2） */
function PopupIcon({ kind }: { kind: string }) {
  if (kind === 'PERFECT') return <Path d="M 0 -11 L 3 -3 L 11 -3 L 5 2 L 7 10 L 0 5 L -7 10 L -5 2 L -11 -3 L -3 -3 Z" fill={C.gold} stroke={C.ink} strokeWidth={2} />;
  if (kind === 'GOOD') return <Circle cx={0} cy={0} r={8} fill="none" stroke={C.good} strokeWidth={4} />;
  if (kind === 'MISS') return <Path d="M -7 -7 L 7 7 M 7 -7 L -7 7" stroke={C.miss} strokeWidth={4} strokeLinecap="round" />;
  return null;
}

/** PERFECT のきらきら */
function Sparkles({ x, y, age }: { x: number; y: number; age: number }) {
  const k = Math.min(1, age / 450);
  return (
    <G opacity={1 - k}>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        const r = 70 + k * 60;
        return (
          <Path
            key={i}
            d="M 0 -6 L 2 -2 L 6 0 L 2 2 L 0 6 L -2 2 L -6 0 L -2 -2 Z"
            fill={i % 2 ? C.goldLight : '#fff'}
            transform={`translate(${x + Math.cos(a) * r} ${y + Math.sin(a) * r}) scale(${1.4 - k})`}
          />
        );
      })}
    </G>
  );
}

function BossBody({ v, t }: { v: Extract<EventVisual, { kind: 'boss' }>; t: number }) {
  const bob = Math.sin(t / 300) * 4;
  return (
    <G>
      <G transform={`translate(180 ${118 + bob}) scale(1.7)`}>
        <Bonnou king mood={v.defeated ? 'dizzy' : 'angry'} />
      </G>
      {/* 体力（成功した段階ごとに1つ減る） */}
      <G transform="translate(52 150)">
        {[0, 1, 2].map((i) => (
          <Path
            key={i}
            d="M 0 4 C -8 -6 -16 2 0 14 C 16 2 8 -6 0 4 Z"
            transform={`translate(0 ${i * 22}) scale(1.2)`}
            fill={i < v.hp ? C.red : '#555'}
            stroke={C.ink}
            strokeWidth={2}
          />
        ))}
      </G>
    </G>
  );
}

/** ボスのビームと段階の表示（鐘より手前に描く） */
function BossFront({ v, t, bellX }: { v: Extract<EventVisual, { kind: 'boss' }>; t: number; bellX: number }) {
  return (
    <G>
      {v.beam === 'warn' ? (
        <G opacity={Math.floor(t / 120) % 2 ? 0.9 : 0.4}>
          <Rect x={bellX - 50} y={150} width={100} height={190} fill="#ff3b3b" opacity={0.15} stroke={C.red} strokeWidth={4} strokeDasharray="10 8" />
          <OutlinedText x={bellX} y={396} size={18} color="#ffb3b3">ビーム来るぞ！叩くな！</OutlinedText>
        </G>
      ) : null}
      {v.beam === 'fire' ? (
        <G>
          <Rect x={bellX - 50} y={140} width={100} height={210} fill="#c45cff" opacity={0.7} />
          <Rect x={bellX - 22} y={140} width={44} height={210} fill="#fff" opacity={0.85} />
          <OutlinedText x={bellX} y={396} size={22} color="#e9b3ff">ビーーーム！</OutlinedText>
        </G>
      ) : null}
      {v.banner ? (
        <G>
          <Rect x={30} y={344} width={300} height={36} rx={10} fill={C.bonnouDark} stroke={C.ink} strokeWidth={3} />
          <SvgText x={180} y={368} fontSize={16} fontWeight="900" fill="#fff" textAnchor="middle">{v.banner}</SvgText>
        </G>
      ) : null}
    </G>
  );
}

export interface FieldOptions {
  firstPlay: boolean;
  monkSkin: MonkId;
  bellSkin: BellId;
  shake: boolean;
}

export function GameField({ view, firstPlay, monkSkin, bellSkin, shake: allowShake }: { view: GameView } & FieldOptions) {
  const t = view.t;
  const has = (k: EventVisual['kind']) => view.visuals.some((v) => v.kind === k);
  const find = <K extends EventVisual['kind']>(k: K) => view.visuals.find((v) => v.kind === k) as Extract<EventVisual, { kind: K }> | undefined;
  const sleeping = find('sleep');
  const split = find('split');
  const clones = find('clones');
  const boss = find('boss');
  const rush = find('rush');
  const space = has('space');
  const flip = has('flip');
  const dark = has('dark');
  const clear = has('clear');
  const slow = has('slow');
  const superMonk = has('super');
  const emergency = view.emergency;

  const k = Math.min(1, view.sinceStrike / 420);
  const swing = view.sinceStrike < 420 ? Math.sin(k * 22) * 7 * (1 - k) : 0;
  const face: BellFaceKind =
    view.sinceStrike < 220 ? 'hit' : sleeping?.state === 'sleep' ? 'sleepy' : has('escape') ? 'sly' : 'happy';
  const monkPose: MonkPose =
    view.status === 'gameover' ? 'sad' : view.status === 'cleared' ? 'happy' : sleeping ? sleeping.state : view.sinceStrike < 200 ? 'strike' : 'idle';
  const bx = view.bellX;
  const bob = Math.sin(t / 600) * 1.5;
  const visualScale = view.bellScale * (split ? 0.78 : 1);
  const bellY = space ? 112 + Math.sin(t / 250) * 6 : BY + bob;
  const bellDrawScale = space ? 0.55 : visualScale;
  const ringScale = view.bellScale;
  const fieldShake = allowShake && view.sinceMiss < 260 ? Math.sin(view.sinceMiss / 18) * 4 * (1 - view.sinceMiss / 260) : 0;

  // 上下逆転のときは、背景・住職・雪だけを反転する（鐘と当たり判定は元のまま）
  const flipWrap = (node: ReactNode) => (flip ? <G transform={`translate(0 ${H}) scale(1 -1)`}>{node}</G> : node);

  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
      <G transform={`translate(${fieldShake} 0)`}>
        {flipWrap(
          <G>
            <Backdrop />
            <Snow t={t} speed={slow ? 0.25 : rush ? 3 : 1} />
          </G>,
        )}
        {slow ? <Rect x={0} y={0} width={W} height={H} fill="#5ab4ff" opacity={0.16} /> : null}
        {rush ? (
          <G opacity={0.5}>
            {Array.from({ length: 10 }, (_, i) => {
              const y = (i * 61 + (t / 2) * (1 + rush.level)) % H;
              return <Line key={i} x1={0} y1={y} x2={W} y2={y - 30} stroke="#fff" strokeWidth={2} opacity={0.4} />;
            })}
          </G>
        ) : null}

        {boss ? <BossBody v={boss} t={t} /> : null}

        {/* 住職（分身中は3人） */}
        {clones ? (
          clones.xs.map((x, i) => (
            <G key={i}>
              <G transform={`translate(${x} ${MONK_Y}) scale(0.78)`}>
                {i === clones.real ? <Circle cx={0} cy={10} r={58} fill={C.goldLight} opacity={0.3 + Math.sin(t / 100) * 0.15} /> : null}
                <Monk pose="idle" skin={monkSkin} />
                {i === clones.real ? (
                  <G>
                    <Circle cx={-2} cy={38} r={13} fill="none" stroke={C.gold} strokeWidth={5} opacity={0.7 + Math.sin(t / 90) * 0.3} />
                    <Path d="M -20 -60 Q 0 -72 20 -60" fill="none" stroke={C.gold} strokeWidth={5} strokeLinecap="round" />
                  </G>
                ) : null}
                {i !== clones.real ? <Path d="M 30 40 Q 50 30 44 10 Q 56 26 40 48 Z" fill={C.bonnou} stroke={C.ink} strokeWidth={2} /> : null}
              </G>
              {clones.count[i] ? (
                <G>
                  <Rect x={x - 32} y={402} width={64} height={28} rx={12} fill={C.paper} stroke={C.ink} strokeWidth={2.5} />
                  <SvgText x={x} y={422} fontSize={15} fontWeight="900" fill={clones.count[i] === 'ドン！' ? C.red : C.ink} textAnchor="middle">
                    {clones.count[i]}
                  </SvgText>
                </G>
              ) : null}
            </G>
          ))
        ) : (
          flipWrap(
            <G transform={`translate(180 ${MONK_Y + (monkPose === 'idle' ? Math.sin(t / 400) * 1.5 : 0)})`}>
              {superMonk ? <Circle cx={0} cy={0} r={60 + Math.sin(t / 80) * 6} fill={C.goldLight} opacity={0.35} /> : null}
              <Monk pose={superMonk && view.sinceStrike < 200 ? 'strike' : monkPose} skin={superMonk ? 'gold' : monkSkin} />
            </G>,
          )
        )}
        {superMonk ? <OutlinedText x={180} y={430} size={18} color={C.goldLight}>テンポUP！</OutlinedText> : null}
        {sleeping?.state === 'sleep'
          ? [0, 1, 2].map((i) => {
              const p = (t / 900 + i / 3) % 1;
              return (
                <SvgText key={i} x={212 + p * 30} y={450 - p * 50} fontSize={16 + i * 4} fontWeight="900" fill={C.snow} opacity={1 - p}>
                  Z
                </SvgText>
              );
            })
          : null}
        {sleeping?.state === 'wake' ? <OutlinedText x={180} y={430} size={44} color={C.red}>!</OutlinedText> : null}

        {/* 真っ暗：背景と住職を暗くする（鐘の輪郭と目印は、この上に描く） */}
        {dark ? <Rect x={0} y={0} width={W} height={H} fill="#05040d" opacity={0.86} /> : null}

        {/* 移動先の予告（点線の鐘） */}
        {view.ghostX !== null ? (
          <G transform={`translate(${view.ghostX} ${BY})`}>
            <G transform={`scale(${split ? 0.78 : 1})`}>
              <Bell dashed />
            </G>
            {split ? <OutlinedText x={0} y={-60} size={22} color={C.gold}>★</OutlinedText> : null}
            <SvgText x={0} y={110} fontSize={14} fontWeight="bold" fill={C.goldLight} textAnchor="middle">
              {view.events.some((e) => e.id === 'E15') ? 'とまる' : 'つぎはここ'}
            </SvgText>
          </G>
        ) : null}

        {/* 分裂：偽物の鐘 */}
        {split?.fakeXs.map((x) => (
          <G key={x} transform={`translate(${x} ${BY + bob}) scale(0.78)`}>
            <Bell face="sly" skin={bellSkin} />
          </G>
        ))}

        {/* 宇宙へ：地面の影（ここを叩く） */}
        {space ? (
          <G>
            <Circle cx={bx} cy={BY} r={FIELD.bellRadius} fill="#000" opacity={0.28} />
            <G transform={`translate(${bx} ${BY})`}>
              <Bell dashed />
            </G>
            <OutlinedText x={bx} y={BY + 98} size={15} color={C.goldLight}>影を叩け！</OutlinedText>
          </G>
        ) : null}

        {/* 綱と鐘 */}
        {!space ? (
          <G>
            <Line x1={bx} y1={86} x2={bx} y2={bellY - 92 * visualScale} stroke={C.ink} strokeWidth={5} />
            <Line x1={bx} y1={86} x2={bx} y2={bellY - 92 * visualScale} stroke="#c9a46a" strokeWidth={2.5} />
          </G>
        ) : null}
        {(view.status === 'playing' || view.status === 'emergency') && !space ? (
          <Circle
            cx={bx}
            cy={BY}
            r={(FIELD.bellRadius + 10) * ringScale}
            fill="none"
            stroke={C.goldLight}
            strokeWidth={dark ? 3 : 2}
            strokeDasharray="4 6"
            opacity={view.ring !== null || dark ? 0.9 : 0.25}
          />
        ) : null}
        <G transform={`translate(${bx} ${bellY}) scale(${bellDrawScale}) translate(0 -96) rotate(${swing}) translate(0 96)`}>
          {space ? <Path d="M -24 82 L 0 140 L 24 82 Z" fill={C.mikan} stroke={C.red} strokeWidth={4} opacity={0.6 + Math.sin(t / 40) * 0.4} /> : null}
          <Bell face={face} skin={bellSkin} opacity={clear ? 0.12 : dark ? 0.35 : 1} />
          {clear || dark ? <BellOutline color={C.goldLight} width={dark ? 5 : 3} /> : null}
          {flip ? <Rect x={-80} y={-110} width={160} height={200} rx={14} fill="none" stroke={C.goldLight} strokeWidth={5} opacity={0.6 + Math.sin(t / 120) * 0.3} /> : null}
          {split ? <OutlinedText x={0} y={-58} size={30} color={C.gold}>★</OutlinedText> : null}
        </G>

        {/* 鳴った波紋・PERFECT のきらきら */}
        {view.sinceStrike < 520
          ? [0, 1].map((i) => {
              const kk = Math.min(1, view.sinceStrike / 520 + i * 0.25);
              return <Circle key={i} cx={bx} cy={BY} r={(FIELD.bellRadius + 10) * ringScale + kk * 60} fill="none" stroke={C.goldLight} strokeWidth={3 * (1 - kk)} opacity={1 - kk} />;
            })
          : null}
        {view.sinceStrike < 450 && view.popups.some((p) => p.kind === 'PERFECT' && t - p.at < 450) ? <Sparkles x={bx} y={BY} age={view.sinceStrike} /> : null}
        {view.sinceStrike < 380 ? (
          <SvgText x={bx + 62} y={BY + 30 - view.sinceStrike / 20} fontSize={20} fontWeight="900" fill={C.goldLight} opacity={1 - view.sinceStrike / 380}>
            ゴーン
          </SvgText>
        ) : null}

        {/* 近づいてくる輪（点線の円に重なったら叩く） */}
        {view.ring !== null ? (
          <Circle
            cx={emergency ? FIELD.centerX : bx}
            cy={BY}
            r={(FIELD.bellRadius + 10) * ringScale * (1 + Math.max(0, 1 - view.ring) * 1.1)}
            fill="none"
            stroke={emergency ? '#ff6b6b' : C.gold}
            strokeWidth={5}
            opacity={Math.min(1, 0.35 + view.ring)}
          />
        ) : null}

        {boss ? <BossFront v={boss} t={t} bellX={bx} /> : null}
        {view.visuals.map((v, i) => (
          <EventLayer key={`${v.kind}-${i}`} v={v} t={t} />
        ))}
        {slow ? <OutlinedText x={180} y={392} size={20} color="#bfe3ff">す〜ろ〜</OutlinedText> : null}
        {rush ? <OutlinedText x={180} y={392} size={20} color={C.goldLight}>{`SPEED ×${(850 / view.tempo).toFixed(1)}`}</OutlinedText> : null}

        {/* 緊急チャレンジ */}
        {emergency ? (
          <G>
            <Rect x={0} y={0} width={W} height={H} fill="#7a0f2a" opacity={0.35 + Math.sin(t / 150) * 0.08} />
            {[0, 1, 2, 3, 4].map((i) => {
              const a = t / 700 + (i / 5) * Math.PI * 2;
              return (
                <G key={i} transform={`translate(${180 + Math.cos(a) * 140} ${BY + Math.sin(a) * 150}) scale(0.8)`}>
                  <Bonnou mood="angry" />
                </G>
              );
            })}
            <OutlinedText x={180} y={120} size={30} color="#ff8a8a">煩悩大爆発！</OutlinedText>
            <OutlinedText x={180} y={150} size={16} color={C.snow}>赤い輪に合わせて3回たたけ！</OutlinedText>
            {[0, 1, 2].map((i) => (
              <Circle key={i} cx={150 + i * 30} cy={385} r={10} fill={i < emergency.done ? C.gold : '#333'} stroke={C.ink} strokeWidth={2.5} />
            ))}
            <Rect x={60} y={410} width={240} height={12} rx={6} fill="#2a2350" stroke={C.ink} strokeWidth={2} />
            <Rect x={60} y={410} width={240 * (emergency.leftMs / 5000)} height={12} rx={6} fill={C.red} />
            <SvgText x={180} y={446} fontSize={14} fontWeight="900" fill={C.snow} textAnchor="middle">{`のこり ${(emergency.leftMs / 1000).toFixed(1)}秒`}</SvgText>
          </G>
        ) : null}
        {view.sinceRevive < 1400 ? (
          <G opacity={1 - view.sinceRevive / 1400}>
            <Circle cx={180} cy={BY} r={60 + view.sinceRevive / 5} fill={C.goldLight} opacity={0.4} />
            <OutlinedText x={180} y={BY - 110} size={36} color={C.goldLight}>復活！</OutlinedText>
          </G>
        ) : null}

        {/* 判定・報酬の表示 */}
        {view.popups.map((p) => {
          const age = t - p.at;
          const kk = Math.min(1, age / 900);
          const y = p.y - kk * 28;
          const color = POPUP_COLOR[p.kind] ?? C.snow;
          const size = p.kind === 'PERFECT' ? 30 : p.kind === 'GOOD' || p.kind === 'MISS' ? 26 : 22;
          return (
            <G key={p.id} opacity={1 - kk * kk}>
              {p.kind === 'PERFECT' || p.kind === 'GOOD' || p.kind === 'MISS' ? (
                <G transform={`translate(${p.x - p.text.length * size * 0.33 - 14} ${y - size * 0.35})`}>
                  <PopupIcon kind={p.kind} />
                </G>
              ) : null}
              <OutlinedText x={p.x} y={y} size={size} color={color}>{p.text}</OutlinedText>
              {p.sub ? <OutlinedText x={p.x} y={y + 22} size={15} color={C.snow}>{p.sub}</OutlinedText> : null}
            </G>
          );
        })}

        {/* カウントダウン */}
        {view.status === 'intro' ? (
          <G>
            <OutlinedText x={180} y={BY + 20} size={72} color={C.goldLight}>
              {view.introLeftMs > 1600 ? '3' : view.introLeftMs > 800 ? '2' : '1'}
            </OutlinedText>
            <Rect x={30} y={374} width={300} height={firstPlay ? 70 : 40} rx={14} fill={C.paper} stroke={C.ink} strokeWidth={3} />
            <SvgText x={180} y={400} fontSize={16} fontWeight="bold" fill={C.ink} textAnchor="middle">輪っかが点線に重なったら鐘をタップ！</SvgText>
            {firstPlay ? <SvgText x={180} y={428} fontSize={13} fill={C.inkSoft} textAnchor="middle">ミスすると煩悩ゲージがたまるよ</SvgText> : null}
          </G>
        ) : null}
      </G>
    </Svg>
  );
}
