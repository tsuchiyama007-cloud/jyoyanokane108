/** リザルト画面（GAME_SPEC 11.5） */
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G } from 'react-native-svg';
import { useEffect, useState } from 'react';
import type { Unlock } from '../collection/items';
import { online, reasonText, type SendStatus } from '../online/service';
import type { GameResult } from '../game/GameEngine';
import { Bell, Bonnou, Monk } from '../ui/art/characters';
import { C } from '../ui/art/palette';
import { PaperButton, Panel } from '../ui/components';
import { formatTime } from './format';
import { useSave } from '../save/SaveContext';

/** 結果に合わせた、ひとこと */
function comment(r: GameResult): string {
  if (r.cleared && r.miss === 0) return '煩悩ゼロ！ 住職も涙の大往生（？）';
  if (r.cleared && r.miss <= 5) return 'お見事！ 煩悩はほぼ消え去った。';
  if (r.cleared) return 'なんとか108回。煩悩はちょっと残った。';
  if (r.hits >= 90) return 'あと少し…！ 煩悩、しぶとい。';
  if (r.hits >= 50) return '煩悩大爆発！ 住職、ふて寝。';
  return '煩悩の圧勝。来年また会おう。';
}

export function ResultScreen({
  result,
  newBestScore,
  newBestTime,
  unlocks,
  mode,
  dailyLeft,
  submissionId,
  onRetry,
  onRanking,
  onTitle,
}: {
  result: GameResult;
  newBestScore: boolean;
  newBestTime: boolean;
  unlocks: Unlock[];
  mode: 'normal' | 'daily';
  dailyLeft: number | null;
  submissionId: string;
  onRanking: () => void;
  onRetry: () => void;
  onTitle: () => void;
}) {
  const insets = useSafeAreaInsets();
  const r = result;
  const okEvents = r.events.filter((e) => e.result === 'success' || e.result === 'partial').length;
  const skins = useSave().save.selected;
  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <Text style={[styles.head, { color: r.cleared ? C.goldLight : '#ffb3b3' }]} testID="result-title">
        {r.cleared ? '108回 達成！' : 'ゲームオーバー'}
      </Text>
      <Text style={styles.comment}>{comment(r)}</Text>
      <View style={styles.art}>
        <Svg width="100%" height="100%" viewBox="0 0 300 130">
          <G transform="translate(150 70) scale(0.6)">
            <Bell face={r.cleared ? 'happy' : 'sleepy'} skin={skins.bell} />
          </G>
          <G transform="translate(70 92) scale(0.62)">
            <Monk pose={r.cleared ? 'happy' : 'sad'} skin={skins.monk} />
          </G>
          {!r.cleared ? (
            <G transform="translate(236 64) scale(0.9)">
              <Bonnou mood="grin" />
            </G>
          ) : null}
        </Svg>
      </View>
      <Panel>
        <Text style={styles.scoreLabel}>最終スコア</Text>
        <Text style={styles.score} testID="final-score">
          {r.score.toLocaleString('ja-JP')}
        </Text>
        {newBestScore ? <Text style={styles.best}>★ 自己ベスト更新！</Text> : null}
        <View style={styles.grid}>
          <Stat label="到達回数" value={`${r.hits} / 108`} />
          <Stat label="最大コンボ" value={`${r.maxCombo}`} />
          <Stat label="★ PERFECT" value={`${r.perfect}`} />
          <Stat label="○ GOOD" value={`${r.good}`} />
          <Stat label="✕ MISS" value={`${r.miss}`} />
          <Stat label="イベント攻略" value={`${okEvents} / ${r.events.filter((e) => e.result !== 'interrupted').length}`} />
          <Stat label="クリアタイム" value={r.clearTimeMs !== null ? formatTime(r.clearTimeMs) : '—'} highlight={newBestTime ? '最速！' : undefined} />
        </View>
        {r.bossStages !== null ? (
          <Text style={styles.extra}>👑 煩悩大王：{r.bossStages === 3 ? '撃破！' : r.bossStages > 0 ? `撃退（${r.bossStages}/3段階）` : '完敗…'}</Text>
        ) : null}
        {r.emergency !== 'none' ? <Text style={styles.extra}>💥 緊急チャレンジ：{r.emergency === 'success' ? '成功して復活' : '失敗'}</Text> : null}
        <SendLine id={submissionId} />
      </Panel>
      {unlocks.length > 0 ? (
        <Panel style={styles.unlocks} >
          <Text style={styles.unlockHead} testID="unlock-head">🎉 獲得！</Text>
          {unlocks.map((u) => (
            <Text key={`${u.kind}-${u.item.id}`} style={styles.unlockRow}>
              {u.kind === 'title' ? '称号' : u.kind === 'monk' ? '住職' : '鐘'}「{u.item.name}」
              <Text style={styles.unlockCond}>　{u.item.condition}</Text>
            </Text>
          ))}
          {unlocks.some((u) => u.kind !== 'title') ? <Text style={styles.note}>コレクションで着せ替えできます</Text> : null}
        </Panel>
      ) : null}
      {mode === 'daily' && dailyLeft !== null && dailyLeft <= 0 ? (
        <Text style={styles.dailyEnd}>今日のデイリーチャレンジはここまで。また明日！</Text>
      ) : (
        <PaperButton
          label="もう一度"
          note={mode === 'daily' ? `デイリーチャレンジ 残り${dailyLeft}回` : undefined}
          variant="primary"
          onPress={onRetry}
          testID="retry-button"
          style={{ marginTop: 14 }}
        />
      )}
      <PaperButton label="ランキングを見る" onPress={onRanking} testID="result-ranking-button" />
      <PaperButton label="タイトルへ" onPress={onTitle} testID="title-button" />
    </ScrollView>
  );
}

/** ランキング送信状態（GAME_SPEC 11.5） */
function SendLine({ id }: { id: string }) {
  const [st, setSt] = useState<SendStatus | undefined>(online.status(id));
  useEffect(() => {
    setSt(online.status(id));
    return online.subscribe(() => setSt(online.status(id)));
  }, [id]);
  let text = '記録はこの端末に保存しました。';
  if (!st || st.state === 'off') {
    text += st?.why === 'disabled' ? 'ランキングへの参加はオフです。' : 'オンラインランキングは準備中です。';
  } else if (st.state === 'pending' || st.state === 'sending') {
    text += st.state === 'sending' ? 'ランキングに送信中…' : 'ランキングへは、電波のよいところで自動で送ります（送信待ち）。';
  } else if (st.state === 'sent') {
    text = st.rank
      ? `ランキングに送信しました：${st.rank.board === 'daily' ? '今日のデイリー' : '今日の総合スコア'} ${st.rank.rank}位 / ${st.rank.total}人`
      : 'ランキングに送信しました。';
  } else {
    text += reasonText(st.reason);
  }
  return (
    <Text style={styles.note} testID="send-status">
      {text}
    </Text>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>
        {value}
        {highlight ? <Text style={styles.best}> {highlight}</Text> : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.night1 },
  content: { paddingHorizontal: 22, maxWidth: 480, width: '100%', alignSelf: 'center' },
  head: { fontSize: 40, fontWeight: '900', textAlign: 'center', textShadowColor: C.ink, textShadowOffset: { width: 3, height: 3 }, textShadowRadius: 0 },
  comment: { color: C.paper, fontSize: 15, fontWeight: '800', textAlign: 'center', marginTop: 4 },
  art: { height: 130, marginVertical: 4 },
  scoreLabel: { fontSize: 14, color: C.inkSoft, fontWeight: '800', textAlign: 'center' },
  score: { fontSize: 44, color: C.ink, fontWeight: '900', textAlign: 'center' },
  best: { color: C.red, fontWeight: '900', textAlign: 'center', fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  stat: { width: '50%', paddingVertical: 5 },
  statLabel: { fontSize: 12, color: C.inkSoft, fontWeight: '700' },
  statValue: { fontSize: 18, color: C.ink, fontWeight: '900' },
  dailyEnd: { color: C.goldLight, fontSize: 15, fontWeight: '900', textAlign: 'center', marginTop: 14 },
  extra: { fontSize: 14, color: C.ink, fontWeight: '800', marginTop: 6 },
  unlocks: { marginTop: 12, backgroundColor: '#fff3c4' },
  unlockHead: { fontSize: 18, fontWeight: '900', color: C.red, marginBottom: 4 },
  unlockRow: { fontSize: 15, fontWeight: '900', color: C.ink, marginVertical: 2 },
  unlockCond: { fontSize: 12, fontWeight: '600', color: C.inkSoft },
  note: { fontSize: 12, color: C.inkSoft, marginTop: 10, textAlign: 'center' },
});
