// postru.cjs — постобработка машинного перевода локализации Redemption
'use strict';

// --- подготовка исходной строки перед переводом ---
function preprocess(src) {
  let s = src;
  // одиночные кавычки-обёртки вокруг абзацев лора: 'Текст.' -> Текст.
  if (s.length > 1 && s.startsWith("'") && !/^'[a-z]/.test(s)) s = s.slice(1);
  if (s.length > 1 && s.endsWith("'")) s = s.slice(0, -1);
  // старинные стяжения, которые ломают перевод и кавычки
  s = s.replace(/'Tis\b/g, 'It is').replace(/'tis\b/g, 'it is')
       .replace(/'Twas\b/g, 'It was').replace(/'twas\b/g, 'it was');
  return s;
}

// --- теги пауз [0.1], [1], [@a] ---
const PAUSE = /\[(?:\d+(?:\.\d+)?|@[A-Za-z0-9]+)\]/g;

function fixTags(s) {
  // гугл вставляет пробел после двоеточия в теге: [i: Redemption/X] -> [i:Redemption/X], [c/FFFFA0: текст] -> [c/FFFFA0:текст]
  s = s.replace(/\[\s*(c\/[0-9a-fA-F]{6}|i(?:\/s\d+)?)\s*:\s+/g, '[$1:');
  // пробел перед тегом не нужен
  s = s.replace(/[ \t]+(\[(?:\d+(?:\.\d+)?|@[A-Za-z0-9]+)\])/g, '$1');
  // запятая сразу после тега при наличии знака до тега — лишняя
  s = s.replace(/([,.!?…])(\[(?:\d+(?:\.\d+)?|@[A-Za-z0-9]+)\])\s*,/g, '$1$2');
  // «слово ,» и «слово .»
  s = s.replace(/\s+([,.;:!?])/g, '$1');
  // двойные запятые
  s = s.replace(/,,+/g, ',');
  // пробел после знаков препинания
  s = s.replace(/([,;:])(?=[А-Яа-яЁёA-Za-z«"(])/g, '$1 ');
  // и снова убираем пробел внутри тегов, который мог вернуть предыдущий шаг
  s = s.replace(/\[\s*(c\/[0-9a-fA-F]{6}|i(?:\/s\d+)?)\s*:\s+/g, '[$1:');
  return s;
}

// --- кавычки ---
function balanceQuotes(s) {
  // « без » в пределах строки — закрываем в конце; » без « — убираем
  let open = (s.match(/«/g) || []).length, close = (s.match(/»/g) || []).length;
  while (close > open) { const i = s.lastIndexOf('»'); s = s.slice(0, i) + s.slice(i + 1); close--; }
  while (open > close) { s = s + '»'; close++; }
  // запятая/точка перед закрывающей кавычкой по-русски ставится после
  s = s.replace(/([^.!?…\s])([.!?…])»/g, '$1»$2');
  return s;
}

function cleanup(s) {
  s = s.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+$/, '');
  return s;
}

// --- заглавная буква ---
const ucfirst = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;

module.exports = { preprocess, fixTags, balanceQuotes, cleanup, ucfirst };
