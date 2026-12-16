/**
 * サーバー（Supabase Edge Functions、Deno）でも同じゲームの計算を使うため、
 * src/game/ を supabase/functions/_shared/game/ にコピーする。
 * Deno は import に拡張子が必要なので、'./config' → './config.ts' のように書き換える。
 *
 * 使い方：
 *   npm run sync:server          コピーする（src/game を変えたら必ず実行）
 *   npm run sync:server -- --check  コピーが最新か確かめる（違えばエラー。テストと CI で使う）
 */
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const src = path.join(root, 'src/game');
const dst = path.join(root, 'supabase/functions/_shared/game');
const HEADER = '// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。\n';

function listTs(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return listTs(full, base);
    return e.name.endsWith('.ts') ? [path.relative(base, full)] : [];
  });
}

function transform(code) {
  return HEADER + code.replace(/(from\s+['"])(\.{1,2}\/[^'"]+?)(['"])/g, (m, a, spec, b) => (spec.endsWith('.ts') ? m : `${a}${spec}.ts${b}`));
}

function expected() {
  return new Map(listTs(src).map((f) => [f, transform(fs.readFileSync(path.join(src, f), 'utf8'))]));
}

function check() {
  const want = expected();
  const have = fs.existsSync(dst) ? listTs(dst) : [];
  const problems = [];
  for (const [f, code] of want) {
    const p = path.join(dst, f);
    if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== code) problems.push(f);
  }
  for (const f of have) if (!want.has(f)) problems.push(`${f}（不要）`);
  return problems;
}

module.exports = { check, transform };

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const p = check();
    if (p.length) {
      console.error('サーバー用のコピーが古いです。npm run sync:server を実行してください：\n  ' + p.join('\n  '));
      process.exit(1);
    }
    console.log('サーバー用のコピーは最新です');
  } else {
    fs.rmSync(dst, { recursive: true, force: true });
    for (const [f, code] of expected()) {
      fs.mkdirSync(path.dirname(path.join(dst, f)), { recursive: true });
      fs.writeFileSync(path.join(dst, f), code);
    }
    console.log(`src/game を ${path.relative(root, dst)} にコピーしました`);
  }
}
