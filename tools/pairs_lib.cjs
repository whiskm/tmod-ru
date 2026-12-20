// pairs_lib.cjs — загрузка пар EN->RU из исходников и сборки
'use strict';
const fs = require('fs'), path = require('path');
const h = require('./hjson_ru.cjs');
function loadPairs(enDir, ruDir) {
  const pairs = [];
  for (const f of fs.readdirSync(enDir).filter(x => x.endsWith('.hjson'))) {
    const pa = h.parseHjson(fs.readFileSync(path.join(enDir, f), 'utf8'));
    const pb = h.parseHjson(fs.readFileSync(path.join(ruDir, f), 'utf8'));
    const file = f.replace('Mods.Redemption.', '').replace('.hjson', '');
    for (let i = 0; i < pa.segs.length; i++) {
      const x = pa.segs[i], y = pb.segs[i];
      if (x.type === 'inline') pairs.push({ file, key: x.path, en: x.raw, ru: y.raw });
      else if (x.type === 'block') x.lines.forEach((l, k) => pairs.push({ file, key: x.path + '#' + k, en: l, ru: y.lines[k] || '' }));
    }
  }
  return pairs;
}
module.exports = { loadPairs };
