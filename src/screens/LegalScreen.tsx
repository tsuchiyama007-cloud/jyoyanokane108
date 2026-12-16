/** プライバシーポリシー・利用規約（中身は legal/legal.json。公開ページ privacy.html / terms.html と同じ文） */
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import legal from '../../legal/legal.json';
import { C } from '../ui/art/palette';
import { PaperButton, Panel } from '../ui/components';

export function LegalScreen({ kind, onBack }: { kind: 'privacy' | 'terms'; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const doc = legal[kind];
  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <Text style={styles.heading}>{doc.title}</Text>
      <Panel>
        {doc.sections.map((s) => (
          <View key={s.h} style={{ marginBottom: 12 }}>
            <Text style={styles.h}>{s.h}</Text>
            <Text style={styles.body}>{s.body}</Text>
          </View>
        ))}
        <Text style={styles.meta}>運営者：{legal.operator}</Text>
        <Text style={styles.meta}>お問い合わせ：{legal.contact}</Text>
        <Text style={styles.meta}>最終更新：{legal.updated}</Text>
      </Panel>
      <PaperButton label="もどる" variant="ghost" onPress={onBack} testID="back-button" style={{ marginTop: 14 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.night1 },
  content: { paddingHorizontal: 18, maxWidth: 560, width: '100%', alignSelf: 'center' },
  heading: { color: C.paper, fontSize: 24, fontWeight: '900', textAlign: 'center', marginBottom: 12 },
  h: { fontSize: 15, fontWeight: '900', color: C.ink, marginBottom: 4 },
  body: { fontSize: 13, color: C.ink, lineHeight: 21 },
  meta: { fontSize: 12, color: C.inkSoft, marginTop: 4 },
});
