# SpeakEasy exam-bank schema

One JSON file per exam under `banks/<exam>.json`. A bank is the examiner's whole
scripted side of a session: everything it might say, and the order/branches it says
them in. The candidate's side is captured live (Deepgram) and scored by the LLM —
nothing about scoring lives here.

```jsonc
{
  "exam": "det",                 // vertical slug (matches lib/verticals)
  "tier": "A",                   // "A" = fully fixed; "B" = scripted + branched followups
  "voice": "VOICE_A",            // ElevenLabs voice env key for this examiner (resolved by worker)
  "title": "Duolingo English Test — Speaking",

  // EVERY line the examiner can speak, keyed by id. These are the ONLY strings the
  // audio-cache renders. Reference them by id elsewhere; never put spoken text
  // anywhere but here (so one render covers everything and edits invalidate cleanly).
  "lines": {
    "det.intro": "Welcome. This is your Duolingo English Test speaking practice. …",
    "det.di.001": "Describe the image on your screen in as much detail as you can. You have 90 seconds.",
    "sys.next": "Thank you. Let's move on.",
    "sys.wrapup": "That's the end of this practice. Generating your feedback now."
  },

  "parts": [
    {
      "id": "describe_image",
      "name": "Describe the Image",
      "intro_line": "det.di.intro",          // optional; a line id
      "prompts": [
        {
          "id": "det.di.001",
          "say_line": "det.di.001",           // examiner audio (id in `lines`)
          "stimulus": { "type": "image", "ref": "di/boardroom.png", "shown": true },
          "capture": { "max_seconds": 90, "end_on_silence_ms": 3000, "min_seconds": 8 },
          "followups": []                      // Tier A: always empty
        }
      ]
    }
  ],

  // Tier B only — a prompt's `followups` branch on the candidate's answer:
  // "when.intent" is matched by the worker's rule layer first, tiny router second,
  // and a "default" branch guarantees there is always something to say.
  //   followups: [
  //     { "id":"ielts.p1.home.fu1", "say_line":"ielts.p1.home.fu1",
  //       "when": { "intent": "said_yes", "keywords": ["love","enjoy"] } },
  //     { "id":"ielts.p1.home.fuD", "say_line":"ielts.p1.home.fuD", "when": { "intent":"default" } }
  //   ]

  "transitions": {
    "next_lines": ["sys.next", "sys.next2"],   // worker picks one at random (less robotic)
    "wrapup_line": "sys.wrapup"
  }
}
```

## Rules the validator enforces
- Every `*_line` / `say_line` / `intro_line` references a key that exists in `lines`.
- Every id (parts, prompts, followups, line keys) is unique within the bank.
- Tier A prompts have `followups: []`. Tier B prompts with any followups MUST include
  one with `when.intent: "default"`.
- Every prompt has a `capture` with `max_seconds` (1–120) and `end_on_silence_ms`.
- `voice` is a non-empty string; `exam` matches the filename.
- `stimulus.ref` (if present) names a file under `assets/` (image/audio shown or played
  to the candidate); the validator warns if it's missing once assets exist.

## Intents the rule layer understands (Tier B `when.intent`)
`said_yes`, `said_no`, `too_short`, `mentioned_work`, `mentioned_study`,
`mentioned_family`, `asked_question`, `default`. Add new ones in the worker's intent
map (and document here) rather than inventing per-bank.

## Audio cache
`scripts/build-voice-cache.mjs` renders every `lines` entry to `audio/<sha>.mp3`
where `sha = sha256(exam + "|" + voice + "|" + model + "|" + text)`, and writes
`manifest.json` mapping `"<exam>/<line_id>" -> { sha, chars, voice }`. The worker
loads the bank (id→text) + manifest (id→sha) and plays `audio/<sha>.mp3`. Editing a
line changes its text → changes its sha → re-renders only that line.
