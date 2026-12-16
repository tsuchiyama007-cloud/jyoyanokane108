/** タイトル・モード選択・設定の画面 */
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { deletePlayer } from '../online/api';
import { APP_VERSION, isOnlineConfigured } from '../online/config';
import { displayName, getIdentity, resetIdentity } from '../online/identity';
import { online } from '../online/service';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G } from 'react-native-svg';
import { Bell, Bonnou, Monk } from '../ui/art/characters';
import { C } from '../ui/art/palette';
import { PaperButton, Panel } from '../ui/components';
import { useSave } from '../save/SaveContext';
import { TITLES } from '../collection/items';
import { formatTime } from './format';

export function TitleScreen({ onPlay, onSettings, onCollection, onRanking }: { onPlay: () => void; onSettings: () => void; onCollection: () => void; onRanking: () => void }) {
  const insets = useSafeAreaInsets();
  const { save } = useSave();
  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <Text style={styles.titleSmall}>除夜の鐘</Text>
      <Text style={styles.title} accessibilityRole="header">
        108連打！
      </Text>
      <Text style={styles.subtitle}>〜煩悩が邪魔してくる〜</Text>
      <View style={styles.hero}>
        <Svg width="100%" height="100%" viewBox="0 0 300 210">
          <G transform="translate(150 98) scale(0.95)">
            <Bell face="happy" skin={save.selected.bell} />
          </G>
          <G transform="translate(62 160) scale(0.8)">
            <Monk pose="happy" skin={save.selected.monk} />
          </G>
          <G transform="translate(248 60) scale(0.9)">
            <Bonnou mood="grin" />
          </G>
          <G transform="translate(262 164) scale(0.7)">
            <Bonnou mood="angry" />
          </G>
        </Svg>
      </View>
      <PaperButton label="あそぶ" variant="primary" onPress={onPlay} testID="play-button" />
      <View style={styles.row}>
        <PaperButton label="コレクション" note={`称号 ${save.unlocked.titles.length} / ${TITLES.length}`} onPress={onCollection} testID="collection-button" style={styles.half} />
        <PaperButton label="ランキング" note={isOnlineConfigured() ? 'みんなと競う' : '準備中'} onPress={onRanking} testID="ranking-button" style={styles.half} />
      </View>
      <PaperButton label="設定" onPress={onSettings} testID="settings-button" />
      <Panel style={styles.records}>
        <Text style={styles.recordsTitle}>あなたの記録</Text>
        <Record label="自己ベスト" value={`${save.bestScore.toLocaleString('ja-JP')} 点`} testID="best-score" />
        <Record label="最速クリア" value={save.bestClearTimeMs ? formatTime(save.bestClearTimeMs) : '—'} />
        <Record label="プレイ / クリア" value={`${save.totalPlays} 回 / ${save.totalClears} 回`} testID="play-count" />
        <Record label="最大コンボ" value={`${save.maxCombo}`} />
      </Panel>
    </ScrollView>
  );
}

function Record({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View style={styles.recordRow}>
      <Text style={styles.recordLabel}>{label}</Text>
      <Text style={styles.recordValue} testID={testID}>
        {value}
      </Text>
    </View>
  );
}

export function ModeScreen({
  onNormal,
  onDaily,
  dailyLeft,
  dailyBest,
  today,
  onBack,
}: {
  onNormal: () => void;
  onDaily: () => void;
  dailyLeft: number;
  dailyBest: number;
  today: string;
  onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }]}>
      <Text style={styles.heading}>モードをえらぶ</Text>
      <PaperButton label="通常モード" note="鐘を108回鳴らそう（1〜3分）" variant="primary" onPress={onNormal} testID="mode-normal" />
      <PaperButton label="地獄モード" note="近日公開" disabled />
      <PaperButton
        label="デイリーチャレンジ"
        note={dailyLeft > 0 ? `${today}・全員同じイベント順・残り${dailyLeft}回${dailyBest ? `（今日の最高 ${dailyBest.toLocaleString('ja-JP')}点）` : ''}` : `今日の挑戦は終わり（最高 ${dailyBest.toLocaleString('ja-JP')}点）。また明日！`}
        onPress={onDaily}
        disabled={dailyLeft <= 0}
        testID="mode-daily"
      />
      {dailyLeft > 0 ? <Text style={styles.modeNote}>デイリーチャレンジは1日{3}回まで。始めた時点で1回分を使います。</Text> : null}
      <PaperButton label="タイムアタック" note="近日公開" disabled />
      <PaperButton label="もどる" variant="ghost" onPress={onBack} testID="back-button" style={{ marginTop: 16 }} />
    </ScrollView>
  );
}

export function SettingsScreen({ onBack, onLegal }: { onBack: () => void; onLegal: (kind: 'privacy' | 'terms') => void }) {
  const insets = useSafeAreaInsets();
  const { save, update } = useSave();
  const [name, setName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteMsg, setDeleteMsg] = useState<string | null>(null);
  useEffect(() => {
    getIdentity().then((id) => setName(displayName(id)));
  }, []);
  const doDelete = async () => {
    setConfirmDelete(false);
    setDeleteMsg('削除しています…');
    try {
      const id = await getIdentity();
      const r = await deletePlayer(id.playerId, id.secret);
      if (r.status === 200) {
        await online.clearPending();
        const next = await resetIdentity();
        setName(displayName(next));
        setDeleteMsg('サーバーのランキングのデータを削除しました。新しい匿名IDに切り替えました。');
      } else {
        setDeleteMsg('削除できませんでした。時間をおいてもう一度お試しください。');
      }
    } catch {
      setDeleteMsg('通信できませんでした。電波のよいところでもう一度お試しください。');
    }
  };
  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }]}>
      <Text style={styles.heading}>設定</Text>
      <Panel>
        <View style={styles.settingRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingLabel}>振動</Text>
            <Text style={styles.settingNote}>鐘を叩いたときにブルッとします（スマホアプリのみ）</Text>
          </View>
          <Switch
            testID="vibration-switch"
            value={save.settings.vibration}
            onValueChange={(v) => update((s) => ({ ...s, settings: { ...s.settings, vibration: v } }))}
            trackColor={{ true: C.red, false: C.paperDark }}
          />
        </View>
        <Text style={[styles.settingLabel, { marginTop: 10 }]}>効果音</Text>
        <View style={styles.segment}>
          {VOLUMES.map((v) => (
            <PaperButton
              key={v.label}
              label={v.label}
              variant={Math.abs(save.settings.volume - v.value) < 0.01 ? 'primary' : 'normal'}
              onPress={() => update((s) => ({ ...s, settings: { ...s.settings, volume: v.value } }))}
              testID={`volume-${v.value}`}
              style={styles.segmentBtn}
            />
          ))}
        </View>
        <Text style={styles.settingNote}>iPhone はマナーモードのとき鳴りません。</Text>
        <View style={[styles.settingRow, { marginTop: 12 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingLabel}>画面のゆれ</Text>
            <Text style={styles.settingNote}>MISS のときに画面が少しゆれます</Text>
          </View>
          <Switch
            testID="shake-switch"
            value={save.settings.shake}
            onValueChange={(v) => update((s) => ({ ...s, settings: { ...s.settings, shake: v } }))}
            trackColor={{ true: C.red, false: C.paperDark }}
          />
        </View>
      </Panel>
      <Panel style={{ marginTop: 14 }}>
        <Text style={styles.settingLabel}>ランキング</Text>
        {isOnlineConfigured() ? (
          <View>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingName}>ランキングに参加する</Text>
                <Text style={styles.settingNote}>プレイの結果を匿名で送ります。あなたの名前：{name}</Text>
              </View>
              <Switch
                testID="ranking-switch"
                value={save.settings.ranking}
                onValueChange={(v) => update((s) => ({ ...s, settings: { ...s.settings, ranking: v } }))}
                trackColor={{ true: C.red, false: C.paperDark }}
              />
            </View>
            {confirmDelete ? (
              <View>
                <Text style={styles.settingNote}>サーバーにあるあなたの記録をすべて削除します。元に戻せません。端末の中の記録は消えません。</Text>
                <View style={styles.segment}>
                  <PaperButton label="削除する" variant="primary" onPress={doDelete} testID="delete-confirm" style={styles.segmentBtn} />
                  <PaperButton label="やめる" onPress={() => setConfirmDelete(false)} style={styles.segmentBtn} />
                </View>
              </View>
            ) : (
              <PaperButton label="ランキングのデータを削除" onPress={() => setConfirmDelete(true)} testID="delete-button" />
            )}
            {deleteMsg ? <Text style={styles.settingNote}>{deleteMsg}</Text> : null}
          </View>
        ) : (
          <Text style={styles.settingNote}>オンラインランキングは準備中です（サーバー未設定）。記録は端末の中にだけ保存しています。</Text>
        )}
      </Panel>
      <Panel style={{ marginTop: 14 }}>
        <Text style={styles.settingLabel}>遊び方</Text>
        <Text style={styles.howto}>
          ・金色の輪っかが、鐘のまわりの点線に重なった瞬間に鐘をタップ。{'\n'}
          ・ぴったりなら PERFECT、少しずれたら GOOD。どちらも1回に数えます。{'\n'}
          ・ずれすぎ・叩き忘れ・邪魔ものをタップすると MISS。煩悩ゲージがたまり、100%でゲームオーバー。{'\n'}
          ・イベントは画面上に予告が出ます。ヒントのとおりに対処すればボーナス！{'\n'}
          ・煩悩ゲージが100%になると「緊急チャレンジ」。赤い輪に合わせて3回叩けば復活（1プレイ1回）。{'\n'}
          ・終盤には煩悩大王が登場。3つの攻撃をしのいで撃破しよう。{'\n'}
          ・108回鳴らせばクリア。
        </Text>
      </Panel>
      <View style={[styles.segment, { marginTop: 14 }]}>
        <PaperButton label="プライバシーポリシー" onPress={() => onLegal('privacy')} testID="privacy-button" style={styles.segmentBtn} />
        <PaperButton label="利用規約" onPress={() => onLegal('terms')} testID="terms-button" style={styles.segmentBtn} />
      </View>
      <Text style={styles.version}>バージョン {APP_VERSION}</Text>
      <PaperButton label="もどる" variant="ghost" onPress={onBack} testID="back-button" style={{ marginTop: 16 }} />
    </ScrollView>
  );
}

const VOLUMES = [
  { label: 'OFF', value: 0 },
  { label: '小', value: 0.35 },
  { label: '中', value: 0.7 },
  { label: '大', value: 1 },
];

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', gap: 6, marginTop: 4 },
  settingName: { fontSize: 15, fontWeight: '800', color: C.ink },
  version: { color: C.paperDark, fontSize: 12, textAlign: 'center', marginTop: 10 },
  modeNote: { color: C.paperDark, fontSize: 12, textAlign: 'center', marginBottom: 6 },
  segmentBtn: { flex: 1, minHeight: 44, paddingHorizontal: 4, paddingVertical: 4 },
  root: { flex: 1, backgroundColor: C.night1 },
  content: { paddingHorizontal: 22, maxWidth: 480, width: '100%', alignSelf: 'center' },
  titleSmall: { color: C.paperDark, fontSize: 26, fontWeight: '900', textAlign: 'center', letterSpacing: 6 },
  title: { color: C.goldLight, fontSize: 52, fontWeight: '900', textAlign: 'center', letterSpacing: 1, textShadowColor: C.red, textShadowOffset: { width: 3, height: 3 }, textShadowRadius: 0 },
  subtitle: { color: C.paper, fontSize: 17, fontWeight: '800', textAlign: 'center', marginTop: 2 },
  hero: { height: 220, marginVertical: 6 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  heading: { color: C.paper, fontSize: 28, fontWeight: '900', textAlign: 'center', marginBottom: 16 },
  records: { marginTop: 14 },
  recordsTitle: { fontSize: 15, fontWeight: '900', color: C.ink, marginBottom: 6 },
  recordRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  recordLabel: { fontSize: 14, color: C.inkSoft, fontWeight: '700' },
  recordValue: { fontSize: 15, color: C.ink, fontWeight: '900' },
  settingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  settingLabel: { fontSize: 18, fontWeight: '900', color: C.ink },
  settingNote: { fontSize: 12, color: C.inkSoft, marginTop: 2 },
  howto: { fontSize: 14, color: C.ink, lineHeight: 22, marginTop: 6 },
});
