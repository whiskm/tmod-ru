// hjson_ru.cjs — разбор hjson-локализации tModLoader (ключ: значение / ''' блоки) с сохранением структуры
'use strict';

// Возвращает список сегментов файла. Сегмент:
//  {type:'raw', line}                                   — строка без перевода
//  {type:'inline', prefix:'\tKey: ', raw:'значение', quote:bool}  — значение в той же строке
//  {type:'block', keyLine:'\tKey:', indent:'\t\t', openLine:'\t\t\'\'\'', lines:[...], closeLine:'\t\t\'\'\''}
function parseHjson(text) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const src = text.split(/\r?\n/);
  const segs = [];
  const stack = [];
  let i = 0;
  while (i < src.length) {
    const ln = src[i];
    const t = ln.trim();
    if (t === '') { segs.push({ type: 'raw', line: ln }); i++; continue; }
    if (t === '}') { stack.pop(); segs.push({ type: 'raw', line: ln }); i++; continue; }
    if (t.endsWith('{')) { stack.push(t.slice(0, -1).trim().replace(/:$/, '')); segs.push({ type: 'raw', line: ln }); i++; continue; }
    if (t.startsWith('#') || t.startsWith('//')) { segs.push({ type: 'raw', line: ln }); i++; continue; }
    const m = ln.match(/^(\s*)([^:#\s][^:]*):(?:[ \t]+(.*))?$/);
    if (!m) { segs.push({ type: 'raw', line: ln }); i++; continue; }
    const indent = m[1], key = m[2];
    const path = stack.concat([key]).join('.');
    let v = m[3] === undefined ? '' : m[3];
    // ключ без значения, значение блоком на следующих строках
    if (v === '') {
      let j = i + 1;
      while (j < src.length && src[j].trim() === '') j++;
      if (j < src.length && src[j].trim() === "'''") {
        const openLine = src[j];
        const lines = [];
        let k = j + 1;
        while (k < src.length && src[k].trim() !== "'''") { lines.push(src[k]); k++; }
        // отступ тела — общий префикс пробелов/табов у непустых строк
        let bodyIndent = null;
        for (const l of lines) {
          if (l.trim() === '') continue;
          const w = l.match(/^\s*/)[0];
          if (bodyIndent === null) bodyIndent = w;
          else { let n = 0; while (n < bodyIndent.length && n < w.length && bodyIndent[n] === w[n]) n++; bodyIndent = bodyIndent.slice(0, n); }
        }
        if (bodyIndent === null) bodyIndent = indent + '\t';
        const bodies = lines.map(l => l.startsWith(bodyIndent) ? l.slice(bodyIndent.length) : l.trim() === '' ? '' : l);
        const closeLine = src[k] || (indent + "'''");
        // пустые строки между key и ''' не бывает; если были — сохраним как raw
        segs.push({ type: 'block', path, keyLine: indent + key + ':', indent, bodyIndent, openLine, lines: bodies, closeLine });
        i = k + 1;
        continue;
      }
      segs.push({ type: 'raw', line: ln }); i++; continue;
    }
    // значение в той же строке
    let quote = false, inner = v, tail = '';
    if (v.startsWith("'''")) {
      // inline-блок '''текст''' (возможно в кавычках внутри)
      const last = v.lastIndexOf("'''");
      inner = v.slice(3, last); tail = v.slice(last + 3);
      segs.push({ type: 'inline', path, prefix: indent + key + ': ', raw: inner, quote: false, tail, triple: true });
      i++; continue;
    }
    if (v.startsWith('"') && v.endsWith('"') && v.length >= 2) { quote = true; inner = v.slice(1, -1); }
    segs.push({ type: 'inline', path, prefix: indent + key + ': ', raw: inner, quote, tail: '' });
    i++;
  }
  return { eol, segs };
}

// Собирает файл обратно; tr(rawText, seg) -> переведённый текст
function emitHjson(parsed, tr) {
  const out = [];
  for (const s of parsed.segs) {
    if (s.type === 'raw') out.push(s.line);
    else if (s.type === 'inline') {
      let v = tr ? tr(s.raw, s) : s.raw;
      if (s.triple) out.push(s.prefix + "'''" + v + "'''" + (s.tail || ''));
      else if (s.quote) out.push(s.prefix + '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"');
      else out.push(s.prefix + v);
    } else {
      const ls = s.lines.map(l => tr ? tr(l, s) : l);
      out.push(s.keyLine, s.openLine);
      for (const l of ls) out.push(l === '' ? '' : s.bodyIndent + l);
      out.push(s.closeLine);
    }
  }
  return out.join(parsed.eol);
}

// Все тексты для перевода (без пустых и без чисто служебных)
function textsOf(parsed) {
  const res = [];
  for (const s of parsed.segs) {
    if (s.type === 'inline') { if (s.raw.trim() !== '') res.push(s.raw); }
    else if (s.type === 'block') { for (const l of s.lines) if (l.trim() !== '') res.push(l); }
  }
  return res;
}

module.exports = { parseHjson, emitHjson, textsOf };
