/**
 * PWA（ブラウザ版）を dist/ に書き出す。
 *  1. expo export --platform web
 *  2. public/ の PWA 用ファイル（manifest・Service Worker・アイコン）を dist/ にコピー
 *  3. Service Worker のキャッシュ名にビルドの識別子を入れる（更新を確実に反映させるため）
 * 使い方：npm run build:pwa   （GitHub Pages 用は EXPO_BASE_URL=/リポジトリ名 を付ける。Actions が自動で付ける）
 */
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const pub = path.join(root, 'public');

fs.rmSync(dist, { recursive: true, force: true });
execSync('npx expo export --platform web', { cwd: root, stdio: 'inherit', env: { ...process.env, CI: '1' } });

for (const entry of fs.readdirSync(pub, { withFileTypes: true })) {
  if (entry.name === 'index.html') continue; // ひな形は expo export が使う
  fs.cpSync(path.join(pub, entry.name), path.join(dist, entry.name), { recursive: true });
}

const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const buildId = crypto.createHash('sha256').update(html).digest('hex').slice(0, 10);
const swPath = path.join(dist, 'sw.js');
// 先に保存しておくファイル（JS・効果音・画像）。dist/ からの相対パス
const precache = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (/\.(js|wav|png|ttf)$/.test(e.name)) precache.push(path.relative(dist, full).split(path.sep).join('/'));
  }
};
for (const d of ['_expo', 'assets']) if (fs.existsSync(path.join(dist, d))) walk(path.join(dist, d));
fs.writeFileSync(
  swPath,
  fs
    .readFileSync(swPath, 'utf8')
    .replace("const CACHE = 'joya-108-dev';", `const CACHE = 'joya-108-${buildId}';`)
    .replace('const PRECACHE = [];', `const PRECACHE = ${JSON.stringify(precache)};`),
);
// プライバシーポリシーと利用規約の公開ページ（ストアの申請に URL が必要）。中身はアプリと同じ legal/legal.json
const legal = require('../legal/legal.json');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
for (const kind of ['privacy', 'terms']) {
  const doc = legal[kind];
  const body = doc.sections.map((x) => `<h2>${esc(x.h)}</h2>\n<p>${esc(x.body).replace(/\n/g, '<br>')}</p>`).join('\n');
  fs.writeFileSync(
    path.join(dist, `${kind}.html`),
    `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(doc.title)}｜除夜の鐘108連打！</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:0 auto;padding:24px;line-height:1.8;color:#3a2a1e;background:#fff6e3}h1{font-size:24px}h2{font-size:17px;margin-top:28px}</style></head>
<body><h1>${esc(doc.title)}</h1><p>除夜の鐘108連打！〜煩悩が邪魔してくる〜</p>
${body}
<hr><p>運営者：${esc(legal.operator)}<br>お問い合わせ：${esc(legal.contact)}<br>最終更新：${esc(legal.updated)}</p></body></html>\n`,
  );
}

// GitHub Pages で「_」から始まるフォルダ（_expo）を配信させるため
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log(`PWA を dist/ に書き出しました（キャッシュ: joya-108-${buildId}、先に保存するファイル ${precache.length} 個）`);
