/**
 * ランキング用の匿名ID（GAME_SPEC 13.3「匿名IDなど、必要最小限の識別情報」）。
 * 端末で作ったランダムなIDと合言葉だけを使う。メールアドレス・電話番号・端末IDなどは集めない。
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { playerNameFor } from '../game/playerName';

const KEY = 'joya108.player';

export interface Identity {
  playerId: string;
  secret: string;
}

let cached: Identity | null = null;

function create(): Identity {
  const bytes = Crypto.getRandomBytes(32);
  return { playerId: Crypto.randomUUID().toLowerCase(), secret: [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('') };
}

export async function getIdentity(): Promise<Identity> {
  if (cached) return cached;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const o = raw ? JSON.parse(raw) : null;
    if (o && typeof o.playerId === 'string' && typeof o.secret === 'string' && o.secret.length >= 32) {
      cached = { playerId: o.playerId, secret: o.secret };
      return cached;
    }
  } catch {
    // 壊れていたら作り直す
  }
  cached = create();
  await AsyncStorage.setItem(KEY, JSON.stringify(cached)).catch(() => {});
  return cached;
}

/** データ削除の後に、新しいIDに切り替える */
export async function resetIdentity(): Promise<Identity> {
  cached = create();
  await AsyncStorage.setItem(KEY, JSON.stringify(cached)).catch(() => {});
  return cached;
}

export function displayName(id: Identity): string {
  return playerNameFor(id.playerId);
}
