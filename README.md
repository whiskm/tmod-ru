# tmod-ru

Русификаторы модов Terraria (tModLoader) и инструмент для их сборки.

## Моды

- **Mod of Redemption 0.8.0.5000** — готов: `mods/Redemption/ru-RU/` (16 файлов, 12 654 строки). Подробности и честная оценка качества — в `mods/Redemption/README.md`.
- Мод 2 — ждём релиз.
- Мод 3 — ждём релиз.

## Состав

- `tools/tmod_ru.cjs` — разбор `.tmod`: список файлов и локализаций, распаковка текстов, перепаковка с заменой/добавлением файлов (Node.js, без зависимостей). Подробности в `tools/README.md`.
- `tools/hjson_ru.cjs`, `tools/postru.cjs`, `tools/translate_google.cjs`, `tools/build_ru.cjs` — конвейер перевода hjson: разбор с сохранением структуры, защита тегов Terraria, машинный черновик, постобработка, сборка.
- `mods/<Мод>/ru-RU/` — готовые переводы, `overrides.cjs` — ручные правки и глоссарий, `README.md` — заметки по моду.
- `work/` — исходники, кэш перевода, черновики (не коммитятся).
- `build/` — собранные `.tmod` (не коммитятся).

## Как собирается перевод

1. `node tools/tmod_ru.cjs list <файл.tmod>` — смотрим локализацию.
2. `node tools/tmod_ru.cjs unpack <файл.tmod> work/<мод>_src "Localization/en-US/.*\.hjson$"` — достаём тексты.
3. Переводим: кэш Google Translate с защитой разметки + постобработка + ручные правки из `overrides.cjs`.
4. `node tools/build_ru.cjs <папка en-US> mods/<Мод>/ru-RU work/mt_cache.json mods/<Мод>/overrides.cjs` — получаем файлы `ru-RU`.
5. `node tools/tmod_ru.cjs pack <оригинал.tmod> work/patch build/<Мод>.tmod` — собираем русифицированный мод: добавляются только `Localization/ru-RU/*`, остальные файлы остаются байт-в-байт.

Проверено: разбор форматов tModLoader 1.4.4 и «0.12», roundtrip без изменений даёт байт-в-байт тот же файл, SHA1 пересчитывается, Hjson-парсер принимает все собранные файлы. Запуск патченного мода в игре ещё не проверялся.
