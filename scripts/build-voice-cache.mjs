// Render every line in every bank to audio/<sha>.mp3 via ElevenLabs flash v2.5, once.
// Idempotent: a line whose sha already has an mp3 is skipped. Writes manifest.json.
//
//   ELEVENLABS_API_KEY=... node scripts/build-voice-cache.mjs            # render missing
//   ELEVENLABS_API_KEY=... node scripts/build-voice-cache.mjs --dry      # list work, no API
//   node scripts/build-voice-cache.mjs --manifest                        # rebuild manifest only
//
// Voice ids: a bank's `voice` is an env KEY (e.g. VOICE_A). Set that env var to the
// ElevenLabs voice id (keeps voice ids out of the repo). Falls back to ELEVENLABS_VOICE_A.
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { createHash } from "crypto";
import { fileURLToPath } from "url";
import { dirname, join, basename } from "path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BANKS = join(ROOT, "banks");
const AUDIO = join(ROOT, "audio");
const MODEL = "eleven_flash_v2_5";
const DRY = process.argv.includes("--dry");
const MANIFEST_ONLY = process.argv.includes("--manifest");
const KEY = process.env.ELEVENLABS_API_KEY;

if (!existsSync(AUDIO)) mkdirSync(AUDIO, { recursive: true });

const resolveVoice = (voiceKey) =>
  process.env[voiceKey] || process.env["ELEVENLABS_" + voiceKey] || process.env.ELEVENLABS_VOICE_A || null;

const shaFor = (exam, voiceId, text) =>
  createHash("sha256").update(`${exam}|${voiceId}|${MODEL}|${text}`).digest("hex").slice(0, 32);

async function renderOne(voiceId, text, outPath) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: MODEL, voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 200)}`);
  writeFileSync(outPath, Buffer.from(await res.arrayBuffer()));
}

const files = readdirSync(BANKS).filter((f) => f.endsWith(".json"));
const manifest = {};
let rendered = 0, skipped = 0, todo = 0, missingVoice = [];

for (const file of files) {
  const bank = JSON.parse(readFileSync(join(BANKS, file), "utf8"));
  const exam = basename(file, ".json");
  let voiceId = resolveVoice(bank.voice);
  if (!voiceId) {
    missingVoice.push(`${exam} (${bank.voice})`);
    if (!(DRY || MANIFEST_ONLY)) continue;   // preview still works; sha uses the key name as a stand-in
    voiceId = bank.voice;
  }

  for (const [lineId, text] of Object.entries(bank.lines || {})) {
    const sha = shaFor(exam, voiceId, text);
    manifest[`${exam}/${lineId}`] = { sha, chars: text.length, voice: bank.voice };
    const out = join(AUDIO, sha + ".mp3");
    if (existsSync(out)) { skipped++; continue; }
    todo++;
    if (DRY || MANIFEST_ONLY) continue;
    if (!KEY) { console.error("ELEVENLABS_API_KEY not set — cannot render. Use --dry to preview."); process.exit(1); }
    try { await renderOne(voiceId, text, out); rendered++; process.stdout.write("."); }
    catch (e) { console.error(`\n  ✗ ${exam}/${lineId}: ${e.message}`); process.exit(1); }
  }
}

if (missingVoice.length && !(DRY || MANIFEST_ONLY)) {
  console.error(`\nMissing voice env for: ${missingVoice.join(", ")}. Set e.g. VOICE_A=<elevenlabs_voice_id>.`);
  process.exit(1);
} else if (missingVoice.length) {
  console.warn(`\n(note) voice env not set for: ${missingVoice.join(", ")} — preview used the key name as a stand-in.`);
}

writeFileSync(join(ROOT, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
const totalChars = Object.values(manifest).reduce((n, m) => n + m.chars, 0);
console.log(`\nmanifest.json: ${Object.keys(manifest).length} lines, ${totalChars} chars total.`);
if (DRY) console.log(`DRY: would render ${todo}, ${skipped} already cached.`);
else if (MANIFEST_ONLY) console.log(`manifest rebuilt; ${todo} line(s) have no audio yet.`);
else console.log(`rendered ${rendered}, skipped ${skipped} (already cached).`);
