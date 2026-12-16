/**
 * 画面の切り替え（タイトル → モード選択 → ゲーム → リザルト）。
 * 画面遷移はここで一元管理する。
 */
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { sound } from './src/audio/sound';
import type { Unlock } from './src/collection/items';
import { challengeIdFor } from './src/game/daily';
import type { GameResult } from './src/game/GameEngine';
import { DAILY_ATTEMPTS } from './src/online/config';
import { online, type PlayRecord } from './src/online/service';
import { applyResult, dailyFor } from './src/save/saveData';
import { SaveProvider, useSave } from './src/save/SaveContext';
import { CollectionScreen } from './src/screens/CollectionScreen';
import { GameScreen } from './src/screens/GameScreen';
import { LegalScreen } from './src/screens/LegalScreen';
import { ModeScreen, SettingsScreen, TitleScreen } from './src/screens/MenuScreens';
import { RankingScreen } from './src/screens/RankingScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { C } from './src/ui/art/palette';

type Mode = 'normal' | 'daily';

type Screen =
  | { name: 'title' }
  | { name: 'mode' }
  | { name: 'settings' }
  | { name: 'collection' }
  | { name: 'ranking' }
  | { name: 'legal'; kind: 'privacy' | 'terms' }
  | { name: 'game'; mode: Mode; challengeId: string | null; seed: number; key: number }
  | {
      name: 'result';
      mode: Mode;
      challengeId: string | null;
      result: GameResult;
      newBestScore: boolean;
      newBestTime: boolean;
      unlocks: Unlock[];
      submissionId: string;
    };

const newSeed = () => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;

function Main() {
  const { save, loaded, update } = useSave();
  const [screen, setScreen] = useState<Screen>({ name: 'title' });

  // 起動したとき・アプリに戻ったときに、送れていない記録を送る
  useEffect(() => {
    online.flush();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') online.flush();
    });
    return () => sub.remove();
  }, []);

  const dailyLeft = (id: string) => DAILY_ATTEMPTS - dailyFor(save, id).used;

  const startGame = useCallback(
    (mode: Mode) => {
      sound.init(); // ボタンを押した直後に用意する（ブラウザ・iPhone はユーザー操作の後でないと音が出ない）
      if (mode === 'daily') {
        const id = challengeIdFor(new Date());
        let ok = false;
        update((s) => {
          const d = dailyFor(s, id);
          if (d.used >= DAILY_ATTEMPTS) return s;
          ok = true;
          return { ...s, daily: { ...d, used: d.used + 1 } }; // 始めた時点で1回分使う
        });
        if (!ok) {
          setScreen({ name: 'mode' });
          return;
        }
        setScreen({ name: 'game', mode, challengeId: id, seed: 0, key: Date.now() });
      } else {
        setScreen({ name: 'game', mode, challengeId: null, seed: newSeed(), key: Date.now() });
      }
    },
    [update],
  );

  const finish = useCallback(
    async (result: GameResult, record: PlayRecord, mode: Mode, challengeId: string | null) => {
      let flags: { newBestScore: boolean; newBestTime: boolean; unlocks: Unlock[] } = { newBestScore: false, newBestTime: false, unlocks: [] };
      let ranking = true;
      update((s) => {
        ranking = s.settings.ranking;
        const u = applyResult(s, result);
        flags = { newBestScore: u.newBestScore, newBestTime: u.newBestTime, unlocks: u.unlocks };
        let daily = u.data.daily;
        if (mode === 'daily' && challengeId) {
          const d = dailyFor(u.data, challengeId);
          daily = { ...d, best: Math.max(d.best, result.score) };
        }
        return { ...u.data, daily, tutorialDone: true };
      });
      const submissionId = await online.submit(record, ranking);
      setScreen({ name: 'result', mode, challengeId, result, ...flags, submissionId });
    },
    [update],
  );

  if (!loaded) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator color={C.paper} />
      </View>
    );
  }

  const today = challengeIdFor(new Date());
  switch (screen.name) {
    case 'title':
      return (
        <TitleScreen
          onPlay={() => setScreen({ name: 'mode' })}
          onSettings={() => setScreen({ name: 'settings' })}
          onCollection={() => setScreen({ name: 'collection' })}
          onRanking={() => setScreen({ name: 'ranking' })}
        />
      );
    case 'collection':
      return <CollectionScreen onBack={() => setScreen({ name: 'title' })} />;
    case 'ranking':
      return <RankingScreen onBack={() => setScreen({ name: 'title' })} onSettings={() => setScreen({ name: 'settings' })} />;
    case 'legal':
      return <LegalScreen kind={screen.kind} onBack={() => setScreen({ name: 'settings' })} />;
    case 'mode':
      return (
        <ModeScreen
          onNormal={() => startGame('normal')}
          onDaily={() => startGame('daily')}
          dailyLeft={dailyLeft(today)}
          dailyBest={dailyFor(save, today).best}
          today={today}
          onBack={() => setScreen({ name: 'title' })}
        />
      );
    case 'settings':
      return <SettingsScreen onBack={() => setScreen({ name: 'title' })} onLegal={(kind) => setScreen({ name: 'legal', kind })} />;
    case 'game': {
      const left = screen.mode === 'daily' ? dailyLeft(screen.challengeId!) : Infinity;
      const { mode, challengeId } = screen;
      return (
        <GameScreen
          key={screen.key}
          seed={screen.seed}
          mode={mode}
          challengeId={challengeId}
          canRestart={left > 0}
          restartNote={mode === 'daily' ? (left > 0 ? `1回分使います（残り${left}回）` : '今日の挑戦は終わりです') : undefined}
          firstPlay={!save.tutorialDone}
          vibration={save.settings.vibration}
          volume={save.settings.volume}
          shake={save.settings.shake}
          monkSkin={save.selected.monk}
          bellSkin={save.selected.bell}
          onFinish={(r, rec) => finish(r, rec, mode, challengeId)}
          onRestart={() => startGame(mode)}
          onQuit={() => setScreen({ name: 'title' })}
        />
      );
    }
    case 'result':
      return (
        <ResultScreen
          result={screen.result}
          mode={screen.mode}
          dailyLeft={screen.mode === 'daily' ? dailyLeft(screen.challengeId!) : null}
          newBestScore={screen.newBestScore}
          newBestTime={screen.newBestTime}
          unlocks={screen.unlocks}
          submissionId={screen.submissionId}
          onRetry={() => startGame(screen.mode)}
          onRanking={() => setScreen({ name: 'ranking' })}
          onTitle={() => setScreen({ name: 'title' })}
        />
      );
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SaveProvider>
        <View style={styles.root}>
          <View style={styles.column}>
            <Main />
          </View>
        </View>
        <StatusBar style="light" />
      </SaveProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0e1030' },
  // ブラウザで横長の画面でも、スマホ幅の縦画面で表示する
  column: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', backgroundColor: C.night1 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
