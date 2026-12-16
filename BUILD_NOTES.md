# BUILD_NOTES.md

## 環境

| 項目 | 版 |
|---|---|
| Expo SDK | 58（`expo` ~58.1.3） |
| React Native / React | 0.88.2 / 19.3.0 |
| Node.js | 22（GitHub Actions も 22） |
| Java（Android ビルド） | Temurin 17 |
| Xcode（iPhone ビルド） | GitHub Actions の macOS にある最新の正式版 |

Expo SDK 58 は作業開始時点（2026-12-16）の `latest` です。パッケージは `npx expo install` で SDK に合う版を入れています。理由なく上げないでください（MASTER_PROMPT 1-7）。

## 方針

- `android/`・`ios/` はリポジトリに入れず、ビルドのたびに `app.json` から自動生成します（`npx expo prebuild`）。ネイティブの設定は `app.json` と `plugins/` で行います。
- 署名鍵・API キーは GitHub の Secrets に入れ、リポジトリには入れません（`.gitignore` で `.jks`・`.p12`・`.p8`・`.key`・`.mobileprovision` を除外）。
- EAS（Expo のクラウドビルド）は使っていません。GitHub Actions だけで完結し、追加の有料サービスは不要です。

## 手順

| 出力 | コマンド／ワークフロー |
|---|---|
| PWA | `npm run build:pwa` → `dist/`。GitHub Pages 用は `EXPO_BASE_URL=/リポジトリ名`（Actions が自動で付ける） |
| Android | `.github/workflows/build-android.yml`（prebuild → `./gradlew assembleRelease bundleRelease`） |
| iPhone | `.github/workflows/build-ios.yml`（prebuild → `xcodebuild`。署名は `scripts/ios-signing.js`） |

署名の準備は README の「Android の署名鍵」「iPhone 版の署名」を参照してください。

## 追加したパッケージ（Phase 2）

| パッケージ | 版 | 用途 |
|---|---|---|
| expo-audio | ~58.0.12 | 効果音（`npx expo install` で SDK 58 に合う版） |

## 追加したもの（Phase 3）

| もの | 版 | 用途 |
|---|---|---|
| expo-crypto | ~58.0.9 | 匿名IDと合言葉の乱数 |
| @electric-sql/pglite（開発用） | ^0.6.3 | SQL のテスト（本物の Postgres を WebAssembly で動かす） |
| Deno（開発用・CI） | 2.x | Edge Functions の型チェックとテスト。GitHub Actions では denoland/setup-deno |
| Supabase CLI（CI） | 最新 | `deploy-supabase.yml` でデータベースと関数を反映 |

ビルド時の環境変数（GitHub の Variables から自動で入る。値はリポジトリに書かない）：

| 名前 | 中身 |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase の Project URL（Variables の `SUPABASE_URL`） |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase の公開キー（Variables の `SUPABASE_PUBLISHABLE_KEY`） |

## 確認済みの範囲（2026-12-16、Phase 3）

- `npx expo prebuild --platform android` / `--platform ios`：成功。アプリ ID `com.joya108.app`、縦画面固定、リリース署名の設定、ホーム画面名「108連打！」、iPhone のみ（iPad 非対応）。
- `npx expo export --platform android --platform ios`：成功（JS バンドル約2MB）。
- `deno check`（Edge Functions）：成功。
- `npm run build:pwa`：成功（JS 約0.6MB、効果音11個 約0.35MB）。
- Gradle / Xcode の実ビルド：未実施（GitHub Actions の初回実行で確認）。
