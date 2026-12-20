// translate_google.cjs — массовый перевод строк через публичный endpoint Google Translate с защитой тегов Terraria
'use strict';
const fs = require('fs');

// ---- защита разметки ----
// Внутри строк могут быть теги Terraria: [c/hex:текст], [i:...], [i/s6:...], [g:...], паузы [0.1], [@a], [1],
// ссылки на ключи {$Mods...} и плейсхолдеры {0}.
// Цветовой тег [c/hex:...] раскрываем (текст внутри переводим), остальное прячем в <n>.
function mask(text) {
  const tokens = [];
  const put = (s) => { tokens.push(s); return '<' + (tokens.length - 1) + '>'; };
  let out = '';
  let i = 0;
  const n = text.length;
  function parseSegment(stopAtBracket) {
    let res = '';
    while (i < n) {
      const ch = text[i];
      if (ch === '[') {
        // найти парную закрывающую скобку с учётом вложенности
        let depth = 0, j = i;
        for (; j < n; j++) {
          if (text[j] === '[') depth++;
          else if (text[j] === ']') { depth--; if (depth === 0) break; }
        }
        if (j >= n) { res += ch; i++; continue; } // нет пары — обычный символ
        const inner = text.slice(i + 1, j);
        const cm = inner.match(/^c\/([0-9a-fA-F]{6}):/);
        if (cm) {
          // [c/hex:текст] -> <n>переведённый текст<n2>
          const open = put('[c/' + cm[1] + ':');
          i += 1 + cm[0].length;
          const content = parseSegment(true);
          // сейчас text[i] === ']'
          i++;
          res += open + content + put(']');
        } else if (!/^(c\/|i[:/]|g:|a:|p\/|s[:/]|n\d|d:|f:|\d|@|[A-Za-z0-9_]+\/)/.test(inner) && /[A-Za-z]{2,}/.test(inner) && inner !== 'Shift') {
          // обычный текст в скобках: [Hold Shift to Read] — переводим содержимое, скобки оставляем
          const open = put('[');
          i++;
          const content = parseSegment(true);
          i++;
          res += open + content + put(']');
        } else {
          res += put(text.slice(i, j + 1));
          i = j + 1;
        }
        continue;
      }
      if (ch === '{') {
        const m = text.slice(i).match(/^\{\$[^}]*\}|^\{[^{}]*\}/);
        if (m) { res += put(m[0]); i += m[0].length; continue; }
      }
      if (stopAtBracket && ch === ']') return res;
      res += ch; i++;
    }
    return res;
  }
  out = parseSegment(false);
  return { masked: out, tokens };
}

function unmask(text, tokens) {
  let ok = true;
  const out = text.replace(/<\s*(\d+)\s*>/g, (m, d) => {
    const idx = Number(d);
    if (idx < 0 || idx >= tokens.length) { ok = false; return m; }
    return tokens[idx];
  });
  // все ли токены на месте
  for (let k = 0; k < tokens.length; k++) if (!out.includes(tokens[k])) ok = false;
  return { text: out, ok };
}

// ---- запрос к Google ----
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function gtx(q, tries = 4) {
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ru&dt=t&q=' + encodeURIComponent(q);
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

const translatable = (s) => {
  const t = s.trim();
  if (!t) return false;
  if (/^\{\$[^}]*\}$/.test(t)) return false;            // чистая ссылка на ключ
  if (/^[\d\s\.,%+\-\(\):;\/]+$/.test(t)) return false; // только цифры/символы
  if (/^<[^>]*>$/.test(t) && !/[A-Za-zА-Яа-я]/.test(t.replace(/<[^>]*>/g, ''))) return false;
  return /[A-Za-z]{2,}/.test(t.replace(/<[^>]*>/g, ''));
};

// Перевод массива уникальных строк. units: [{id, text}] -> Map id -> translation
async function translateUnits(units, cacheFile, concurrency = 5) {
  const cache = cacheFile && fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : {};
  const todo = units.filter(u => !(u.text in cache));
  console.error('всего', units.length, 'в кэше', units.length - todo.length, 'перевести', todo.length);

  // собираем пачки
  const packed = [];
  for (const u of todo) {
    const { masked, tokens } = mask(u.text);
    const lead = u.text.match(/^\s*/)[0], trail = u.text.match(/\s*$/)[0];
    packed.push({ u, masked, tokens, lead, trail, core: masked });
  }
  const batches = [];
  let cur = [], len = 0;
  for (const p of packed) {
    const add = p.masked.length + 1;
    if (cur.length && len + add > 2800) { batches.push(cur); cur = []; len = 0; }
    if (p.masked.length > 4500) { batches.push([p]); continue; }
    cur.push(p); len += add;
  }
  if (cur.length) batches.push(cur);

  let done = 0, failed = 0;
  async function worker() {
    while (batches.length) {
      const batch = batches.shift();
      try {
        let results = null;
        if (batch.length > 1) {
          const joined = batch.map(p => p.masked).join('\n');
          const tr = await gtx(joined);
          const parts = tr.split('\n');
          if (parts.length === batch.length) results = parts;
        }
        if (!results) {
          results = [];
          for (const p of batch) results.push(batch.length === 1 ? await gtx(p.masked) : await gtx(p.masked));
        }
        for (let k = 0; k < batch.length; k++) {
          const p = batch[k], tr = results[k];
          const un = unmask(tr, p.tokens);
          if (!un.ok) { failed++; cache[p.u.text] = unmassSafe(p); continue; }
          cache[p.u.text] = p.lead + un.text.trim() + p.trail;
        }
      } catch (e) {
        failed += batch.length;
        for (const p of batch) cache[p.u.text] = p.u.text; // заглушка, поправим отдельным прогоном
      }
      done += batch.length;
      if (cacheFile && done % 200 < batch.length) fs.writeFileSync(cacheFile, JSON.stringify(cache));
    }
  }
  function unmassSafe(p) { return p.u.text; }
  await Promise.all(Array.from({ length: concurrency }, worker));
  if (cacheFile) fs.writeFileSync(cacheFile, JSON.stringify(cache));
  console.error('готово, ошибок', failed);
  return cache;
}

module.exports = { mask, unmask, gtx, translatable, translateUnits };
