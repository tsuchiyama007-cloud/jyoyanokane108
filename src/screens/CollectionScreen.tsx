/**
 * コレクション画面（GAME_SPEC 11.6）：住職・鐘・称号・イベント図鑑。
 * 未獲得のものはシルエットと解放条件を出す。住職と鐘はタップで着せ替え（見た目だけ）。
 */
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G } from 'react-native-svg';
import { BELLS, MONKS, TITLES, type Item } from '../collection/items';
import { EVENT_DEFINITIONS, EVENT_IDS } from '../game/events/definitions';
import { useSave } from '../save/SaveContext';
import { Bell, Bonnou, Monk } from '../ui/art/characters';
import { C } from '../ui/art/palette';
import { PaperButton, Panel } from '../ui/components';

type Tab = 'monk' | 'bell' | 'title' | 'event';
const TABS: { id: Tab; label: string }[] = [
  { id: 'monk', label: '住職' },
  { id: 'bell', label: '鐘' },
  { id: 'title', label: '称号' },
  { id: 'event', label: '図鑑' },
];
const PHASE_NAME = ['', '第一部', '第二部', '第三部'];

export function CollectionScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { save, update } = useSave();
  const [tab, setTab] = useState<Tab>('monk');

  // そのタブで解放済みのものを「見た」ことにする（NEW を消す）
  const unlockedKeys = (t: Tab): string[] =>
    t === 'monk'
      ? save.unlocked.monks.map((id) => `monk:${id}`)
      : t === 'bell'
        ? save.unlocked.bells.map((id) => `bell:${id}`)
        : t === 'title'
          ? save.unlocked.titles.map((id) => `title:${id}`)
          : EVENT_IDS.filter((id) => (save.eventStats[id]?.seen ?? 0) > 0).map((id) => `event:${id}`);
  const isNew = (key: string) => !save.viewed.includes(key);
  const newCount = (t: Tab) => unlockedKeys(t).filter((k) => isNew(k) && k !== 'monk:normal' && k !== 'bell:normal').length;

  useEffect(() => {
    const keys = unlockedKeys(tab).filter(isNew);
    if (keys.length === 0) return;
    // 少し見せてから既読にする
    const timer = setTimeout(() => update((s) => ({ ...s, viewed: [...new Set([...s.viewed, ...keys])] })), 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, save.unlocked, save.eventStats]);

  const card = (key: string, unlocked: boolean, art: React.ReactNode, title: string, body: string, opts: { selected?: boolean; onPress?: () => void; progress?: [number, number]; testID?: string } = {}) => (
    <Pressable
      key={key}
      onPress={unlocked ? opts.onPress : undefined}
      accessibilityRole={opts.onPress && unlocked ? 'button' : undefined}
      accessibilityLabel={`${title}。${body}`}
      testID={opts.testID}
      style={[styles.card, opts.selected ? styles.cardSelected : null]}
    >
      <View style={styles.cardArt}>{art}</View>
      <Text style={[styles.cardTitle, !unlocked ? { color: C.inkSoft } : null]} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.cardBody} numberOfLines={3}>
        {body}
      </Text>
      {opts.progress && !unlocked ? (
        <View style={styles.progress}>
          <View style={[styles.progressFill, { width: `${(opts.progress[0] / opts.progress[1]) * 100}%` }]} />
        </View>
      ) : null}
      {opts.selected ? <Text style={styles.badgeOn}>使用中</Text> : null}
      {unlocked && isNew(key) && key !== 'monk:normal' && key !== 'bell:normal' ? <Text style={styles.badgeNew}>NEW</Text> : null}
    </Pressable>
  );

  const lockText = (it: Item<string>) => `🔒 ${it.hidden ? '？？？（隠し条件）' : it.condition}`;

  let content: React.ReactNode = null;
  if (tab === 'monk') {
    content = MONKS.map((m) => {
      const un = save.unlocked.monks.includes(m.id);
      return card(
        `monk:${m.id}`,
        un,
        <Svg width="100%" height="100%" viewBox="-60 -80 120 150">
          <Monk pose={un ? 'happy' : 'idle'} skin={m.id} silhouette={!un} />
        </Svg>,
        un ? m.name : '？？？',
        un ? m.description : lockText(m),
        {
          selected: save.selected.monk === m.id,
          onPress: () => update((s) => ({ ...s, selected: { ...s.selected, monk: m.id } })),
          progress: m.hidden ? undefined : m.progress?.(save),
          testID: `monk-${m.id}`,
        },
      );
    });
  } else if (tab === 'bell') {
    content = BELLS.map((b) => {
      const un = save.unlocked.bells.includes(b.id);
      return card(
        `bell:${b.id}`,
        un,
        <Svg width="100%" height="100%" viewBox="-80 -110 160 220">
          <Bell skin={b.id} silhouette={!un} />
        </Svg>,
        un ? b.name : '？？？',
        un ? b.description : lockText(b),
        {
          selected: save.selected.bell === b.id,
          onPress: () => update((s) => ({ ...s, selected: { ...s.selected, bell: b.id } })),
          progress: b.progress?.(save),
          testID: `bell-${b.id}`,
        },
      );
    });
  } else if (tab === 'title') {
    content = TITLES.map((t) => {
      const un = save.unlocked.titles.includes(t.id);
      return card(
        `title:${t.id}`,
        un,
        <Text style={[styles.titleIcon, !un ? { opacity: 0.3 } : null]}>{un ? '🏅' : '❔'}</Text>,
        un ? t.name : '？？？',
        un ? `${t.description}（${t.condition}）` : lockText(t),
        { progress: t.hidden ? undefined : t.progress?.(save) },
      );
    });
  } else {
    content = EVENT_IDS.map((id) => {
      const def = EVENT_DEFINITIONS[id];
      const st = save.eventStats[id];
      const seen = (st?.seen ?? 0) > 0;
      return card(
        `event:${id}`,
        seen,
        <Svg width="100%" height="100%" viewBox="-40 -50 80 80">
          <Bonnou king={id === 'E20'} silhouette={!seen} mood={seen ? 'grin' : 'grin'} />
        </Svg>,
        seen ? `${id} ${def.name}` : `${id} ？？？`,
        seen ? `${def.description}\n対処：${def.hint}　攻略 ${st!.success} / 失敗 ${st!.fail}` : `${PHASE_NAME[def.phaseFrom]}から出会えるかも`,
      );
    });
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
      <Text style={styles.heading}>コレクション</Text>
      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Pressable key={t.id} onPress={() => setTab(t.id)} style={[styles.tab, tab === t.id ? styles.tabOn : null]} accessibilityRole="tab" testID={`tab-${t.id}`}>
            <Text style={[styles.tabText, tab === t.id ? { color: '#fff' } : null]}>{t.label}</Text>
            {newCount(t.id) > 0 ? <View style={styles.dot} /> : null}
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + 90 }]}>
        {tab === 'monk' || tab === 'bell' ? <Text style={styles.note}>タップで着せ替え（見た目だけ変わります）</Text> : null}
        <View style={styles.gridInner}>{content}</View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 8 }]}>
        <Panel style={{ padding: 0, borderWidth: 0, backgroundColor: 'transparent' }}>
          <PaperButton label="もどる" variant="ghost" onPress={onBack} testID="back-button" />
        </Panel>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.night1 },
  heading: { color: C.paper, fontSize: 26, fontWeight: '900', textAlign: 'center' },
  tabs: { flexDirection: 'row', marginHorizontal: 16, marginTop: 10, gap: 6 },
  tab: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 3, borderColor: C.ink, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: C.red },
  tabText: { fontSize: 16, fontWeight: '900', color: C.ink },
  dot: { position: 'absolute', top: 4, right: 6, width: 10, height: 10, borderRadius: 5, backgroundColor: C.gold, borderWidth: 1.5, borderColor: C.ink },
  grid: { paddingHorizontal: 12, paddingTop: 8, maxWidth: 520, width: '100%', alignSelf: 'center' },
  gridInner: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  note: { color: C.paperDark, fontSize: 12, textAlign: 'center', marginBottom: 6 },
  card: { width: '48.5%', backgroundColor: C.paper, borderRadius: 14, borderWidth: 3, borderColor: C.ink, padding: 8, marginBottom: 8, minHeight: 190 },
  cardSelected: { borderColor: C.red, backgroundColor: '#fff0d8' },
  cardArt: { height: 92, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 14, fontWeight: '900', color: C.ink, marginTop: 4 },
  cardBody: { fontSize: 11, color: C.inkSoft, marginTop: 2, lineHeight: 15 },
  progress: { height: 6, borderRadius: 3, backgroundColor: C.paperDark, overflow: 'hidden', marginTop: 6 },
  progressFill: { height: '100%', backgroundColor: C.good },
  badgeOn: { position: 'absolute', top: 6, left: 6, backgroundColor: C.red, color: '#fff', fontSize: 10, fontWeight: '900', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  badgeNew: { position: 'absolute', top: 6, right: 6, backgroundColor: C.gold, color: C.ink, fontSize: 10, fontWeight: '900', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  titleIcon: { fontSize: 44 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 22, backgroundColor: 'rgba(27,31,69,0.92)', maxWidth: 520, alignSelf: 'center', width: '100%' },
});
