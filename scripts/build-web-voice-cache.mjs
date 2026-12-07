// Render the FIXED examiner lines of the web turn-based speaking mocks to
// audio/<sha>.mp3 via ElevenLabs, once — so the SpeakEasy web app can play a
// cached clip instead of paying ElevenLabs on every mock. Scripted exams only
// (fixed question set); roleplay exams (OET, US-citizenship) are dynamic.
//
// Source: web-speaking/<exam>.json = { model, voices:[voiceId,...], lines:[text,...] }.
// Each line is rendered once PER voice (so every accent option is covered;
// voices that map to the same id dedupe on the content sha).
//
//   ELEVENLABS_API_KEY=... node scripts/build-web-voice-cache.mjs          # render missing
//   ELEVENLABS_API_KEY=... node scripts/build-web-voice-cache.mjs --dry    # list work, no API
//   node scripts/build-web-voice-cache.mjs --manifest                      # (re)write manifest only, no API
//
// Writes web-voice-manifest.json: { "<voiceId>": { "<line text>": "<sha>" } }.
// The app ships a copy of this manifest and, on a hit, serves
//   https://cdn.jsdelivr.net/gh/ClorjCode/speakeasy-exam-banks@<sha>/audio/<sha>.mp3
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { createHash } from "crypto";
import { fileURLToPath } from "url";
import { dirname, join, basename } from "path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "web-speaking");
const AUDIO = join(ROOT, "audio");
const DRY = process.argv.includes("--dry");
const MANIFEST_ONLY = process.argv.includes("--manifest");
const KEY = process.env.ELEVENLABS_API_KEY;

if (!existsSync(AUDIO)) mkdirSync(AUDIO, { recursive: true });

// Must match the app's lookup: sha over voiceId + model + the exact spoken text.
const shaFor = (voiceId, model, text) =>
  createHash("sha256").update(`${voiceId}|${model}|${text}`).digest("hex").slice(0, 32);

async function renderOne(voiceId, model, text, outPath) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: model, voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 512) throw new Error(`suspiciously small audio (${buf.length} bytes)`);
  writeFileSync(outPath, buf);
}

const files = existsSync(SRC) ? readdirSync(SRC).filter((f) => f.endsWith(".json")) : [];
const manifest = {};
let rendered = 0, skipped = 0, todo = 0;

for (const file of files) {
  const bank = JSON.parse(readFileSync(join(SRC, file), "utf8"));
  const exam = basename(file, ".json");
  const model = bank.model || "eleven_flash_v2_5";
  const voices = bank.voices || [];
  const lines = bank.lines || [];
  for (const voiceId of voices) {
    manifest[voiceId] = manifest[voiceId] || {};
    for (const text of lines) {
      const t = String(text || "").trim();
      if (!t) continue;
      const sha = shaFor(voiceId, model, t);
      manifest[voiceId][t] = sha;
      const out = join(AUDIO, sha + ".mp3");
      if (existsSync(out)) { skipped++; continue; }
      todo++;
      if (DRY || MANIFEST_ONLY) continue;
      if (!KEY) { console.error("ELEVENLABS_API_KEY not set — cannot render. Use --dry to preview or --manifest to write the manifest only."); process.exit(1); }
      try { await renderOne(voiceId, model, t, out); rendered++; process.stdout.write("."); }
      catch (e) { console.error(`\n  ✗ ${exam} [${voiceId}]: ${e.message}`); process.exit(1); }
    }
  }
}

writeFileSync(join(ROOT, "web-voice-manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
const pairs = Object.values(manifest).reduce((n, m) => n + Object.keys(m).length, 0);
console.log(`\nweb-voice-manifest.json: ${Object.keys(manifest).length} voice(s), ${pairs} (voice,line) pairs.`);
if (DRY) console.log(`DRY: would render ${todo}, ${skipped} already cached.`);
else if (MANIFEST_ONLY) console.log(`manifest rewritten; ${todo} clip(s) not yet rendered.`);
else console.log(`rendered ${rendered}, skipped ${skipped} (already cached).`);
