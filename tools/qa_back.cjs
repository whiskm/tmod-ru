// qa_back.cjs — обратный перевод ru->en и сравнение смысла с оригиналом
// node qa_back.cjs <en-dir> <ru-dir> <cache.json>
'use strict';
const fs = require('fs'), path = require('path');
const h = require('./hjson_ru.cjs');

const [enDir, ruDir, cacheFile] = process.argv.slice(2);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function mask(s) {
  // теги Terraria и ссылки на ключи -> <n>, текст остаётся
  const toks = [];
  const put = (t) => '<' + (toks.push(t) - 1) + '>';
  let out = '', i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '[') {
      let d = 0, j = i;
      for (; j < s.length; j++) { if (s[j] === '[') d++; else if (s[j] === ']') { d--; if (d === 0) break; } }
      if (j >= s.length) { out += ch; i++; continue; }
      const inner = s.slice(i + 1, j);
      const cm = inner.match(/^c\/([0-9a-fA-F]{6}):/);
      if (cm) { out += put('[c]') + s.slice(i + 1 + cm[0].length, j) + put('[/c]'); }
      else if (/^(i[:/]|g:|a:|p\/|s[:/]|n\d|d:|f:|\d|@|[A-Za-z0-9_]+\/)/.test(inner) || inner === 'Shift') out += put(s.slice(i, j + 1));
      else out += s.slice(i, j + 1);
      i = j + 1; continue;
    }
    if (ch === '{') { const m = s.slice(i).match(/^\{\$[^}]*\}|^\{[^{}]*\}/); if (m) { out += put(m[0]); i += m[0].length; continue; } }
    out += ch; i++;
  }
  return out;
}

async function gtx(q, sl, tl, tries = 4) {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=` + encodeURIComponent(q);
  for (let a = 0; a < tries; a++) {
    try {
      const r = await fetch(url);
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (a + 1)); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      return j[0].map(x => x[0]).join('');
    } catch (e) { if (a === tries - 1) throw e; await sleep(1200 * (a + 1)); }
  }
}

(async () => {
  const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : {};
  const items = [];
  for (const f of fs.readdirSync(enDir)) {
    const pa = h.parseHjson(fs.readFileSync(path.join(enDir, f), 'utf8'));
    const pb = h.parseHjson(fs.readFileSync(path.join(ruDir, f), 'utf8'));
    for (let i = 0; i < pa.segs.length; i++) {
      const x = pa.segs[i], y = pb.segs[i];
      const push = (en, ru, key) => {
        if (!en || !ru || en === ru) return;
        if (!/[A-Za-z]{2,}/.test(en)) return;
        if (!/[А-Яа-яЁё]/.test(ru)) return;
        items.push({ f, key, en, ru });
      };
      if (x.type === 'inline') push(x.raw, y.raw, x.path);
      else if (x.type === 'block') x.lines.forEach((l, k) => push(l, y.lines[k], x.path + '#' + k));
    }
  }
  const todo = items.map(it => ({ it, masked: mask(it.ru) })).filter(o => !(o.masked in cache));
  console.log('всего строк', items.length, 'в кэше', items.length - todo.length, 'перевести', todo.length);
  // пачки
  const batches = []; let cur = [], len = 0;
  for (const o of todo) {
    const add = o.masked.length + 1;
    if (cur.length && len + add > 2800) { batches.push(cur); cur = []; len = 0; }
    if (o.masked.length > 4500) { batches.push([o]); continue; }
    cur.push(o); len += add;
  }
  if (cur.length) batches.push(cur);
  let done = 0, failed = 0;
  async function worker() {
    while (batches.length) {
      const b = batches.shift();
      try {
        let res = null;
        if (b.length > 1) {
          const tr = await gtx(b.map(o => o.masked).join('\n'), 'ru', 'en');
          const parts = tr.split('\n');
          if (parts.length === b.length) res = parts;
        }
        if (!res) { res = []; for (const o of b) res.push(await gtx(o.masked, 'ru', 'en')); }
        for (let k = 0; k < b.length; k++) cache[b[k].masked] = res[k];
      } catch (e) { failed += b.length; for (const o of b) cache[o.masked] = null; }
      done += b.length;
      if (done % 400 < b.length) fs.writeFileSync(cacheFile, JSON.stringify(cache));
    }
  }
  await Promise.all([worker(), worker(), worker(), worker(), worker()]);
  fs.writeFileSync(cacheFile, JSON.stringify(cache));
  console.log('готово', done, 'ошибок', failed);

  // сравнение
  const STOP = new Set(('a an the is are was were be been being to of in on at for with from by and or but not no do does did have has had it its this that these those you your yours i me my we our us he him his she her they them their as if so up out about into than then there here what which who whom when where why how can could will would shall should may might must just very too also only more most some any all each other such').split(' '));
  const words = (s) => s.toLowerCase().replace(/\{\d+\}/g, ' ').replace(/<[^>]*>/g, ' ').replace(/[^a-zа-яё0-9 ]/g, ' ').split(/\s+/).filter(w => w && !STOP.has(w));
  const res = [];
  for (const it of items) {
    const bt = cache[mask(it.ru)];
    if (!bt) { res.push({ ...it, score: -1, bt }); continue; }
    const A = new Set(words(it.en)), B = new Set(words(bt));
    if (!A.size) continue;
    let inter = 0; for (const w of A) if (B.has(w)) inter++;
    const score = inter / A.size;
    const numsA = (it.en.match(/\d+(?:[.,]\d+)?/g) || []).sort().join(',');
    const numsB = (bt.match(/\d+(?:[.,]\d+)?/g) || []).sort().join(',');
    res.push({ ...it, score, numsOk: numsA === numsB, bt });
  }
  fs.writeFileSync(path.join(path.dirname(cacheFile), 'qa_result.json'), JSON.stringify(res));
  const bad = res.filter(r => r.score >= 0 && r.score < 0.55).sort((a, b) => a.score - b.score);
  console.log('подозрительных (score<0.55):', bad.length, 'из', res.length);
  for (const r of bad.slice(0, 60)) {
    console.log(`\n[${r.score.toFixed(2)}] ${r.f.replace('Mods.Redemption.', '').replace('.hjson', '')} :: ${r.key}`);
    console.log('  EN :', r.en.replace(/\s+/g, ' ').slice(0, 160));
    console.log('  RU :', r.ru.replace(/\s+/g, ' ').slice(0, 160));
    console.log('  BT :', String(r.bt).replace(/\s+/g, ' ').slice(0, 160));
  }
})();
