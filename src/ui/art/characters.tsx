/**
 * 仮イラスト（オリジナル、SVG で描画）。正式素材に差し替えるときは ART_ASSET_LIST.md を参照。
 * どれも原点(0,0)を中心に描き、呼び出し側で translate する。
 */
import { Circle, Ellipse, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { BellId, MonkId } from '../../collection/items';
import { C } from './palette';

const S = 3; // 輪郭線の太さ
const SIL = '#120f26'; // シルエット（未解放）の色

export const BELL_PATH =
  'M -44 -74 Q -50 -78 -50 -70 L -54 40 Q -56 66 -66 74 Q -68 80 -60 80 L 60 80 Q 68 80 66 74 Q 56 66 54 40 L 50 -70 Q 50 -78 44 -74 Q 0 -86 -44 -74 Z';

const BELL_SKINS: Record<BellId, { body: string; dark: string; light: string; scale: number }> = {
  normal: { body: C.bronze, dark: C.bronzeDark, light: C.bronzeLight, scale: 1 },
  gold: { body: '#f2c14e', dark: '#c08d1f', light: '#fff0b0', scale: 1 },
  giant: { body: '#4f8f80', dark: '#33665a', light: '#86c3b3', scale: 1.12 },
  wood: { body: '#c58a52', dark: '#8a5a2e', light: '#e6b884', scale: 1 },
  space: { body: '#3b3470', dark: '#241f4f', light: '#9a8ff0', scale: 1 },
  plastic: { body: '#ff8fc1', dark: '#d95f97', light: '#ffd0e6', scale: 1 },
  mame: { body: C.bronze, dark: C.bronzeDark, light: C.bronzeLight, scale: 0.8 },
  nigeru: { body: '#6fb5a5', dark: C.bronzeDark, light: C.bronzeLight, scale: 1 },
};

export type BellFaceKind = 'happy' | 'hit' | 'sleepy' | 'sly';

/** 鐘（梵鐘）。face：表情、skin：着せ替え、silhouette：未解放の影 */
export function Bell({
  face = 'happy',
  dashed = false,
  skin = 'normal',
  silhouette = false,
  opacity = 1,
}: {
  face?: BellFaceKind;
  dashed?: boolean;
  skin?: BellId;
  silhouette?: boolean;
  opacity?: number;
}) {
  if (dashed) {
    return (
      <G opacity={0.75}>
        <Path d={BELL_PATH} fill="none" stroke={C.goldLight} strokeWidth={3} strokeDasharray="8 7" />
      </G>
    );
  }
  const k = BELL_SKINS[skin];
  const body = silhouette ? SIL : k.body;
  return (
    <G transform={`scale(${k.scale})`}>
      {skin === 'nigeru' && !silhouette ? (
        <G>
          <Path d="M -24 78 L -30 100 L -40 102" fill="none" stroke={C.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M 24 78 L 30 100 L 40 102" fill="none" stroke={C.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </G>
      ) : null}
      <G opacity={opacity}>
        <Path d="M -16 -78 Q -16 -96 0 -96 Q 16 -96 16 -78" fill="none" stroke={silhouette ? SIL : C.ink} strokeWidth={10} strokeLinecap="round" />
        {!silhouette ? <Path d="M -16 -78 Q -16 -96 0 -96 Q 16 -96 16 -78" fill="none" stroke={k.dark} strokeWidth={5} strokeLinecap="round" /> : null}
        <Path d={BELL_PATH} fill={body} stroke={silhouette ? SIL : C.ink} strokeWidth={S} strokeLinejoin="round" />
        {silhouette ? (
          <SvgText x={0} y={18} fontSize={44} fontWeight="900" fill="#4a4478" textAnchor="middle">
            ?
          </SvgText>
        ) : (
          <G>
            <Path d="M -40 -50 Q -46 0 -40 40" fill="none" stroke={k.light} strokeWidth={8} strokeLinecap="round" opacity={0.7} />
            <Line x1={-52} y1={-34} x2={52} y2={-34} stroke={k.dark} strokeWidth={3} />
            <Line x1={-56} y1={44} x2={56} y2={44} stroke={k.dark} strokeWidth={3} />
            {skin === 'wood' ? (
              <Path d="M -30 -20 Q -20 0 -30 30 M 20 -24 Q 30 0 20 34" fill="none" stroke={k.dark} strokeWidth={2} opacity={0.7} />
            ) : null}
            {skin === 'space'
              ? [[-30, -10], [32, -18], [-16, 30], [26, 26], [4, -46]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={2} fill="#fff" />)
              : [-30, -15, 0, 15, 30].map((x) => <Circle key={x} cx={x} cy={-52} r={3.4} fill={k.dark} />)}
            <Circle cx={0} cy={62} r={9} fill={k.dark} stroke={C.ink} strokeWidth={2} />
            <BellFace face={face} />
          </G>
        )}
      </G>
    </G>
  );
}

/** 鐘の輪郭だけ（透明化・真っ暗のときの目印） */
export function BellOutline({ color = C.goldLight, width = 4 }: { color?: string; width?: number }) {
  return <Path d={BELL_PATH} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" />;
}

function BellFace({ face }: { face: BellFaceKind }) {
  const y = 4;
  return (
    <G>
      <Ellipse cx={-28} cy={y + 14} rx={9} ry={5} fill={C.blush} opacity={0.8} />
      <Ellipse cx={28} cy={y + 14} rx={9} ry={5} fill={C.blush} opacity={0.8} />
      {face === 'hit' ? (
        <G>
          <Path d={`M -24 ${y - 6} L -14 ${y} L -24 ${y + 6}`} fill="none" stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
          <Path d={`M 24 ${y - 6} L 14 ${y} L 24 ${y + 6}`} fill="none" stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
          <Ellipse cx={0} cy={y + 18} rx={7} ry={8} fill={C.ink} />
        </G>
      ) : face === 'sleepy' ? (
        <G>
          <Path d={`M -26 ${y} Q -19 ${y + 5} -12 ${y}`} fill="none" stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" />
          <Path d={`M 12 ${y} Q 19 ${y + 5} 26 ${y}`} fill="none" stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" />
          <Path d={`M -5 ${y + 16} Q 0 ${y + 13} 5 ${y + 16}`} fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
        </G>
      ) : face === 'sly' ? (
        <G>
          <Path d={`M -27 ${y - 2} L -12 ${y + 2}`} stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" />
          <Circle cx={-18} cy={y + 5} r={3.5} fill={C.ink} />
          <Path d={`M 27 ${y - 2} L 12 ${y + 2}`} stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" />
          <Circle cx={18} cy={y + 5} r={3.5} fill={C.ink} />
          <Path d={`M -8 ${y + 15} Q 0 ${y + 22} 10 ${y + 13}`} fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
        </G>
      ) : (
        <G>
          <Ellipse cx={-19} cy={y} rx={4.5} ry={6} fill={C.ink} />
          <Ellipse cx={19} cy={y} rx={4.5} ry={6} fill={C.ink} />
          <Circle cx={-17.5} cy={y - 2} r={1.6} fill="#fff" />
          <Circle cx={20.5} cy={y - 2} r={1.6} fill="#fff" />
          <Path d={`M -7 ${y + 13} Q 0 ${y + 21} 7 ${y + 13}`} fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
        </G>
      )}
    </G>
  );
}

const MONK_SKINS: Record<MonkId, { robe: string; kesa: string; skin: string }> = {
  normal: { robe: C.robe, kesa: C.kesa, skin: C.skin },
  muscle: { robe: C.robe, kesa: C.kesa, skin: '#f0b48a' },
  gold: { robe: '#e0a92e', kesa: '#fff1a8', skin: C.skin },
  cat: { robe: '#6b8f5b', kesa: '#f6d36b', skin: C.skin },
  robo: { robe: '#7a8494', kesa: '#4fc3f7', skin: '#c9d3df' },
  maou: { robe: '#4a2a6a', kesa: '#c0392b', skin: '#e9d6ff' },
};

export type MonkPose = 'idle' | 'strike' | 'sleep' | 'wake' | 'sad' | 'happy';

/** 住職 */
export function Monk({ pose = 'idle', skin = 'normal', silhouette = false }: { pose?: MonkPose; skin?: MonkId; silhouette?: boolean }) {
  const k = MONK_SKINS[skin];
  const robe = silhouette ? SIL : k.robe;
  const kesa = silhouette ? SIL : k.kesa;
  const face = silhouette ? SIL : k.skin;
  const line = silhouette ? SIL : C.ink;
  const asleep = pose === 'sleep';
  const tilt = asleep ? 'rotate(-12)' : '';
  const armsUp = pose === 'strike' || pose === 'happy';
  const armW = skin === 'muscle' ? 20 : 9;
  return (
    <G>
      {skin === 'gold' && !silhouette ? <Circle cx={0} cy={-6} r={64} fill={C.goldLight} opacity={0.25} /> : null}
      <Path d="M -38 60 Q -42 10 -22 2 L 22 2 Q 42 10 38 60 Z" fill={robe} stroke={line} strokeWidth={S} strokeLinejoin="round" />
      <Path d="M -20 4 L 30 56 L 14 60 L -26 14 Z" fill={kesa} stroke={line} strokeWidth={2.5} strokeLinejoin="round" />
      {armsUp ? (
        <G>
          {[-1, 1].map((d) => (
            <G key={d}>
              <Path d={`M ${24 * d} 14 Q ${46 * d} -6 ${40 * d} -26`} fill="none" stroke={line} strokeWidth={armW + 5} strokeLinecap="round" />
              <Path d={`M ${24 * d} 14 Q ${46 * d} -6 ${40 * d} -26`} fill="none" stroke={skin === 'muscle' ? face : robe} strokeWidth={armW} strokeLinecap="round" />
              <Circle cx={40 * d} cy={-30} r={8} fill={face} stroke={line} strokeWidth={2.5} />
            </G>
          ))}
        </G>
      ) : (
        <G>
          {skin === 'muscle' && !silhouette ? (
            <G>
              <Ellipse cx={-30} cy={22} rx={12} ry={16} fill={face} stroke={line} strokeWidth={2.5} />
              <Ellipse cx={30} cy={22} rx={12} ry={16} fill={face} stroke={line} strokeWidth={2.5} />
            </G>
          ) : null}
          <Ellipse cx={0} cy={30} rx={16} ry={9} fill={face} stroke={line} strokeWidth={2.5} />
          {!silhouette ? [-10, -4, 2, 8].map((x) => <Circle key={x} cx={x} cy={38} r={3} fill={C.woodDark} />) : null}
        </G>
      )}
      <G transform={tilt}>
        {skin === 'cat' && !silhouette ? (
          <G>
            <Path d="M -24 -36 L -20 -56 L -8 -44 Z" fill={face} stroke={line} strokeWidth={2.5} strokeLinejoin="round" />
            <Path d="M 24 -36 L 20 -56 L 8 -44 Z" fill={face} stroke={line} strokeWidth={2.5} strokeLinejoin="round" />
          </G>
        ) : null}
        {skin === 'maou' && !silhouette ? (
          <G>
            <Path d="M -18 -42 Q -30 -58 -22 -66 Q -20 -54 -10 -46 Z" fill="#fff" stroke={line} strokeWidth={2.5} />
            <Path d="M 18 -42 Q 30 -58 22 -66 Q 20 -54 10 -46 Z" fill="#fff" stroke={line} strokeWidth={2.5} />
          </G>
        ) : null}
        {skin === 'robo' && !silhouette ? (
          <G>
            <Line x1={0} y1={-48} x2={0} y2={-62} stroke={line} strokeWidth={3} />
            <Circle cx={0} cy={-64} r={5} fill={C.red} stroke={line} strokeWidth={2} />
          </G>
        ) : null}
        <Circle cx={0} cy={-22} r={27} fill={face} stroke={line} strokeWidth={S} />
        {silhouette ? (
          <SvgText x={0} y={-10} fontSize={30} fontWeight="900" fill="#4a4478" textAnchor="middle">
            ?
          </SvgText>
        ) : (
          <G>
            <Path d="M -18 -40 Q -6 -46 6 -44" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.7} />
            <Ellipse cx={-15} cy={-12} rx={6} ry={3.5} fill={C.blush} opacity={0.85} />
            <Ellipse cx={15} cy={-12} rx={6} ry={3.5} fill={C.blush} opacity={0.85} />
            {skin === 'cat' ? <Path d="M -26 -10 L -40 -12 M -26 -6 L -40 -4 M 26 -10 L 40 -12 M 26 -6 L 40 -4" stroke={C.ink} strokeWidth={1.5} /> : null}
            {asleep || pose === 'happy' ? (
              <G>
                <Path d={pose === 'happy' ? 'M -15 -20 Q -10 -26 -5 -20' : 'M -15 -22 Q -10 -18 -5 -22'} fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
                <Path d={pose === 'happy' ? 'M 5 -20 Q 10 -26 15 -20' : 'M 5 -22 Q 10 -18 15 -22'} fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
              </G>
            ) : pose === 'wake' ? (
              <G>
                <Circle cx={-10} cy={-22} r={5} fill="#fff" stroke={C.ink} strokeWidth={2.5} />
                <Circle cx={10} cy={-22} r={5} fill="#fff" stroke={C.ink} strokeWidth={2.5} />
                <Circle cx={-10} cy={-22} r={2} fill={C.ink} />
                <Circle cx={10} cy={-22} r={2} fill={C.ink} />
              </G>
            ) : skin === 'robo' ? (
              <G>
                <Rect x={-15} y={-26} width={10} height={6} rx={2} fill={C.ink} />
                <Rect x={5} y={-26} width={10} height={6} rx={2} fill={C.ink} />
              </G>
            ) : (
              <G>
                <Ellipse cx={-10} cy={-22} rx={3} ry={4} fill={C.ink} />
                <Ellipse cx={10} cy={-22} rx={3} ry={4} fill={C.ink} />
              </G>
            )}
            {pose === 'strike' ? (
              <Ellipse cx={0} cy={-8} rx={6} ry={5} fill={C.ink} />
            ) : pose === 'sad' ? (
              <Path d="M -6 -6 Q 0 -11 6 -6" fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
            ) : asleep ? (
              <Ellipse cx={4} cy={-8} rx={3} ry={2.5} fill={C.ink} />
            ) : (
              <Path d="M -6 -10 Q 0 -4 6 -10" fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
            )}
          </G>
        )}
      </G>
    </G>
  );
}

/** 煩悩（コミカルなおばけ）。king：煩悩大王（王冠つき） */
export function Bonnou({ mood = 'grin', king = false, silhouette = false }: { mood?: 'grin' | 'angry' | 'dizzy'; king?: boolean; silhouette?: boolean }) {
  const fill = silhouette ? SIL : king ? '#7d4fe0' : C.bonnou;
  const line = silhouette ? SIL : C.ink;
  return (
    <G>
      <Path
        d="M -26 18 Q -30 -26 0 -28 Q 30 -26 26 18 Q 20 12 14 20 Q 8 12 0 20 Q -8 12 -14 20 Q -20 12 -26 18 Z"
        fill={fill}
        stroke={line}
        strokeWidth={S}
        strokeLinejoin="round"
      />
      {king ? (
        <Path d="M -16 -26 L -18 -42 L -8 -34 L 0 -46 L 8 -34 L 18 -42 L 16 -26 Z" fill={silhouette ? SIL : C.gold} stroke={line} strokeWidth={2.5} strokeLinejoin="round" />
      ) : (
        <Path d="M -8 -30 Q -4 -40 4 -36" fill="none" stroke={line} strokeWidth={3} strokeLinecap="round" />
      )}
      {silhouette ? null : mood === 'dizzy' ? (
        <G>
          <Path d="M -13 -7 L -5 1 M -5 -7 L -13 1" stroke={C.ink} strokeWidth={2.5} strokeLinecap="round" />
          <Path d="M 5 -7 L 13 1 M 13 -7 L 5 1" stroke={C.ink} strokeWidth={2.5} strokeLinecap="round" />
          <Ellipse cx={0} cy={9} rx={5} ry={4} fill={C.ink} />
        </G>
      ) : (
        <G>
          {mood === 'angry' ? (
            <G>
              <Path d="M -15 -12 L -5 -7" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
              <Path d="M 15 -12 L 5 -7" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
            </G>
          ) : null}
          <Circle cx={-9} cy={-3} r={4} fill="#fff" stroke={C.ink} strokeWidth={2} />
          <Circle cx={9} cy={-3} r={4} fill="#fff" stroke={C.ink} strokeWidth={2} />
          <Circle cx={-8} cy={-2} r={1.8} fill={C.ink} />
          <Circle cx={10} cy={-2} r={1.8} fill={C.ink} />
          <Path d="M -9 7 Q 0 14 9 7" fill="none" stroke={C.ink} strokeWidth={2.5} strokeLinecap="round" />
          <Path d="M 3 9 L 5 13 L 7 9" fill="#fff" stroke={C.ink} strokeWidth={1.5} />
        </G>
      )}
    </G>
  );
}

/** 鏡餅（みかんつき） */
export function Mochi({ w, h }: { w: number; h: number }) {
  const hw = w / 2;
  const hh = h / 2;
  return (
    <G>
      <Rect x={-hw * 0.7} y={hh - 18} width={hw * 1.4} height={18} rx={3} fill={C.wood} stroke={C.ink} strokeWidth={S} />
      <Ellipse cx={0} cy={hh - 34} rx={hw * 0.92} ry={hh * 0.42} fill={C.mochi} stroke={C.ink} strokeWidth={S} />
      <Ellipse cx={0} cy={-hh * 0.12} rx={hw * 0.7} ry={hh * 0.36} fill={C.mochi} stroke={C.ink} strokeWidth={S} />
      <Path d={`M 2 ${-hh * 0.6 - 14} Q 14 ${-hh * 0.6 - 26} 22 ${-hh * 0.6 - 18} Q 12 ${-hh * 0.6 - 10} 2 ${-hh * 0.6 - 14} Z`} fill={C.good} stroke={C.ink} strokeWidth={2} />
      <Circle cx={0} cy={-hh * 0.6} r={16} fill={C.mikan} stroke={C.ink} strokeWidth={S} />
      <Circle cx={-18} cy={hh - 36} r={3.5} fill={C.ink} />
      <Circle cx={18} cy={hh - 36} r={3.5} fill={C.ink} />
      <Path d={`M -8 ${hh - 28} Q 0 ${hh - 22} 8 ${hh - 28}`} fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
      <Ellipse cx={-34} cy={hh - 30} rx={8} ry={4} fill={C.blush} opacity={0.8} />
      <Ellipse cx={34} cy={hh - 30} rx={8} ry={4} fill={C.blush} opacity={0.8} />
    </G>
  );
}

/** 猫 */
export function Cat({ pose }: { pose: 'walk' | 'sleep' | 'twitch' | 'sit' | 'look' }) {
  const lying = pose === 'sleep' || pose === 'twitch';
  return (
    <G>
      <Path d={lying ? 'M 46 18 Q 70 20 64 -2' : 'M 34 10 Q 64 0 56 -30'} fill="none" stroke={C.ink} strokeWidth={13} strokeLinecap="round" />
      <Path d={lying ? 'M 46 18 Q 70 20 64 -2' : 'M 34 10 Q 64 0 56 -30'} fill="none" stroke={C.cat} strokeWidth={8} strokeLinecap="round" />
      <Ellipse cx={8} cy={lying ? 18 : 10} rx={lying ? 50 : 38} ry={lying ? 22 : 28} fill={C.cat} stroke={C.ink} strokeWidth={S} />
      <Path d={lying ? 'M -6 2 Q 0 14 -4 30 M 14 0 Q 20 14 16 32' : 'M 2 -14 Q 8 0 4 14 M 20 -12 Q 26 2 22 16'} fill="none" stroke={C.catDark} strokeWidth={4} strokeLinecap="round" />
      <G transform={lying ? 'translate(-38 8)' : 'translate(-30 -18)'}>
        <Path d={pose === 'twitch' ? 'M -22 -10 L -24 -40 L -6 -20 Z' : 'M -22 -10 L -20 -36 L -4 -20 Z'} fill={C.cat} stroke={C.ink} strokeWidth={S} strokeLinejoin="round" />
        <Path d="M 22 -10 L 20 -36 L 4 -20 Z" fill={C.cat} stroke={C.ink} strokeWidth={S} strokeLinejoin="round" />
        <Ellipse cx={0} cy={-2} rx={26} ry={22} fill={C.cat} stroke={C.ink} strokeWidth={S} />
        {lying ? (
          <G>
            <Path d="M -14 -4 Q -9 0 -4 -4" fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
            <Path d="M 4 -4 Q 9 0 14 -4" fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
          </G>
        ) : (
          <G>
            <Circle cx={pose === 'look' ? -6 : -9} cy={-4} r={3.6} fill={C.ink} />
            <Circle cx={pose === 'look' ? 12 : 9} cy={-4} r={3.6} fill={C.ink} />
          </G>
        )}
        <Path d="M -4 6 Q 0 10 4 6" fill="none" stroke={C.ink} strokeWidth={2.5} strokeLinecap="round" />
        <Ellipse cx={-14} cy={6} rx={5} ry={3} fill={C.blush} opacity={0.8} />
        <Ellipse cx={14} cy={6} rx={5} ry={3} fill={C.blush} opacity={0.8} />
      </G>
      {pose === 'sleep' ? <SvgText x={-10} y={-34} fontSize={18} fontWeight="bold" fill={C.snow}>zzz</SvgText> : null}
      {pose === 'twitch' ? <SvgText x={-56} y={-30} fontSize={20} fontWeight="bold" fill={C.goldLight}>ぴくっ</SvgText> : null}
      {pose === 'look' ? <SvgText x={-60} y={-52} fontSize={20} fontWeight="bold" fill={C.goldLight}>…じー</SvgText> : null}
    </G>
  );
}

/** 煩悩の誘惑アイテム */
export function Temptation({ type, r }: { type: 'cake' | 'game' | 'money' | 'futon'; r: number }) {
  let body = null;
  if (type === 'cake') {
    body = (
      <G>
        <Path d="M -20 14 L -20 -2 L 20 -2 L 20 14 Z" fill="#fff3d6" stroke={C.ink} strokeWidth={2.5} />
        <Path d="M -20 -2 Q -10 -14 0 -6 Q 10 -14 20 -2" fill="#fff" stroke={C.ink} strokeWidth={2.5} />
        <Rect x={-20} y={4} width={40} height={4} fill="#ff9db5" />
        <Circle cx={0} cy={-14} r={6} fill={C.red} stroke={C.ink} strokeWidth={2} />
      </G>
    );
  } else if (type === 'game') {
    body = (
      <G>
        <Rect x={-22} y={-12} width={44} height={26} rx={10} fill="#5b6ee1" stroke={C.ink} strokeWidth={2.5} />
        <Path d="M -14 1 L -6 1 M -10 -3 L -10 5" stroke="#fff" strokeWidth={3} strokeLinecap="round" />
        <Circle cx={9} cy={-1} r={3} fill={C.gold} />
        <Circle cx={15} cy={4} r={3} fill={C.red} />
      </G>
    );
  } else if (type === 'money') {
    body = (
      <G>
        <Path d="M -18 16 Q -24 -4 -8 -10 L 8 -10 Q 24 -4 18 16 Z" fill={C.gold} stroke={C.ink} strokeWidth={2.5} />
        <Path d="M -8 -10 L -4 -18 L 4 -18 L 8 -10" fill={C.gold} stroke={C.ink} strokeWidth={2.5} />
        <SvgText x={0} y={10} fontSize={16} fontWeight="bold" fill={C.ink} textAnchor="middle">円</SvgText>
      </G>
    );
  } else {
    body = (
      <G>
        <Rect x={-22} y={-4} width={44} height={18} rx={6} fill="#ff8f8f" stroke={C.ink} strokeWidth={2.5} />
        <Rect x={-22} y={-12} width={18} height={10} rx={4} fill="#fff" stroke={C.ink} strokeWidth={2.5} />
        <Path d="M -4 2 Q 6 -2 22 2" fill="none" stroke={C.redDark} strokeWidth={2} />
      </G>
    );
  }
  return (
    <G>
      <Circle cx={0} cy={0} r={r} fill="#ffe3f1" stroke={C.bonnouDark} strokeWidth={3} strokeDasharray="5 4" />
      {body}
    </G>
  );
}

/** 煩悩爆弾 */
export function Bomb({ fuse }: { fuse: number }) {
  // fuse：導火線の残り（0〜1）
  const len = 8 + 26 * fuse;
  return (
    <G>
      <Path d={`M 10 -20 Q ${14 + len * 0.4} ${-26 - len * 0.5} ${10 + len * 0.7} ${-24 - len * 0.8}`} fill="none" stroke={C.woodDark} strokeWidth={4} strokeLinecap="round" />
      <Circle cx={10 + len * 0.7} cy={-24 - len * 0.8} r={6} fill={C.gold} />
      <Circle cx={10 + len * 0.7} cy={-24 - len * 0.8} r={3} fill="#fff" />
      <Circle cx={0} cy={0} r={26} fill="#2d2a4a" stroke={C.ink} strokeWidth={S} />
      <Rect x={2} y={-28} width={14} height={10} rx={3} fill="#555" stroke={C.ink} strokeWidth={2.5} transform="rotate(30 9 -23)" />
      <Path d="M -12 -10 Q -16 -2 -12 6" fill="none" stroke="#6d6a90" strokeWidth={4} strokeLinecap="round" />
      <Circle cx={-7} cy={2} r={3} fill="#fff" />
      <Circle cx={7} cy={2} r={3} fill="#fff" />
      <Path d="M -6 12 Q 0 8 6 12" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" />
    </G>
  );
}

/** お年玉袋（ぽち袋） */
export function Pochi() {
  return (
    <G>
      <Rect x={-20} y={-26} width={40} height={52} rx={6} fill={C.red} stroke={C.ink} strokeWidth={S} />
      <Path d="M -20 -10 L 0 4 L 20 -10" fill="none" stroke={C.redDark} strokeWidth={2.5} />
      <Circle cx={0} cy={4} r={6} fill={C.gold} stroke={C.ink} strokeWidth={2} />
      <SvgText x={0} y={22} fontSize={10} fontWeight="900" fill="#fff" textAnchor="middle">お年玉</SvgText>
    </G>
  );
}

/** 参拝客（全員で鐘を叩く） */
export function Villager({ color, flip = false }: { color: string; flip?: boolean }) {
  return (
    <G transform={flip ? 'scale(-1 1)' : undefined}>
      <Path d="M -20 34 Q -22 4 0 2 Q 22 4 20 34 Z" fill={color} stroke={C.ink} strokeWidth={S} />
      <Circle cx={0} cy={-12} r={16} fill={C.skin} stroke={C.ink} strokeWidth={S} />
      <Rect x={-16} y={-24} width={32} height={6} fill="#fff" stroke={C.ink} strokeWidth={2} />
      <Path d="M -18 -21 L -26 -28" stroke={C.red} strokeWidth={4} strokeLinecap="round" />
      <Circle cx={-6} cy={-12} r={2.5} fill={C.ink} />
      <Circle cx={6} cy={-12} r={2.5} fill={C.ink} />
      <Path d="M -5 -4 Q 0 0 5 -4" fill="none" stroke={C.ink} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M 16 10 Q 30 0 28 -16" fill="none" stroke={C.ink} strokeWidth={8} strokeLinecap="round" />
      <Path d="M 16 10 Q 30 0 28 -16" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" />
    </G>
  );
}
