# 除夜の鐘108連打！〜煩悩が邪魔してくる〜

除夜の鐘を108回鳴らすタイミングゲーム。煩悩たちが鐘を逃がしたり、餅や猫で邪魔したり、住職を眠らせたりしてきます。操作はタップだけです。

1つのコードから **ブラウザ版（PWA）・Android アプリ・iPhone アプリ** を作ります。仕様は `GAME_SPEC.md`、開発の進め方は `MASTER_PROMPT.md`、仕様との違いや仮決めは `SPEC_NOTES.md` にあります。

## いまできること（Phase 3 まで）

| 機能 | 内容 |
|---|---|
| 画面 | タイトル → モード選択（通常モードのみ）→ ゲーム → リザルト、コレクション、設定 |
| 基本ルール | 108回の成功でクリア。PERFECT（±90ms）・GOOD（±180ms）・MISS。1打鐘につき1回だけ受け付け |
| スコア | 基本点・コンボ倍率・10／20コンボ報酬・イベント報酬・ボス撃破・108回達成ボーナス |
| 煩悩ゲージ | MISS +6%、PERFECT −1%、イベント失敗 +5〜12%、お年玉 −15% |
| 緊急チャレンジ | 煩悩ゲージ100%で発生（1プレイ1回）。5秒以内に合図に合わせて3回叩けば、ゲージ50%で復活 |
| イベント20種類 | GAME_SPEC 8 の全種類。予告つき。同時発生の禁止ルール・フェーズごとの上限と強度予算つき |
| ボス | 煩悩大王（第三部で1回、3段階・約12秒）。3段階成功で撃破、2段階以下でも部分報酬 |
| 難易度の微調整 | 苦戦中（ゲージ60%以上・MISSが多い・イベント2連続失敗）はイベントの間隔を空けて軽めに、好調なら少し詰める |
| 収集 | 住職6種・鐘8種（着せ替え、見た目だけ）・称号8種・イベント図鑑20種。解放はリザルトで通知 |
| 効果音・演出 | 効果音11種、PERFECT のきらきら、MISS の画面ゆれ、ゲージ警告、復活演出 |
| 設定 | 効果音の音量（OFF／小／中／大）・振動・画面のゆれ |
| 記録 | 自己ベスト・最速クリア・累計・イベントごとの攻略回数などを端末に保存（版3。古い版から自動で移行） |
| オンラインランキング | 総合スコア・最速クリア・PERFECT最多・デイリー × 日間・週間・月間・歴代、自分の順位。取得できないときは理由と再試行 |
| デイリーチャレンジ | 日付（日本時間）で決まる、全員同じイベント順のチャレンジ。1日3回まで（始めた時点で1回）、最高スコアがランキングに |
| 不正対策 | 送られた「タップの記録」でサーバーがプレイを最初から再現し、申告と完全に一致した記録だけを受け付ける |
| 送信 | 送れなかった記録は端末に残して自動で再送。同じ記録の二重登録なし |
| プライバシー | 匿名ID（端末で作るランダムな値）だけ。名前はIDから自動で決まる。参加のオン・オフ、サーバーのデータ削除 |

地獄モードとタイムアタックは仕様書で「将来追加」なので、「近日公開」と表示して押せないようにしています。広告は入れていません（`SPEC_NOTES.md` N-29）。

## 遊び方

- 金色の輪っかが鐘のまわりの点線に重なった瞬間に、鐘をタップします。
- 輪っかが出ていないとき（餅や猫がいる、住職が寝ているなど）は叩く必要はありません。
- 餅・猫・誘惑アイテム・偽物の鐘をタップするとMISSです。住職が寝ている間や、ボスのビームの瞬間に叩くとイベント（段階）失敗です。
- 煩悩ゲージが100%になると緊急チャレンジ。赤い輪に合わせて3回叩けば復活できます（1プレイ1回）。
- パソコンのブラウザでは、Space か Enter でも鐘を叩けます。Esc か P で一時停止します。

## 使っている技術

| 項目 | 内容 |
|---|---|
| フレームワーク | Expo SDK 58（React Native 0.88 / React 19.3）、TypeScript |
| 描画 | react-native-svg（スマホとブラウザで同じ絵） |
| 効果音 | expo-audio（音はプログラムで合成した WAV。`tools/make_sounds.py`） |
| ランキングのサーバー | Supabase（Postgres ＋ Edge Functions）。下の「ランキングのサーバーを用意する」 |
| 保存 | AsyncStorage（スマホはアプリ内、ブラウザは localStorage） |
| テスト | Jest（jest-expo） |
| ビルド | GitHub Actions（PWA → GitHub Pages、Android → APK / AAB、iPhone → シミュレーター用・IPA） |

仕様書は Unity 前提ですが、このリポジトリは Expo で作っています。読み替えは `SPEC_NOTES.md` の N-01 にあります。

## はじめに（GitHub に置く）

1. GitHub で新しいリポジトリを作ります（例：`joya-108`。公開・非公開どちらでも可）。
2. このフォルダで次を実行して push します（コミット履歴は作成済みです）。

   ```bash
   git remote add origin https://github.com/<ユーザー名>/joya-108.git
   git push -u origin main
   ```

3. **Settings → Pages → Source** を「**GitHub Actions**」にします（PWA の公開に必要）。
4. **Actions** タブで「Deploy PWA」と「Build Android」が動いていることを確認します。
   最初の「Deploy PWA」は Pages の設定前に動いて失敗することがあります。その場合は Actions 画面から「Re-run」してください。

## 出力されるもの

| 出力先 | ワークフロー | いつ動く | できるもの |
|---|---|---|---|
| PWA（ブラウザ版） | `deploy-pwa.yml` | main に push | GitHub Pages で公開：`https://<ユーザー名>.github.io/joya-108/`（プライバシーポリシー：`…/privacy.html`、利用規約：`…/terms.html`） |
| Android | `build-android.yml` | main に push／タグ | APK（実機確認用）と AAB（Google Play 用） |
| iPhone | `build-ios.yml` | 手動実行／タグ | シミュレーター用アプリ（いつも）、IPA（署名の登録後）、TestFlight へのアップロード（API キーの登録後） |
| ランキングのサーバー | `deploy-supabase.yml` | 手動実行だけ | Supabase にデータベースと Edge Functions を反映（テストが通ったときだけ） |

できたファイルは、Actions の実行結果ページの下にある **Artifacts** からダウンロードできます（30日間）。
iPhone 版を push のたびに動かさないのは、非公開リポジトリでは macOS の実行時間が Linux の10倍として数えられるためです。

## ランキングのサーバーを用意する（Supabase）

サーバーを用意しなくても、ゲームは全部遊べます（ランキング画面は「準備中」と表示されます）。

### なぜ Supabase か

- 無料プランで始められ、データベース（Postgres）とサーバーの処理（Edge Functions）が1か所にそろう。
- Edge Functions は TypeScript（Deno）で動くので、アプリと同じゲームの計算をそのままサーバーで使える（不正対策でプレイを再現するため）。
- 無料プランの条件（2026年12月に確認）：Edge Functions は月50万回まで。**7日間ほとんど使われないと、プロジェクトが一時停止**されます（データは残り、管理画面の「Resume project」で戻せます）。止まらないようにするには有料の Pro プラン（月25ドル〜）が必要です。有料プランへの切り替えは、必要になったときにご自身で判断してください。最新の料金は https://supabase.com/pricing で確かめてください。

### 手順

1. https://supabase.com でアカウントを作り、**New project** を作ります（Region は「Northeast Asia (Tokyo)」がおすすめ）。データベースのパスワードは控えておきます。
2. プロジェクトの **Project Settings → API Keys** で、次の2つを確認します。
   - Project URL（`https://xxxx.supabase.co`）
   - **Publishable key**（`sb_publishable_...`）。古いプロジェクトでは anon key でも動きます。
   - ⚠ **Secret key（service_role）はアプリやリポジトリに絶対に入れないでください。** サーバーの関数は自動で受け取ります。
3. Supabase の **Account → Access Tokens** で、アクセストークンを作ります。
4. GitHub のリポジトリの **Settings → Secrets and variables → Actions** に登録します。

   | 種類 | 名前 | 中身 |
   |---|---|---|
   | Secrets | `SUPABASE_ACCESS_TOKEN` | 手順3のトークン |
   | Secrets | `SUPABASE_PROJECT_REF` | URL の `https://<ここ>.supabase.co` の部分 |
   | Secrets | `SUPABASE_DB_PASSWORD` | 手順1のパスワード |
   | Variables | `SUPABASE_URL` | Project URL |
   | Variables | `SUPABASE_PUBLISHABLE_KEY` | Publishable key（アプリに入る公開用のキー） |

5. **Actions → Deploy Supabase → Run workflow** を実行します（データベースの表と関数、Edge Functions が作られます）。
6. **Deploy PWA** と **Build Android**（必要なら **Build iOS**）をもう一度実行すると、ランキングにつながったアプリができます。

### 手元で確かめる

本物の SQL とサーバーの処理を手元で動かせます（[Deno](https://deno.com) が必要）。

```bash
npm run server:local     # http://localhost:54321 で、ランキングのサーバーが動く
EXPO_PUBLIC_SUPABASE_URL=http://localhost:54321 EXPO_PUBLIC_SUPABASE_ANON_KEY=local-dev-key-0000000000 npm run web
```

## ブラウザで試す

- **公開版：** `https://<ユーザー名>.github.io/joya-108/`（main に push するたびに自動更新）
- **手元で：** `npm install` → `npm run web`
- スマホのブラウザで「ホーム画面に追加」すると、アプリのように全画面で遊べます。一度開けば電波がなくても起動します。

## スマホで試す

- **Android：** Actions の「Build Android」の結果から `joya-108-android-…` をダウンロードし、中の `.apk` をスマホに入れます（「提供元不明のアプリ」の許可が必要です）。
- **開発中にすぐ試す：** `npx expo start` → スマホの Expo Go アプリで QR コードを読み取ります。
- **iPhone：** Actions 画面で「Build iOS」を手動実行すると、シミュレーター用のアプリができます。実機や TestFlight には、下の「iPhone 版の署名」の準備が必要です。

ホーム画面のアプリ名は「108連打！」です（`app.json` の `plugins` → `withDisplayName` で変更できます）。

## 開発のしかた

```bash
npm install
npm run web         # ブラウザで動かす
npx expo start      # スマホの Expo Go で動かす
npm run typecheck   # 型チェック
npm test            # 自動テスト
npm run build:pwa   # PWA を dist/ に書き出す
npm run sync:server # src/game をサーバー用にコピー（src/game を変えたら必ず実行。忘れるとテストが失敗する）
npm run test:sql    # ランキングの SQL のテスト（PGlite）
npm run test:server # サーバーの処理のテスト（Deno が必要）
```

### フォルダ構成

```
App.tsx                      画面の切り替え（タイトル → モード選択 → ゲーム → リザルト）
src/game/                    ゲームロジック（画面に依存しない TypeScript。単体テストできる）
  config.ts                  数値（判定幅・点数・倍率・ゲージ・フェーズ・イベント間隔）※ここに集約
  scoring.ts                 タイミング判定とスコア計算（TimingJudge / ScoreManager の役割）
  GameEngine.ts              ゲーム進行・打鐘・入力・終了判定（GameFlowController の役割）
  rng.ts                     シード付き乱数
  events/definitions.ts      イベントのデータ（強度・重み・同時発生禁止・報酬など）
  events/EventDirector.ts    イベントの抽選
  events/GameEvent.ts        イベントの共通ライフサイクル（予告 → 効果中 → 終了）
  events/catalog.ts          イベント19種類の動き（E01〜E19）
  events/boss.ts             ボス「煩悩大王」（E20）
  events/helpers.ts          鐘を移動させる処理など、イベント共通の道具
  daily.ts                   デイリーチャレンジ（日付・シード・イベントの予定表）
  verify.ts                  ランキングに送る記録の形と、サーバーでの検証（プレイの再現）
  playerName.ts              ランキングの名前（IDから自動）
src/online/                  ランキング（通信・匿名ID・送信待ちと再送）
src/collection/              収集（住職・鐘・称号の一覧と解放条件）
src/audio/                   効果音
src/save/                    セーブデータ（版番号つき・壊れていても起動できる）
src/screens/                 画面（ゲーム・リザルト・タイトル・モード選択・設定・コレクション）
src/ui/                      ゲームの絵（GameField）と部品、仮イラスト（art/）
__tests__/                   自動テスト
public/ scripts/             PWA 用ファイルと書き出しスクリプト
plugins/                     Android のリリース署名、ホーム画面のアプリ名
tools/                       効果音・アイコンを作るスクリプト
supabase/migrations/         ランキングのデータベース（表・権限・ランキングの関数）
supabase/functions/          Edge Functions（submit-score・delete-player）。_shared/game は src/game の自動コピー
legal/legal.json             プライバシーポリシー・利用規約（アプリ内と公開ページの両方に使う）
docs/                        ストア提出の資料（STORE_LISTING.md・RELEASE_CHECKLIST.md）
.github/workflows/           自動ビルド
```

### よくある変更のしかた

- **数値を変える：** `src/game/config.ts`（判定幅・点数・ゲージ）、`src/game/events/definitions.ts`（イベントごとの報酬・ペナルティ・重み）。変える前に `SPEC_NOTES.md` に理由を書きます。
- **イベントを足す・変える：** `events/types.ts` の `EventId` → `definitions.ts` にデータ（札 `tags` で同時発生のルールが決まる。ルールは `CONFLICT_PAIRS`）→ `catalog.ts` に `GameEvent`（打鐘の数で長さが決まるものは `BeatCountEvent`）を継承したクラス → `createEvent` に登録 → `src/ui/GameField.tsx` に絵。
- **解放条件を変える：** `src/collection/items.ts`。
- **絵を差し替える：** `src/ui/art/characters.tsx`（`ART_ASSET_LIST.md` に一覧があります）。当たり判定は `config.ts` と各イベントの値なので、絵を変えても影響しません。

## Android の署名鍵（Google Play に出すとき）

署名鍵を登録しないと、デバッグ鍵で署名します（APK は実機で試せますが、AAB は Google Play に出せません。ファイル名に `debugsigned` と付きます）。

1. アップロード鍵を作ります（JDK の `keytool` を使います。**作った鍵とパスワードはなくさないよう、安全な場所に保管**してください）。

   ```bash
   keytool -genkeypair -v -keystore upload-keystore.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```

2. 鍵を文字にします。

   ```bash
   # Mac / Linux
   base64 -i upload-keystore.jks | tr -d '\n' > keystore-base64.txt
   # Windows（PowerShell）
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("upload-keystore.jks")) | Out-File -Encoding ascii keystore-base64.txt
   ```

3. GitHub の **Settings → Secrets and variables → Actions → New repository secret** で登録します。

   | 名前 | 中身 |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | `keystore-base64.txt` の中身 |
   | `ANDROID_KEYSTORE_PASSWORD` | キーストアのパスワード |
   | `ANDROID_KEY_ALIAS` | `upload`（上のコマンドの `-alias`） |
   | `ANDROID_KEY_PASSWORD` | 鍵のパスワード（キーストアと同じなら登録しなくてよい） |

通し番号（versionCode）は Actions の実行番号を使います。番号を飛ばしたいときは **Variables** に `VERSION_CODE_OFFSET` を登録します。

## iPhone 版の署名（実機・TestFlight で使うとき）

署名なしでも、シミュレーター用のビルドは毎回作られます（ビルドが通るかの確認用）。実機で動かしたり App Store に出したりするには、**Apple Developer Program（有料）** への登録が必要です。Mac がなくても、次の手順で準備できます。

1. 秘密鍵と証明書署名要求（CSR）を作ります（Windows は Git Bash などで `openssl` を使います）。

   ```bash
   openssl genrsa -out ios-dist.key 2048
   openssl req -new -key ios-dist.key -out ios-dist.csr -subj "/CN=joya-108"
   ```

2. [Apple Developer](https://developer.apple.com/account/) の **Certificates** で「Apple Distribution」証明書を作り、`ios-dist.csr` をアップロードして、できた `distribution.cer` をダウンロードします。
3. 証明書を `.p12` にまとめます（パスワードを決めて入力します）。

   ```bash
   openssl x509 -inform DER -in distribution.cer -out distribution.pem
   openssl pkcs12 -export -legacy -inkey ios-dist.key -in distribution.pem -out ios-dist.p12
   ```

4. **Identifiers** で App ID `com.joya108.app` を登録し、**Profiles** で「App Store Connect」用のプロビジョニングプロファイルを作ってダウンロードします（`.mobileprovision`）。
5. `.p12` と `.mobileprovision` を、Android の手順2と同じ方法で base64 の文字にし、Secrets に登録します。

   | 名前 | 中身 |
   |---|---|
   | `IOS_CERTIFICATE_P12_BASE64` | `.p12` を base64 にしたもの |
   | `IOS_CERTIFICATE_PASSWORD` | `.p12` のパスワード |
   | `IOS_PROVISIONING_PROFILE_BASE64` | `.mobileprovision` を base64 にしたもの |
   | `IOS_TEAM_ID` | チーム ID（Apple Developer の Membership に表示される10文字） |

6. （任意）TestFlight へ自動でアップロードするには、App Store Connect の **Users and Access → Integrations** で API キーを作り、次も登録します。

   | 名前 | 中身 |
   |---|---|
   | `APPSTORE_API_KEY_ID` | キー ID |
   | `APPSTORE_API_ISSUER_ID` | Issuer ID |
   | `APPSTORE_API_KEY_P8_BASE64` | `AuthKey_…p8` を base64 にしたもの |

`.jks`・`.p12`・`.key`・`.p8`・`.mobileprovision` は `.gitignore` に入っているので、誤ってコミットされません。

## まだ確認できていないこと

- Supabase の本番プロジェクトへの反映（`Deploy Supabase`）は、まだ一度も行っていません。手元では、本物の SQL（PGlite）と本物の受付処理を使ったサーバーで、送信・ランキング・再送・削除まで確認しています。
- ストアへの提出は、まだ行っていません。提出前に `docs/RELEASE_CHECKLIST.md` を確認してください（運営者名・問い合わせ先の記入が必要です）。
- 実機（Android / iPhone）での動作確認は、まだ行っていません。タップの遅れ（判定幅の調整）、効果音の遅れ、低〜中性能の端末での動きは実機で確かめる必要があります。
- Android の最終ビルド（Gradle）と iPhone のビルド（Xcode）は、開発に使った環境では実行できないため、GitHub Actions での初回実行が最初の確認になります。Android・iPhone 用プロジェクトの自動生成（アプリ ID・署名設定・縦画面固定・アプリ名）と JS の書き出しまでは確認済みです。エラーが出たらログを共有してください。
- GitHub Pages 上での公開はまだ行っていません（サブパスでの配信・インストール可能・オフライン起動は手元のブラウザで確認済み）。
