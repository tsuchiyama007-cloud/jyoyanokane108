/**
 * ゲーム画面。毎フレーム engine.update() を呼び、タップを engine.tap() に渡す。
 * 一時停止中・アプリが裏に回っている間は update を呼ばない（ゲーム内の時間が止まる）。
 */
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FIELD, TARGET_HITS } from '../game/config';
import { sound } from '../audio/sound';
import type { BellId, MonkId } from '../collection/items';
import { createDailyEngine } from '../game/daily';
import { GameEngine, type GameResult } from '../game/GameEngine';
import type { PlayRecord } from '../online/service';
import { comboMultiplier } from '../game/scoring';
import { C } from '../ui/art/palette';
import { PaperButton, Panel } from '../ui/components';
import { GameField } from '../ui/GameField';

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export function GameScreen({
  seed,
  mode,
  challengeId,
  restartNote,
  canRestart,
  firstPlay,
  vibration,
  volume,
  shake,
  monkSkin,
  bellSkin,
  onFinish,
  onRestart,
  onQuit,
}: {
  seed: number;
  mode: 'normal' | 'daily';
  challengeId: string | null;
  /** 一時停止の「最初からやり直す」の注意書き（デイリーは1回分使う） */
  restartNote?: string;
  canRestart: boolean;
  firstPlay: boolean;
  vibration: boolean;
  volume: number;
  shake: boolean;
  monkSkin: MonkId;
  bellSkin: BellId;
  onFinish: (r: GameResult, record: PlayRecord) => void;
  onRestart: () => void;
  onQuit: () => void;
}) {
  const insets = useSafeAreaInsets();
  const engineRef = useRef<GameEngine | null>(null);
  if (!engineRef.current) engineRef.current = mode === 'daily' && challengeId ? createDailyEngine(challengeId) : new GameEngine({ seed });
  const engine = engineRef.current;
  // ブラウザの自動テスト用：URL に ?e2e が付いているときだけ、テストからエンジンの状態を読めるようにする
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.search.includes('e2e')) {
    (window as any).__joyaEngine = engine;
  }

  const [, setFrame] = useState(0);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const lastFrameWall = useRef(now());
  sound.volume = volume;
  const layout = useRef({ w: 1, h: 1 });

  const pauseStart = useRef(0);
  const setPause = useCallback(
    (p: boolean) => {
      if (p === pausedRef.current) return;
      // 一時停止の回数と時間を記録する（ランキングに送る：GAME_SPEC 11.4）
      if (p) {
        engine.pauseCount++;
        pauseStart.current = now();
      } else {
        engine.pausedMs += now() - pauseStart.current;
      }
      pausedRef.current = p;
      setPaused(p);
      lastFrameWall.current = now();
    },
    [engine],
  );

  // ゲームループ
  useEffect(() => {
    let raf = 0;
    let alive = true;
    lastFrameWall.current = now();
    const loop = () => {
      if (!alive) return;
      const t = now();
      const dt = t - lastFrameWall.current;
      lastFrameWall.current = t;
      if (!pausedRef.current && !engine.isOver) {
        engine.update(Math.min(dt, 50));
      }
      for (const id of engine.takeSounds()) sound.play(id);
      setFrame((f) => (f + 1) % 1_000_000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [engine]);

  // 終わったら少し余韻を見せてからリザルトへ
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    engine.onEnd((e) => {
      const record: PlayRecord = {
        result: e.result(),
        mode,
        challengeId: mode === 'daily' ? challengeId : null,
        seed: e.seed,
        inputs: [...e.inputs],
        pauseCount: e.pauseCount,
        pausedMs: e.pausedMs,
      };
      timer = setTimeout(() => onFinish(record.result, record), 1500);
    });
    return () => {
      if (timer) clearTimeout(timer);
    };
    // onFinish は最初の1回だけ登録する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine]);

  // アプリが裏に回ったら一時停止（GAME_SPEC 17）
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active' && !engine.isOver) setPause(true);
    });
    return () => sub.remove();
  }, [engine, setPause]);

  const feedback = useCallback(
    (r: ReturnType<GameEngine['tap']>) => {
      if (!vibration || Platform.OS === 'web' || !r) return;
      if (r === 'PERFECT' || r === 'GOOD' || r === 'bonus') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    },
    [vibration],
  );

  /** 画面上の位置（ピクセル）→ ゲームの論理座標 */
  const tapAt = useCallback(
    (px: number, py: number) => {
      if (pausedRef.current) return;
      const { w, h } = layout.current;
      const s = Math.min(w / FIELD.width, h / FIELD.height);
      const x = (px - (w - FIELD.width * s) / 2) / s;
      const y = (py - (h - FIELD.height * s) / 2) / s;
      feedback(engine.tap(x, y, now() - lastFrameWall.current));
      // タップの音はすぐ鳴らす（次のフレームを待たない）
      for (const id of engine.takeSounds()) sound.play(id);
    },
    [engine, feedback],
  );

  // ブラウザ版：キーボード（スペース・Enter）でも鐘を叩ける（パソコンでの確認用）
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (pausedRef.current) return;
        const x = engine.status === 'emergency' ? FIELD.centerX : engine.bell.x(engine.time);
        engine.tap(x, FIELD.bellY, now() - lastFrameWall.current);
        for (const id of engine.takeSounds()) sound.play(id);
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!engine.isOver) setPause(!pausedRef.current);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engine, setPause]);

  const touchProps =
    Platform.OS === 'web'
      ? {
          onPointerDown: (e: any) => {
            const rect = e.currentTarget.getBoundingClientRect();
            tapAt(e.nativeEvent.clientX - rect.left, e.nativeEvent.clientY - rect.top);
          },
        }
      : {
          onTouchStart: (e: GestureResponderEvent) => {
            // 指ごとに1回ずつ（2本指で交互に叩いてもよい）
            for (const touch of e.nativeEvent.changedTouches) tapAt(touch.locationX, touch.locationY);
          },
        };

  const view = engine.view();
  const sc = engine.score;
  const gauge = Math.round(sc.gauge);
  const danger = gauge >= 70;
  const mult = comboMultiplier(sc.combo);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 6 }]}>
      {/* 上部の表示（成功回数・進行・スコア・コンボ・煩悩ゲージ） */}
      <View style={styles.hud}>
        <View style={styles.hudRow}>
          {mode === 'daily' ? (
            <View style={styles.dailyBadge}>
              <Text style={styles.dailyText}>デイリー</Text>
            </View>
          ) : null}
          <View style={styles.countBox} accessibilityLabel={`成功 ${sc.hits} / ${TARGET_HITS}`}>
            <Text style={styles.count} testID="hit-count">
              {sc.hits}
            </Text>
            <Text style={styles.countMax}> / {TARGET_HITS}</Text>
          </View>
          <View style={{ flex: 1, alignItems: 'flex-end', marginRight: 10 }}>
            <Text style={styles.label}>スコア</Text>
            <Text style={styles.score} testID="score">
              {sc.score.toLocaleString('ja-JP')}
            </Text>
          </View>
          <PaperButton label="Ⅱ" note="一時停止" onPress={() => setPause(true)} testID="pause-button" style={styles.pauseBtn} disabled={engine.isOver} />
        </View>
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${(sc.hits / TARGET_HITS) * 100}%`, backgroundColor: C.gold }]} />
        </View>
        <View style={[styles.hudRow, { marginTop: 6 }]}>
          <Text style={[styles.combo, sc.combo >= 10 ? { color: C.goldLight } : null]}>
            {sc.combo}コンボ{mult > 1 ? `  ×${mult}` : ''}
          </Text>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <View style={styles.gaugeLabelRow}>
              <Text style={styles.label}>煩悩ゲージ{danger ? '　⚠ 危険！' : ''}</Text>
              <Text style={[styles.label, { fontWeight: '900' }]} testID="gauge">
                {gauge}%
              </Text>
            </View>
            <View style={[styles.bar, danger ? { borderColor: C.red, opacity: 0.75 + 0.25 * Math.sin(view.t / 120) } : null]}>
              <View style={[styles.barFill, { width: `${gauge}%`, backgroundColor: danger ? C.red : C.bonnou }]} />
            </View>
          </View>
        </View>
      </View>

      {/* ゲームの絵とタップ面 */}
      <View
        style={styles.field}
        onLayout={(e: LayoutChangeEvent) => {
          layout.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
        }}
      >
        {/* 画面の縦横比が違うときの余白を、空と雪の色で埋める */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={{ flex: 1, backgroundColor: C.night1 }} />
          <View style={{ flex: 1, backgroundColor: '#e9e6f7' }} />
        </View>
        <View style={styles.fieldInner} pointerEvents="none">
          <GameField view={view} firstPlay={firstPlay} monkSkin={monkSkin} bellSkin={bellSkin} shake={shake} />
        </View>
        <View style={[StyleSheet.absoluteFill, styles.touch]} testID="tap-area" {...touchProps} />
        {/* イベントの予告と進行（タップ面より上だが、タップは通す） */}
        <View style={styles.banners} pointerEvents="none">
          {/* 予告中は大きく（名前と対処のヒント）、始まったら小さく（名前と残り） */}
          {view.events
            .filter((ev) => ev.warning)
            .map((ev) => (
              <View key={ev.id} style={[styles.banner, styles.bannerWarn, ev.boss ? styles.bannerBoss : null]} testID={`event-warning-${ev.id}`}>
                <Text style={[styles.bannerTitle, ev.boss ? { color: '#fff' } : null]}>{ev.boss ? '👑 ボス出現！ ' : '⚠ '}{ev.name}</Text>
                <Text style={[styles.bannerHint, ev.boss ? { color: C.goldLight } : null]}>{ev.hint}</Text>
              </View>
            ))}
          <View style={styles.chips}>
            {view.events
              .filter((ev) => !ev.warning)
              .map((ev) => (
                <View key={ev.id} style={styles.chip}>
                  <Text style={styles.chipText}>{ev.name}</Text>
                  <View style={styles.bannerBar}>
                    <View style={[styles.barFill, { width: `${(1 - ev.progress) * 100}%`, backgroundColor: C.bonnou }]} />
                  </View>
                </View>
              ))}
          </View>
        </View>
      </View>

      {/* 一時停止 */}
      {paused ? (
        <View style={styles.overlay} testID="pause-menu">
          <Panel style={styles.pausePanel}>
            <Text style={styles.pauseTitle}>一時停止中</Text>
            <Text style={styles.pauseSub}>ゲームの時間は止まっています</Text>
            <PaperButton label="再開" variant="primary" onPress={() => setPause(false)} testID="resume-button" />
            <PaperButton label="最初からやり直す" note={restartNote} onPress={onRestart} disabled={!canRestart} testID="restart-button" />
            <PaperButton label="タイトルへ戻る" onPress={onQuit} testID="quit-button" />
          </Panel>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.night1, paddingHorizontal: 10 },
  hud: { paddingHorizontal: 4, paddingBottom: 6 },
  hudRow: { flexDirection: 'row', alignItems: 'center' },
  dailyBadge: { backgroundColor: C.red, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, marginRight: 6, borderWidth: 2, borderColor: C.ink },
  dailyText: { color: '#fff', fontSize: 11, fontWeight: '900' },
  countBox: { flexDirection: 'row', alignItems: 'baseline' },
  count: { color: C.paper, fontSize: 40, fontWeight: '900' },
  countMax: { color: C.paperDark, fontSize: 18, fontWeight: '800' },
  label: { color: C.paperDark, fontSize: 12, fontWeight: '700' },
  score: { color: C.paper, fontSize: 22, fontWeight: '900' },
  combo: { color: C.paper, fontSize: 16, fontWeight: '900', minWidth: 104 },
  pauseBtn: { minHeight: 48, width: 64, paddingHorizontal: 4, paddingVertical: 2, marginVertical: 0 },
  gaugeLabelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  bar: { height: 12, borderRadius: 6, borderWidth: 2, borderColor: C.ink, backgroundColor: '#2a2350', overflow: 'hidden', marginTop: 2 },
  barFill: { height: '100%' },
  field: { flex: 1, overflow: 'hidden', borderRadius: 18 },
  fieldInner: { flex: 1 },
  touch: { backgroundColor: 'transparent', cursor: 'pointer', touchAction: 'none' } as any,
  banners: { position: 'absolute', top: 6, left: 8, right: 8, alignItems: 'center' },
  banner: {
    backgroundColor: C.paper,
    borderColor: C.ink,
    borderWidth: 3,
    borderRadius: 14,
    paddingVertical: 5,
    paddingHorizontal: 14,
    marginBottom: 4,
    alignItems: 'center',
    minWidth: 220,
  },
  bannerWarn: { backgroundColor: C.goldLight },
  bannerBoss: { backgroundColor: C.bonnouDark },
  bannerTitle: { fontSize: 17, fontWeight: '900', color: C.ink },
  bannerHint: { fontSize: 13, fontWeight: '700', color: C.inkSoft },
  chips: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  chip: { backgroundColor: C.paper, borderColor: C.ink, borderWidth: 2, borderRadius: 10, paddingVertical: 3, paddingHorizontal: 10, minWidth: 110, alignItems: 'center' },
  chipText: { fontSize: 13, fontWeight: '900', color: C.ink },
  bannerBar: { height: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: C.paperDark, overflow: 'hidden', marginTop: 3 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,12,35,0.72)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  pausePanel: { width: '100%', maxWidth: 360 },
  pauseTitle: { fontSize: 26, fontWeight: '900', color: C.ink, textAlign: 'center' },
  pauseSub: { fontSize: 13, color: C.inkSoft, textAlign: 'center', marginBottom: 10 },
});
