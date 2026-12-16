/**
 * セーブデータを画面から使うための入口。端末への保存は AsyncStorage
 * （Android / iPhone はアプリ内の保存領域、ブラウザ版は localStorage）。
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { defaultSave, parseSave, type SaveData } from './saveData';

const KEY = 'joya108.save';
const BROKEN_KEY = 'joya108.save.broken';

interface SaveApi {
  save: SaveData;
  loaded: boolean;
  update: (fn: (s: SaveData) => SaveData) => void;
}

const Ctx = createContext<SaveApi | null>(null);

export function SaveProvider({ children }: { children: ReactNode }) {
  const [save, setSave] = useState<SaveData>(defaultSave);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(save);

  useEffect(() => {
    let alive = true;
    (async () => {
      let raw: string | null = null;
      try {
        raw = await AsyncStorage.getItem(KEY);
      } catch {
        raw = null; // 読めなくても初期データで起動する
      }
      const { data, recovered } = parseSave(raw);
      if (recovered && raw) {
        // 壊れていたデータは調査用に残してから、初期データで続ける
        AsyncStorage.setItem(BROKEN_KEY, raw).catch(() => {});
      }
      if (!alive) return;
      latest.current = data;
      setSave(data);
      setLoaded(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const update = useCallback((fn: (s: SaveData) => SaveData) => {
    const next = fn(latest.current);
    latest.current = next;
    setSave(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {
      // 保存に失敗してもゲームは止めない（次の保存で再度書き込む）
    });
  }, []);

  const value = useMemo(() => ({ save, loaded, update }), [save, loaded, update]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSave(): SaveApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('SaveProvider の内側で使ってください');
  return v;
}
