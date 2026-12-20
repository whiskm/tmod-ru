
// tmod_ru.cjs — разбор, распаковка локализации и перепаковка .tmod (tModLoader 1.4.4+ / формат «0.12»)
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');

function read7(b, p) { let r = 0, s = 0; while (true) { const x = b[p++]; r |= (x & 0x7f) << s; if (!(x & 0x80)) break; s += 7; } return [r, p]; }
function write7(n) { const a = []; while (n >= 0x80) { a.push((n & 0x7f) | 0x80); n >>>= 7; } a.push(n); return Buffer.from(a); }
function wstr(s) { const b = Buffer.from(s, 'utf8'); return Buffer.concat([write7(b.length), b]); }

function parse(file) {
  const b = fs.readFileSync(file);
  if (b.slice(0, 4).toString('latin1') !== 'TMOD') throw new Error('не TMOD: ' + file);
  let p = 4, n;
  [n, p] = read7(b, p); const loaderVer = b.slice(p, p + n).toString('utf8'); p += n;
  const hash = b.slice(p, p + 20); p += 20;
  const sig = b.slice(p, p + 256); p += 256;
  const dataLen = b.readInt32LE(p); p += 4;
  if (p + dataLen !== b.length) throw new Error('длина данных не сходится: ' + (p + dataLen) + ' vs ' + b.length);
  const dataStart = p;
  [n, p] = read7(b, p); const name = b.slice(p, p + n).toString('utf8'); p += n;
  [n, p] = read7(b, p); const version = b.slice(p, p + n).toString('utf8'); p += n;
  const count = b.readInt32LE(p); p += 4;
  const entries = [];
  for (let i = 0; i < count; i++) {
    [n, p] = read7(b, p); const en = b.slice(p, p + n).toString('utf8'); p += n;
    const length = b.readInt32LE(p); p += 4;
    const compressedLength = b.readInt32LE(p); p += 4;
    entries.push({ name: en, length, compressedLength, offset: 0 });
  }
  let off = p;
  for (const e of entries) { e.offset = off; off += e.compressedLength; }
  if (off !== b.length) throw new Error('таблица файлов не сходится с концом файла');
  return { file, buf: b, loaderVer, hash, sig, dataLen, dataStart, name, version, entries };
}

function entryData(m, e) {
  const raw = m.buf.slice(e.offset, e.offset + e.compressedLength);
  if (e.length === e.compressedLength) return raw;
  return zlib.inflateRawSync(raw);
}

// Полная перепаковка: заменяет файлы из replaceDir (по путям внутри мода), остальные копирует как есть.
function pack(origFile, replaceDir, outFile) {
  const m = parse(origFile);
  m.entries.forEach((e, i) => {
    e.idx = i;
    const fp = replaceDir ? path.join(replaceDir, ...e.name.split('/')) : null;
    if (fp && fs.existsSync(fp) && fs.statSync(fp).isFile()) {
      const data = fs.readFileSync(fp);
      let stored = data;
      if (data.length > 1024) {
        const z = zlib.deflateRawSync(data, { level: 9 });
        if (z.length < data.length * 0.9) stored = z;
      }
      e.newLength = data.length; e.newRaw = stored; e.changed = true;
    } else {
      e.newLength = e.length; e.newRaw = m.buf.slice(e.offset, e.offset + e.compressedLength); e.changed = false;
    }
  });
  // новые файлы из replaceDir, которых не было в оригинале (например Localization/ru-RU/*.hjson)
  if (replaceDir) {
    const known = new Set(m.entries.map(e => e.name.toLowerCase()));
    const walk = (dir, rel) => {
      for (const f of fs.readdirSync(dir)) {
        const fp = path.join(dir, f), r = rel ? rel + '/' + f : f;
        if (fs.statSync(fp).isDirectory()) walk(fp, r);
        else if (!known.has(r.toLowerCase())) {
          const data = fs.readFileSync(fp);
          let stored = data;
          if (data.length > 1024) { const z = zlib.deflateRawSync(data, { level: 9 }); if (z.length < data.length * 0.9) stored = z; }
          m.entries.push({ name: r, newLength: data.length, newRaw: stored, changed: true, added: true });
          known.add(r.toLowerCase());
        }
      }
    };
    walk(replaceDir, '');
  }
  const parts = [];
  parts.push(Buffer.from('TMOD', 'latin1'), wstr(m.loaderVer));
  parts.push(Buffer.alloc(20), m.sig, Buffer.alloc(4));
  const dataStart = parts.reduce((s, x) => s + x.length, 0);
  parts.push(wstr(m.name), wstr(m.version));
  const cnt = Buffer.alloc(4); cnt.writeInt32LE(m.entries.length); parts.push(cnt);
  for (const e of m.entries) { parts.push(wstr(e.name)); const t = Buffer.alloc(8); t.writeInt32LE(e.newLength, 0); t.writeInt32LE(e.newRaw.length, 4); parts.push(t); }
  for (const e of m.entries) parts.push(e.newRaw);
  const out = Buffer.concat(parts);
  const hash = crypto.createHash('sha1').update(out.slice(dataStart)).digest();
  hash.copy(out, out.indexOf(Buffer.from(m.loaderVer)) + m.loaderVer.length); // сразу после строки версии tModLoader
  out.writeInt32LE(out.length - dataStart, out.indexOf(m.loaderVer) + m.loaderVer.length + 20 + 256);
  fs.writeFileSync(outFile, out);
  return { outFile, size: out.length, changed: m.entries.filter(e => e.changed).map(e => e.name) };
}

// самопроверка: все файлы читаются, хеш совпадает
function verify(file) {
  const m = parse(file);
  const h = crypto.createHash('sha1').update(m.buf.slice(m.dataStart)).digest();
  const hashOk = Buffer.compare(h, m.hash) === 0;
  let bad = 0;
  for (const e of m.entries) { try { const d = entryData(m, e); if (d.length !== e.length) bad++; } catch { bad++; } }
  return { name: m.name, version: m.version, loaderVer: m.loaderVer, files: m.entries.length, hashOk, bad };
}

module.exports = { parse, entryData, pack, verify, read7, write7, wstr };

if (require.main === module) {
  const [cmd, a, b, c] = process.argv.slice(2);
  if (cmd === 'list') {
    const m = parse(a); console.log(m.name, m.version, '[' + m.loaderVer + ']', m.entries.length, 'файлов');
    console.log('хeш ок:', verify(a).hashOk);
    for (const e of m.entries) if (/^Localization\//i.test(e.name)) {
      const text = /\.hjson$/i.test(e.name) ? entryData(m, e).toString('utf8') : '';
      const keys = (text.match(/^\s*[\w.\-]+:\s*/gm) || []).length;
      console.log(' ', e.name, e.length + ' байт', keys + ' строк-ключей');
    }
  } else if (cmd === 'unpack') {
    const m = parse(a); fs.mkdirSync(b, { recursive: true });
    let k = 0;
    for (const e of m.entries) if (!c || new RegExp(c, 'i').test(e.name)) {
      if (/\.(dll|pdb|png|exe|ogg|mp3|wav|xnb|rawimg|mp4)$/i.test(e.name)) continue;
      const fp = path.join(b, ...e.name.split('/')); fs.mkdirSync(path.dirname(fp), { recursive: true });
      fs.writeFileSync(fp, entryData(m, e)); k++;
    }
    console.log('распаковано файлов:', k, '->', b);
  } else if (cmd === 'pack') {
    console.log(pack(a, b, c));
  } else console.log('команды: list <tmod> | unpack <tmod> <папка> [regex] | pack <tmod> <папка с файлами> <новый tmod>');
}
