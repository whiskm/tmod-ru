// build_ru.cjs — сборка ru-RU файлов локализации из английских исходников, кэша перевода и правок
// node build_ru.cjs <src-en-dir> <out-ru-dir> <cache.json> <overrides.cjs>
'use strict';
const fs = require('fs'), path = require('path');
const h = require('./hjson_ru.cjs');
const P = require('./postru.cjs');

const [srcDir, outDir, cacheFile, ...ovFiles] = process.argv.slice(2);
const cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
const exact = {}, byKey = {}, regex = [];
for (const f of ovFiles) {
  const ov = require(path.resolve(f));
  Object.assign(exact, ov.exact || {});
  Object.assign(byKey, ov.byKey || {});
  for (const r of (ov.regex || [])) regex.push(r);
}

function translateLine(raw, p, bk) {
  if (raw.trim() === '') return raw;
  if (/^\{\$[^}]*\}$/.test(raw.trim())) return raw;
  if (!/[A-Za-z]{2,}/.test(raw)) return raw;
  let t = bk && bk in byKey ? byKey[bk] : undefined;
  if (t === undefined) t = exact[raw];
  if (t === undefined) { const pre = P.preprocess(raw); t = exact[pre] !== undefined ? exact[pre] : (cache[pre] !== undefined ? cache[pre] : cache[raw]); }
  if (t === undefined) return raw;
  t = P.fixTags(t.replace(/\r/g, ''));
  t = P.balanceQuotes(t);
  t = P.cleanup(t);
  for (const [re, rep] of regex) t = t.replace(re, rep);
  if (p && /(^|\.)(DisplayName\d?|Name\d?|ShortName|Title|EntryName|Modifier)$/.test(p) && t && /^[а-яё]/.test(t)) t = P.ucfirst(t);
  // ведущие/хвостовые пробелы исходника сохраняем
  const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
  return lead + t.replace(/^\s+|\s+$/g, '') + trail;
}

fs.mkdirSync(outDir, { recursive: true });
const stats = { files: 0, texts: 0, untranslated: 0, noCache: [], issues: [] };
for (const f of fs.readdirSync(srcDir)) {
  const src = fs.readFileSync(path.join(srcDir, f), 'utf8');
  const parsed = h.parseHjson(src);
  for (const s of parsed.segs) {
    let p = s.path;
    if (s.type === 'inline') {
      const before = s.raw;
      s.raw = translateLine(s.raw, p, f + '|' + p);
      if (!s.quote && !s.triple && (/^[\s]*(?:[\{\}\[\],:"'#]|\/\/|\/\*)|[\r\n]|\s$|^[-+]?\d+,\d/.test(s.raw))) s.quote = true;
    } else if (s.type === 'block') {
      s.lines = s.lines.map((l, li) => {
        const r = translateLine(l, p, f + '|' + p + '#' + li);
        if (l.trim() && r === l && /[A-Za-z]{3,}/.test(l) && !/^\{\$/.test(l.trim())) stats.untranslated++;
        return r;
      });
    }
  }
  const outPath = path.join(outDir, f);
  fs.writeFileSync(outPath, h.emitHjson(parsed, null));
  stats.files++;
}

// ---- проверка: сверяем структуру с оригиналом ----
function skeleton(text) {
  return h.parseHjson(text).segs.map(s => s.type === 'raw' ? 'R:' + s.line : s.type === 'inline' ? 'I:' + s.prefix : 'B:' + s.keyLine).join('\n');
}
let structBad = 0;
const phRe = /\{[^{}]*\}|\[[^\[\]]*\]/g;
const report = [];
for (const f of fs.readdirSync(srcDir)) {
  const a = fs.readFileSync(path.join(srcDir, f), 'utf8'), b = fs.readFileSync(path.join(outDir, f), 'utf8');
  if (skeleton(a) !== skeleton(b)) { structBad++; report.push('СКЕЛЕТ РАЗОШЁЛСЯ: ' + f); }
  const pa = h.parseHjson(a), pb = h.parseHjson(b);
  const pairs = [];
  for (let i = 0; i < pa.segs.length; i++) {
    const x = pa.segs[i], y = pb.segs[i];
    if (x.type === 'inline') pairs.push([x.raw, y.raw]);
    else if (x.type === 'block') x.lines.forEach((l, k) => pairs.push([l, y.lines[k]]));
  }
  let eng = 0, total = 0, token = 0, quoteBad = 0;
  for (const [en, ru] of pairs) {
    if (!en.trim()) continue;
    total++;
    if (ru === en && /[A-Za-z]{3,}/.test(en) && !/^\{\$/.test(en.trim())) eng++;
    const tg = (x) => (x.match(phRe) || []).map(v => v.startsWith('[c/') ? '[c]' : /^\[(i[:/]|g:|a:|p\/|s[:/]|n\d|d:|f:|\d|@)/.test(v) ? v : (v.startsWith('[') ? '[]' : v)).sort().join('');
    const ta = tg(en), tb = tg(ru);
    if (ta !== tb) token++;
    if ((ru.match(/«/g) || []).length !== (ru.match(/»/g) || []).length) quoteBad++;
  }
  stats.texts += total;
  report.push(`${f}: строк ${total}, не переведено ${eng}, теги/плейсхолдеры разошлись ${token}, кавычки ${quoteBad}`);
}
console.log(report.join('\n'));
console.log('\nИТОГО: файлов', stats.files, 'строк', stats.texts, 'скелет сломан:', structBad);
fs.writeFileSync(path.join(outDir, '_report.txt'), report.join('\n'));
