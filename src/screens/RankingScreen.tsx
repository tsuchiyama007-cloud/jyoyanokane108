/**
 * ランキング画面（GAME_SPEC 11.7）。総合スコア・最速クリア・PERFECT最多・デイリー × 日間・週間・月間・歴代。
 * 取得できないときは空の画面にせず、理由と再試行を出す。サーバーが未設定のときは、そのことをはっきり出す。
 */
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { challengeIdFor } from '../game/daily';
import { fetchMyRank, fetchRanking, type Board, type Period, type RankingRow } from '../online/api';
import { isOnlineConfigured } from '../online/config';
import { displayName, getIdentity } from '../online/identity';
import { online } from '../online/service';
import { useSave } from '../save/SaveContext';
import { C } from '../ui/art/palette';
import { PaperButton, Panel } from '../ui/components';
import { formatTime } from './format';

const BOARDS: { id: Board; label: string }[] = [
  { id: 'score', label: '総合スコア' },
  { id: 'time', label: '最速クリア' },
  { id: 'perfect', label: 'PERFECT' },
  { id: 'daily', label: 'デイリー' },
];
const PERIODS: { id: Period; label: string }[] = [
  { id: 'day', label: '日間' },
  { id: 'week', label: '週間' },
  { id: 'month', label: '月間' },
  { id: 'all', label: '歴代' },
];

const fmt = (board: Board, v: number) => (board === 'time' ? formatTime(v) : board === 'perfect' ? `${v}回` : `${v.toLocaleString('ja-JP')}点`);

type Load =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'ok'; rows: RankingRow[]; mine: { rank: number; value: number; total: number } | null };

export function RankingScreen({ onBack, onSettings }: { onBack: () => void; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const { save } = useSave();
  const [board, setBoard] = useState<Board>('score');
  const [period, setPeriod] = useState<Period>('week');
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [myName, setMyName] = useState('');
  const [pending, setPending] = useState(online.pendingCount);
  const today = challengeIdFor(new Date());

  useEffect(() => online.subscribe(() => setPending(online.pendingCount)), []);

  const reload = useCallback(async () => {
    if (!isOnlineConfigured()) return;
    setLoad({ state: 'loading' });
    try {
      const id = await getIdentity();
      setMyName(displayName(id));
      const ch = board === 'daily' ? today : null;
      const [rows, mine] = await Promise.all([fetchRanking(board, period, ch), fetchMyRank(id.playerId, board, period, ch)]);
      setLoad({ state: 'ok', rows, mine });
    } catch {
      setLoad({ state: 'error' });
    }
  }, [board, period, today]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    online.flush().then(() => setPending(online.pendingCount));
  }, []);

  let body: React.ReactNode;
  if (!isOnlineConfigured()) {
    body = (
      <Panel>
        <Text style={styles.msgTitle}>オンラインランキングは準備中です</Text>
        <Text style={styles.msg}>
          このアプリには、ランキングのサーバーがまだ設定されていません。{'\n'}記録はこの端末に保存されています（タイトル画面の「あなたの記録」）。
        </Text>
        <Text style={styles.local}>自己ベスト：{save.bestScore.toLocaleString('ja-JP')}点</Text>
        <Text style={styles.local}>最速クリア：{save.bestClearTimeMs ? formatTime(save.bestClearTimeMs) : '—'}</Text>
      </Panel>
    );
  } else {
    body = (
      <View>
        <View style={styles.tabs}>
          {BOARDS.map((b) => (
            <Pressable key={b.id} onPress={() => setBoard(b.id)} style={[styles.tab, board === b.id ? styles.tabOn : null]} accessibilityRole="tab" testID={`board-${b.id}`}>
              <Text style={[styles.tabText, board === b.id ? { color: '#fff' } : null]}>{b.label}</Text>
            </Pressable>
          ))}
        </View>
        {board === 'daily' ? (
          <Text style={styles.sub}>今日（{today}）のデイリーチャレンジ・1日3回までのうち最高</Text>
        ) : (
          <View style={styles.periods}>
            {PERIODS.map((p) => (
              <Pressable key={p.id} onPress={() => setPeriod(p.id)} style={[styles.period, period === p.id ? styles.periodOn : null]} testID={`period-${p.id}`}>
                <Text style={[styles.periodText, period === p.id ? { color: C.ink } : null]}>{p.label}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {!save.settings.ranking ? (
          <Panel style={styles.notice}>
            <Text style={styles.msg}>ランキングへの参加はオフです。あなたの記録は送られません。</Text>
            <PaperButton label="設定を開く" onPress={onSettings} />
          </Panel>
        ) : null}
        {pending > 0 ? (
          <Panel style={styles.notice}>
            <Text style={styles.msg}>送信待ちの記録が {pending} 件あります（電波のよいところで自動で送ります）</Text>
            <PaperButton label="いま送る" onPress={() => online.flush().then(reload)} testID="resend-button" />
          </Panel>
        ) : null}
        {load.state === 'loading' ? (
          <ActivityIndicator color={C.paper} style={{ marginTop: 30 }} />
        ) : load.state === 'error' ? (
          <Panel style={{ marginTop: 12 }}>
            <Text style={styles.msgTitle}>ランキングを読み込めませんでした</Text>
            <Text style={styles.msg}>電波の状態を確かめてから、もう一度お試しください。サーバーが混み合っている場合もあります。</Text>
            <PaperButton label="再試行" variant="primary" onPress={reload} testID="retry-ranking" />
          </Panel>
        ) : (
          <View style={{ marginTop: 8 }}>
            <Panel style={styles.me}>
              <Text style={styles.meLabel}>あなた（{myName}）</Text>
              <Text style={styles.meValue} testID="my-rank">
                {load.mine ? `${load.mine.rank}位 / ${load.mine.total}人　${fmt(board, load.mine.value)}` : 'まだ記録がありません'}
              </Text>
            </Panel>
            {load.rows.length === 0 ? (
              <Text style={styles.empty}>まだ誰も記録していません。一番乗りのチャンス！</Text>
            ) : (
              load.rows.map((r, i) => (
                <View key={`${r.rank}-${r.name}-${i}`} style={[styles.row, r.name === myName ? styles.rowMe : null]}>
                  <Text style={[styles.rank, r.rank <= 3 ? { color: C.gold } : null]}>{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : `${r.rank}`}</Text>
                  <Text style={styles.name} numberOfLines={1}>
                    {r.name}
                  </Text>
                  <Text style={styles.value}>{fmt(board, r.value)}</Text>
                </View>
              ))
            )}
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
      <Text style={styles.heading}>ランキング</Text>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 90 }]}>{body}</ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 8 }]}>
        <PaperButton label="もどる" variant="ghost" onPress={onBack} testID="back-button" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.night1 },
  heading: { color: C.paper, fontSize: 26, fontWeight: '900', textAlign: 'center' },
  content: { paddingHorizontal: 14, paddingTop: 10, maxWidth: 520, width: '100%', alignSelf: 'center' },
  tabs: { flexDirection: 'row', gap: 5 },
  tab: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 3, borderColor: C.ink, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: C.red },
  tabText: { fontSize: 13, fontWeight: '900', color: C.ink },
  periods: { flexDirection: 'row', gap: 6, marginTop: 8, justifyContent: 'center' },
  period: { paddingHorizontal: 14, minHeight: 36, borderRadius: 18, borderWidth: 2, borderColor: C.paperDark, alignItems: 'center', justifyContent: 'center' },
  periodOn: { backgroundColor: C.goldLight, borderColor: C.ink },
  periodText: { color: C.paperDark, fontWeight: '900', fontSize: 14 },
  sub: { color: C.paperDark, fontSize: 12, textAlign: 'center', marginTop: 8 },
  notice: { marginTop: 10, padding: 12 },
  msgTitle: { fontSize: 17, fontWeight: '900', color: C.ink, marginBottom: 6 },
  msg: { fontSize: 13, color: C.inkSoft, lineHeight: 20 },
  local: { fontSize: 15, color: C.ink, fontWeight: '800', marginTop: 6 },
  me: { padding: 10, marginBottom: 8, backgroundColor: '#fff3c4' },
  meLabel: { fontSize: 12, color: C.inkSoft, fontWeight: '700' },
  meValue: { fontSize: 18, color: C.ink, fontWeight: '900' },
  empty: { color: C.paper, textAlign: 'center', marginTop: 20, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.paper, borderRadius: 10, borderWidth: 2, borderColor: C.ink, paddingVertical: 8, paddingHorizontal: 10, marginBottom: 5 },
  rowMe: { backgroundColor: '#ffe9b0', borderColor: C.red },
  rank: { width: 40, fontSize: 17, fontWeight: '900', color: C.ink, textAlign: 'center' },
  name: { flex: 1, fontSize: 14, fontWeight: '800', color: C.ink },
  value: { fontSize: 15, fontWeight: '900', color: C.ink },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 22, backgroundColor: 'rgba(27,31,69,0.92)', maxWidth: 520, alignSelf: 'center', width: '100%' },
});
