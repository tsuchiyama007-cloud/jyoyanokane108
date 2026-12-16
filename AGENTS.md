# 開発の約束（AI・人の共通）

- ゲーム仕様の正本は `GAME_SPEC.md`、進め方は `MASTER_PROMPT.md`。
- 仕様との違い・仮決めは `SPEC_NOTES.md`。**仕様書は Unity 前提だが、このリポジトリは Expo**（読み替えは N-01）。
- 数値（判定幅・点数・倍率・ゲージ）は `src/game/config.ts` と `src/game/events/definitions.ts` に集める。変えるときは先に SPEC_NOTES.md に理由を書いて承認をもらう。
- ゲームのルールは `src/game/`（画面に依存しない）に書き、画面（`src/screens/`・`src/ui/`）には書かない。
- 未実装の機能を動くように見せない（ボタンは「近日公開」で押せないようにする）。
- API キーや秘密情報をソースコードに入れない。

## Expo について

Expo は版ごとに API が大きく変わる。記憶に頼らず、`node_modules/<パッケージ>/build/*.d.ts` の型定義か、`package.json` の expo の版に合ったドキュメント（https://docs.expo.dev/versions/v58.0.0/）を確認する。
パッケージの追加は `npx expo install <パッケージ>`。
`android/` と `ios/` は `app.json` から自動生成する（手で作らない・編集しない）。ネイティブの設定は `app.json` と `plugins/` で行う。

## コマンド

```bash
npm run typecheck   # 型チェック
npm test            # テスト（Jest）
npm run web         # ブラウザで開発用に起動
npm run build:pwa   # PWA を dist/ に書き出す
```

作業の最後に `npm run typecheck` と `npm test` を通す。報告は MASTER_PROMPT 12 の形式で、「ビルド成功」と「実機で正常動作」を区別する。
