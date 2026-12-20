// show.cjs — печать пар EN -> RU для файла (или его части)
// node show.cjs <en-file> <ru-file> [keySubstring] [max]
'use strict';
const fs = require('fs');
const h = require('./hjson_ru.cjs');
const [enF, ruF, sub, max] = process.argv.slice(2);
const pa = h.parseHjson(fs.readFileSync(enF, 'utf8')), pb = h.parseHjson(fs.readFileSync(ruF, 'utf8'));
let n = 0;
for (let i = 0; i < pa.segs.length; i++) {
  const x = pa.segs[i], y = pb.segs[i];
  if (sub && !(x.path || '').includes(sub)) continue;
  if (x.type === 'inline') {
    console.log(`[${x.path}]\n  EN: ${x.raw.replace(/\r?\n/g, ' ⏎ ')}\n  RU: ${y.raw.replace(/\r?\n/g, ' ⏎ ')}`);
    if (max && ++n >= +max) break;
  } else if (x.type === 'block') {
    const e = x.lines.map(l => l.trim()).filter(Boolean), r = y.lines.map(l => l.trim());
    console.log(`[${x.path}] (блок, строк ${e.length}/${r.length})`);
    console.log('  EN: ' + e.join(' | ').slice(0, 700));
    console.log('  RU: ' + r.join(' | ').slice(0, 700));
    if (max && ++n >= +max) break;
  }
}
