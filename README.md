# speakeasy-exam-banks

Scripted examiner content + cached audio for SpeakEasy's **fixed-questions** mock/lesson
engine. Served to the LiveKit voice worker over jsDelivr, pinned by commit SHA (same
pattern as the other SpeakEasy content repos). Lets most mocks and lesson drills run
with **no per-session examiner-LLM and no per-session ElevenLabs** — only STT + LiveKit
+ the final scoring LLM. See `../SpeakEasyReady/specs/fixed-questions-spec.md`.

> **Where is everything?** See **[`CONTENT-MAP.md`](CONTENT-MAP.md)** — every bank, sample, mock and
> lesson labelled 📱 Mobile / 🌐 Web and Free / Pro, with the file that pins each one.

## Layout
- `banks/<exam>.json` — **📱 MOBILE · PRO full speaking mock** (scripted, LiveKit worker). Schema: `SCHEMA.md`.
- `web-mocks/<exam>.json` — **🌐 WEB · PRO speaking mocks** (source; bundled into Base44 `src/lib/scenarios/more/`).
- `web-speaking/ielts.json` — **🌐 WEB voice cache** lines (pre-rendered examiner audio, free + Pro).
- *(The 📱 free speaking sample has no bank — it's the live examiner in `oasc-voice/speakeasy_voice.py`.)*
- `audio/<sha>.mp3` — one render per unique line, keyed by content sha.
- `manifest.json` — `"<exam>/<line_id>" -> { sha, chars, voice }` (generated).
- `scripts/validate-banks.mjs` — schema check (run in CI before publishing).
- `scripts/build-voice-cache.mjs` — render audio + manifest (needs `ELEVENLABS_API_KEY`).

## Workflow
```bash
node scripts/validate-banks.mjs                 # must pass before anything ships
node scripts/build-voice-cache.mjs --dry        # preview render work (no API/credits)
VOICE_A=<id> ELEVENLABS_API_KEY=<key> node scripts/build-voice-cache.mjs   # render
git add -A && git commit -m "banks+audio" && git push     # publish; pin the SHA in the worker
```

## Consumed by
- **Worker** (`~/Developer/oasc-voice/agent.py`): in scripted mode, loads the pinned
  bank + manifest, plays `audio/<sha>.mp3` for each line, captures the candidate,
  branches Tier-B followups (rules → tiny router → default), falls back to live LLM
  only when off-script. Scoring is unchanged (LLM, the product).
- **Base44 SpeakEasy app**: the LiveKit token fn puts `{mode:"scripted", exam, bank_sha}`
  in room metadata so the worker knows which pinned bank to load.

## Tiers
- **A — fully fixed**: det, pte, toefl, celpip, us-citizenship. No followups, 100% cached.
- **B — scripted + branched**: ielts, oet. Seed prompt + pre-authored followups chosen
  by rule/router; still 100% cached audio.

Content must be representative of each exam's real task format, not verbatim secured
prompts (same rule the lessons follow).
