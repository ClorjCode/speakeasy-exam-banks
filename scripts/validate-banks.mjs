// Validate every banks/*.json against SCHEMA.md. Run: node scripts/validate-banks.mjs
// Exits non-zero on any error (use in CI before publishing a new SHA).
import { readFileSync, readdirSync, existsSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join, basename } from "path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BANKS = join(ROOT, "banks");
const ASSETS = join(ROOT, "assets");

const VALID_INTENTS = new Set([
  "said_yes", "said_no", "too_short", "mentioned_work", "mentioned_study",
  "mentioned_family", "asked_question", "default",
]);

let errors = 0, warnings = 0;
const err = (f, m) => { console.error(`  ✗ [${f}] ${m}`); errors++; };
const warn = (f, m) => { console.warn(`  ! [${f}] ${m}`); warnings++; };

const files = readdirSync(BANKS).filter((f) => f.endsWith(".json"));
if (!files.length) { console.error("No banks found."); process.exit(1); }

for (const file of files) {
  const f = basename(file, ".json");
  let bank;
  try { bank = JSON.parse(readFileSync(join(BANKS, file), "utf8")); }
  catch (e) { err(f, "invalid JSON: " + e.message); continue; }

  if (bank.exam !== f) err(f, `exam "${bank.exam}" !== filename "${f}"`);
  if (!bank.voice || typeof bank.voice !== "string") err(f, "missing voice");
  if (!["A", "B"].includes(bank.tier)) err(f, `tier must be "A" or "B" (got ${bank.tier})`);
  const lines = bank.lines || {};
  if (!Object.keys(lines).length) err(f, "no lines");

  // Structural ids (part/prompt/followup) share one namespace; line keys are a
  // separate namespace (a prompt may share its id with the line it speaks).
  const ids = new Set();
  const uid = (id, what) => { if (ids.has(id)) err(f, `duplicate id "${id}" (${what})`); ids.add(id); };
  const hasLine = (id, where) => { if (!lines[id]) err(f, `${where} references missing line "${id}"`); };

  for (const part of bank.parts || []) {
    uid(part.id, "part");
    if (part.intro_line) hasLine(part.intro_line, `part ${part.id}.intro_line`);
    if (!Array.isArray(part.prompts) || !part.prompts.length) err(f, `part ${part.id} has no prompts`);
    for (const p of part.prompts || []) {
      uid(p.id, "prompt");
      hasLine(p.say_line, `prompt ${p.id}.say_line`);
      const c = p.capture || {};
      if (!(c.max_seconds >= 1 && c.max_seconds <= 180)) err(f, `prompt ${p.id} capture.max_seconds out of range (1–180)`);
      if (typeof c.end_on_silence_ms !== "number") err(f, `prompt ${p.id} missing capture.end_on_silence_ms`);
      if (p.stimulus?.ref && p.stimulus.type !== "text" && existsSync(ASSETS) && !existsSync(join(ASSETS, p.stimulus.ref)))
        warn(f, `prompt ${p.id} stimulus asset missing: assets/${p.stimulus.ref}`);
      const fu = p.followups || [];
      if (bank.tier === "A" && fu.length) err(f, `Tier A prompt ${p.id} must have empty followups`);
      if (bank.tier === "B" && fu.length && !fu.some((x) => x.when?.intent === "default"))
        err(f, `Tier B prompt ${p.id} has followups but no "default" branch`);
      for (const x of fu) {
        uid(x.id, "followup");
        hasLine(x.say_line, `followup ${x.id}.say_line`);
        if (x.when?.intent && !VALID_INTENTS.has(x.when.intent)) err(f, `followup ${x.id} unknown intent "${x.when.intent}"`);
      }
    }
  }
  const t = bank.transitions || {};
  (t.next_lines || []).forEach((id) => hasLine(id, "transitions.next_lines"));
  if (t.wrapup_line) hasLine(t.wrapup_line, "transitions.wrapup_line");
  else err(f, "missing transitions.wrapup_line");

  const nLines = Object.keys(lines).length;
  const nPrompts = (bank.parts || []).reduce((n, p) => n + (p.prompts?.length || 0), 0);
  if (!errors) console.log(`  ✓ ${f}: tier ${bank.tier}, ${nLines} lines, ${nPrompts} prompts`);
}

console.log(`\n${files.length} bank(s): ${errors} error(s), ${warnings} warning(s)`);
process.exit(errors ? 1 : 0);
