# Course data sources

The course is New HSK (HSK 3.0, Giáo trình New HSK 1–4), one user-supplied JSON file per textbook in `src/data/vocabulary/` (`hsk1.json` … `hsk4b.json`), the same files as the iOS app's `App/Resources/Data`. Each keeps the lesson titles (Chinese and Vietnamese) and each word's characters, pinyin, part of speech, Vietnamese meaning and emoji. The app does not bundle the books' PDFs, texts or exercises.

The grammar of each lesson is in `src/data/grammar/`, one JSON file per textbook. The list of points and their order follow the [Tinh Tiệm Xán](https://www.tinhtiemxan.com/grammar?standard=3.0) index of the course; the explanations, examples and translations were written for this app, with AI, and have not been checked by a teacher.

## Radicals

- Character → radical and decomposition: Make Me a Hanzi `dictionary.txt` (https://github.com/skishore/makemeahanzi), derived from Unihan and CJKlib, LGPL-3.0-or-later. Converted by `scripts/build-radicals.mjs` → `src/data/radicalChars.json` (only the characters in the course vocabularies).
- Radical meanings and notes: `src/data/radicals.ts`, written for this app.
- Radical strokes drawn in colour come from Hanzi Writer's character data (`radStrokes`), loaded at runtime.

## Explore

- `src/data/explore/` comes from the iOS app through `scripts/build-explore.sh`: change the map, a place or a picture there, then run it again.
- Map (`map.json`): Natural Earth (public domain), simplified. The areas inside provinces: OCHA, "China - Subnational Administrative Boundaries" (https://data.humdata.org/dataset/cod-ab-chn), CC BY-IGO 3.0, fitted to it and simplified. The Huangpu: © OpenStreetMap contributors (https://www.openstreetmap.org/copyright), ODbL 1.0, simplified. The changes are listed in the iOS app's `LICENSES.md`.
- Places (`places.json`): written for this app, with AI, from the Wikipedia articles and pages each place lists under Sources; not checked by an expert. Food, crafts and animals stand at one illustrative spot of their area.
- Pictures (`art.json`): drawn for this app.
- `src/assets/explore-han.woff2`: LXGW WenKai GB cut down to Explore's characters, SIL OFL (`public/licenses/OFL-LXGW-WenKai-GB.txt`).
