/** 画面共通の部品（ボタン・パネル） */
import { useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { C } from './art/palette';

/**
 * ボタン。連打で2回押されないよう、押した直後の 400ms は反応しない（MASTER_PROMPT 5.8）。
 * disabled のときは「近日公開」などの理由を下に出す（動かないボタンを置かない：GAME_SPEC 11.2）
 */
export function PaperButton({
  label,
  onPress,
  variant = 'normal',
  disabled = false,
  note,
  testID,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'normal' | 'ghost';
  disabled?: boolean;
  note?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const last = useRef(0);
  const press = () => {
    const now = Date.now();
    if (disabled || now - last.current < 400) return;
    last.current = now;
    onPress?.();
  };
  const bg = variant === 'primary' ? C.red : variant === 'ghost' ? 'transparent' : C.paper;
  const fg = variant === 'primary' ? '#fff' : variant === 'ghost' ? C.paper : C.ink;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={note ? `${label}（${note}）` : label}
      onPress={press}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, borderColor: variant === 'ghost' ? C.paper : C.ink },
        variant !== 'ghost' && !disabled && !pressed ? styles.btnShadow : null,
        pressed && !disabled ? { transform: [{ translateY: 3 }] } : null,
        disabled ? styles.btnDisabled : null,
        style,
      ]}
    >
      <Text style={[styles.btnText, { color: fg }, variant === 'primary' ? styles.btnTextBig : null]}>{label}</Text>
      {note ? <Text style={[styles.btnNote, { color: disabled ? C.inkSoft : fg }]}>{note}</Text> : null}
    </Pressable>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 56,
    borderRadius: 16,
    borderWidth: 3,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
  },
  btnShadow: {
    // 下に影（ハンコのようなベタ影）
    shadowColor: C.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  btnDisabled: { opacity: 0.55, backgroundColor: C.paperDark },
  btnText: { fontSize: 18, fontWeight: '800', letterSpacing: 1 },
  btnTextBig: { fontSize: 22 },
  btnNote: { fontSize: 12, marginTop: 2, fontWeight: '600' },
  panel: {
    backgroundColor: C.paper,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: C.ink,
    padding: 16,
  },
});
