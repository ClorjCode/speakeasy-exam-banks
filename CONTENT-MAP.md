# SpeakEasy content map — what lives where (Mobile / Web · Free / Pro)

One page to find every bank, sample, mock and lesson. Labels:
**📱 MOBILE** = iOS app (`~/Developer/SpeakEasyReady`) · **🌐 WEB** = speakeasyexam.com (Base44 app
`6b0e958d66a152baf0666f05`) · **FREE** / **PRO** / **FREE→DISCORD** = who can open it.

Folders are **not renamed** to match these labels on purpose: the app, website and voice worker load
them by fixed CDN paths pinned to a commit SHA, so a rename would break every pinned build.
Grep for `CONTENT-MAP` in code to find each pin's tag.

---

## Speaking

| What | Surface · Tier | Where the content lives | Pinned / read by |
|---|---|---|---|
| **Free speaking sample** (2-min live taster) | 📱 MOBILE · FREE (1 per section) | No bank — **live examiner** prompt. Opener + reserved topics in `oasc-voice/speakeasy_voice.py` (`EXAMS[...]["open"]`, `taster_rule`) | Worker; app `SampleTestScreen.js` sends `taster:true`; gating `lib/freeSamples.js` |
| **Pro full speaking mock** (scripted, full length) | 📱 MOBILE · PRO | **`banks/<exam>.json`** (this repo) — one random `set` per session | Base44 `src/routes/api/mobile/livekit-token.js` → `BANKS_SHA`; worker `speakeasy_scripted_session.py` |
| **Speaking drills** (lesson drills, live) | 📱 MOBILE · per lesson tier | No bank — live examiner, `mode:"drill"` | Worker `SpeakEasyExaminer` |
| **Free speaking taster** | 🌐 WEB · FREE | No bank — live `examinerReply` taster in `src/components/speakeasy/SpeakingMock.jsx` | Base44 |
| **Pro speaking mocks** (scripted sets) | 🌐 WEB · PRO | **`web-mocks/<exam>.json`** (this repo) = source; a **bundled copy** ships in Base44 `src/lib/scenarios/more/*.json` (+ `src/lib/scenarios/ielts.js` etc.) | Base44 `src/lib/scenarios.js` (bundled, not CDN) |
| **Web examiner voice cache** (pre-rendered fixed lines) | 🌐 WEB · FREE + PRO | **`web-speaking/ielts.json`** + `audio/<sha>.mp3` + `web-voice-manifest.json` | Base44 `src/lib/server-fns.js` → `WEB_VOICE_SHA` |

### Free sample vs Pro mock — topics are separated (IELTS Part 1)
- **Free sample (📱 live taster) owns:** your work / studies, daily routine, free time.
  It is told **not** to ask about where you live or reading.
- **Pro mock (📱 `banks/ielts.json`) never uses those three.** It keeps home / hometown /
  where-you-live / reading plus ~30 other topic sets.
- ⚠️ `banks/ielts.json`'s `ielts.web.*` Part-1 prompts were **hand-edited (2026-12-10)** to remove the
  sample's topics, so they now **differ from `web-mocks/ielts.json`**. **Do not re-run
  `scripts/build-set-banks.py` for IELTS** without re-applying that pass, or the overlap comes back.

## Reading · Listening · Writing (IELTS)

| What | Surface · Tier | Where the content lives | Pinned / read by |
|---|---|---|---|
| Reading tests | 📱 + 🌐 · 1 free mini-mock, full tests PRO | **`ClorjCode/ielts-exam-banks`** → `reading/academic.json`, `reading/general.json` | `lib/exam/bankConfig.js` → `BANKS_SHA` (app **and** web each have their own copy of this file) |
| Listening tests + audio | 📱 + 🌐 · 1 free mini-mock, full tests PRO | **`ielts-exam-banks`** → `listening/tests.json`, `listening/audio/` | same `bankConfig.js` pin |
| Writing tasks | 📱 + 🌐 | Bundled in code (app `lib/lessons/ielts-writing.js`, web `src/lib/writing/`) | — |

## Reading · Listening · Writing (OET)

| What | Surface · Tier | Where the content lives | Pinned / read by |
|---|---|---|---|
| OET Reading tests (Parts A, B, C; 42 Qs) | 📱 + 🌐 · free = Part A only, full tests PRO | **`ielts-exam-banks`** → `oet/reading/tests.json` | same `bankConfig.js` → `BANKS_SHA` pin |
| OET Listening tests + audio (Parts A, B, C; 42 Qs) | 📱 + 🌐 · free = one Part A consultation, full tests PRO | **`ielts-exam-banks`** → `oet/listening/tests.json`, `oet/listening/audio/` (render: `scripts/render-oet-listening-audio.mjs`) | same pin |
| OET Writing letters (case notes, 5 professions) | 📱 + 🌐 · 1 free letter, rest PRO | Bundled, byte-identical: app `lib/writing/oetWritingTasks.js`, web `src/lib/writing/oetWritingTasks.js` | — |
| OET Writing / Reading / Listening lessons | 📱 + 🌐 | Bundled, byte-identical: `lib/lessons/oet-writing.js`, `lib/lessons/oet-reading-listening.js` (R/L lessons are tested on a part of bank test 1) | — |
| OET score | 📱 + 🌐 | `scoring.js` `oetScoreFromRaw`: raw/42 → 0–500 (30/42 ≈ 350, Grade B), grades A–E; indicative only | — |

## Reading · Listening · Writing (PTE Academic)

Built 2026-12-15. Format + scoring reference: `specs/pte-format.md` (Pearson Score Guide). Schema: `ielts-exam-banks/pte/SCHEMA.md`.

| Content | Surface · Free/Pro | Where it lives | Pin |
|---|---|---|---|
| PTE Reading tests (3 × 17 items: RWFIB, MCMA, Reorder, FIB drag, MCSA) | 📱 + 🌐 · free = one item of each type from test 1, full tests PRO | **`ielts-exam-banks`** → `pte/reading/tests.json` | `bankConfig.js` → `BANKS_SHA` (741c762+) |
| PTE Listening tests + audio (3 × 14 items: L-MCMA, L-FIB, HCS, L-MCSA, SMW, HIW, WFD) | 📱 + 🌐 · free = one of each type, full PRO | **`ielts-exam-banks`** → `pte/listening/tests.json`, `pte/audio/` (render: `scripts/render-pte-audio.mjs`; male = Charlie AU, female = British until AU voice ids given) | same pin |
| PTE Writing tasks (8 SWT, 10 Essay, 6 SST with lecture audio) | 📱 + 🌐 · 1 free SWT, rest PRO | **`ielts-exam-banks`** → `pte/writing/tasks.json` | same pin |
| PTE W/R/L lessons (12) | 📱 + 🌐 | Bundled, byte-identical: `lib/lessons/pte-skills.js` (drills = `typesFor` → items of that type from test 1) | — |
| PTE scoring | 📱 + 🌐 | R/L: byte-identical `lib/exam/pteScoring.js` (Pearson item rules; 10 + 80 × points/max ESTIMATE). Writing: web `rubrics.js` `pte-swt`/`pte-essay`/`pte-sst` + `server-fns` (Form decided by word count, not AI) | — |

## Lessons (all exams)

| What | Surface · Tier | Where |
|---|---|---|
| Lessons (teach → test → drill) | 📱 MOBILE | Bundled: `SpeakEasyReady/lib/lessons/<exam>.js` (+ `_shared.js`), registry `lib/lessons.js` |
| Lessons | 🌐 WEB | Bundled: Base44 `src/lib/lessons/`, registry `src/lib/lessons.js` |
| **Lesson access (same rule app + web)** | per section | **1st lesson FREE · 2nd FREE→DISCORD (join to unlock) · rest PRO** — `lessonAccess()`: app `lib/lessons.js`, web `src/components/speakeasy/GatedLessonList.jsx` |
| Listening-lesson mini audio | 📱 + 🌐 | `ielts-exam-banks` (voiced minis), via `bankConfig.js` pin |

## Other folders in this repo

| Folder | Used for |
|---|---|
| `audio/` + `manifest.json` | Pre-rendered audio for bank lines (`manifest` = bank lines, `web-voice-manifest.json` = web lines). The 📱 worker currently re-synthesises bank lines itself (cached per worker), so bank text edits don't need a re-render. |
| `assets/`, `brand/` | Logos/art; `brand/` is the source for Base44 `src/lib/brand.js` |
| `email/` | Nurture-email images (Mailchimp) |
| `scripts/` | `validate-banks.mjs` (run before any push), `build-voice-cache.mjs`, `build-web-voice-cache.mjs`, `build-set-banks.py` (see ⚠️ above) |

## Shipping a change

| You changed… | Then |
|---|---|
| `banks/*.json` (📱 Pro mock) | `node scripts/validate-banks.mjs` → commit + push → bump `BANKS_SHA` in Base44 `livekit-token.js` → **Publish Base44** (no app build, no worker deploy) |
| `web-mocks/*.json` (🌐 Pro mock) | copy into Base44 `src/lib/scenarios/more/` → **Publish Base44** |
| `web-speaking/` lines | `build-web-voice-cache.mjs` → push → bump `WEB_VOICE_SHA` in `server-fns.js` → **Publish Base44** |
| `ielts-exam-banks` | push → bump `BANKS_SHA` in **both** `bankConfig.js` files → Publish Base44 + app build |
| Free sample opener/topics | edit `oasc-voice/speakeasy_voice.py` → `lk agent deploy` |
