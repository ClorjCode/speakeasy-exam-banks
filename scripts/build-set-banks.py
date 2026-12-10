"""Merge the website's complete mock sets (web-mocks + original site sets) into the
app's voice banks as `set`-tagged prompts. The worker plays ONE random set per
session. Existing bank prompts become a "<exam>-classic" set (TOEFL's legacy,
pre-2026 tasks are left untagged so they are never played). Timings are the
official prep/answer windows (same as the website's src/lib/taskTiming.js).

usage: python3 scripts/build-set-banks.py <websets.json>

!! WARNING (2026-12-10): banks/ielts.json's Part-1 prompts were hand-edited so the
!! 📱 PRO mock never reuses the 📱 FREE sample's reserved topics (work/study, daily
!! routine, free time). Re-running this for IELTS re-imports the web wording and
!! brings that overlap back. See CONTENT-MAP.md before running it for ielts.
"""
import json, re, sys

WEB = json.load(open(sys.argv[1]))
# exam -> list of (label, part_id, part_name, prep_s, answer_s, silence_ms, min_s, intro text for new parts)
SPEC = {
  "pte": [
    ("Read aloud", "read_aloud", "Read Aloud", 35, 40, 3000, 8, None),
    ("Repeat sentence", "repeat_sentence", "Repeat Sentence", 0, 15, 2500, 2, None),
    ("Describe image", "describe_image", "Describe Image", 25, 40, 3500, 8, None),
    ("Re-tell lecture", "retell_lecture", "Re-tell Lecture", 10, 40, 3500, 8, None),
    ("Answer short question", "answer_short_question", "Answer Short Question", 0, 10, 2000, 1, None),
    ("Respond to a situation", "respond_to_situation", "Respond to a Situation", 20, 40, 3500, 8,
     "Next, Respond to a Situation. Listen to the situation, then respond as you would in real life."),
  ],
  "det": [  # July-2025 format: Read Aloud removed, Listen Then Speak -> Interactive Speaking
    ("Speak about the photo", "describe_image", "Speak About the Photo", 20, 90, 4000, 20, None),
    ("Read, then speak", "read_then_speak", "Read, Then Speak", 20, 90, 4000, 20, None),
    ("Interactive speaking", "interactive_speaking", "Interactive Speaking", 0, 35, 4000, 8,
     "Next, a short conversation. I'll ask you a few related questions. Answer each one naturally."),
    ("Speaking sample", "speaking_sample", "Speaking Sample", 30, 180, 5000, 30, None),
  ],
  "toefl": [
    ("Listen and repeat", "listen_and_repeat", "Listen and Repeat", 0, 12, 2500, 2,
     "First, Listen and Repeat. Repeat each sentence exactly as you hear it."),
    ("Take an interview", "take_an_interview", "Take an Interview", 0, 45, 4000, 10,
     "Next, the interview. Answer each question in as much detail as you can."),
  ],
  "celpip": [
    ("Giving advice", "giving_advice", "Giving Advice", 30, 90, 4000, 20, None),
    ("Personal experience", "personal_experience", "Talking about a Personal Experience", 30, 60, 4000, 15, None),
    ("Describing a scene", "describing_a_scene", "Describing a Scene", 30, 60, 4000, 15, None),
    ("Making predictions", "making_predictions", "Making Predictions", 30, 60, 4000, 15, None),
    ("Comparing & persuading", "comparing_and_persuading", "Comparing and Persuading", 60, 60, 4000, 15, None),
    ("Difficult situation", "difficult_situation", "Dealing with a Difficult Situation", 60, 60, 4000, 15, None),
    ("Expressing opinions", "expressing_opinions", "Expressing Opinions", 30, 90, 4000, 20, None),
    ("Unusual situation", "unusual_situation", "Describing an Unusual Situation", 30, 60, 4000, 15, None),
  ],
  "ielts": [
    ("Part 1", "part1", "Part 1", 0, 45, 4000, 5, None),
    ("Part 2", "part2", "Part 2", 60, 120, 6000, 30, None),
    ("Part 3", "part3", "Part 3", 0, 75, 4500, 10, None),
  ],
}
WEB_KEY = {"det": "duolingo"}

for exam, spec in SPEC.items():
    path = f"banks/{exam}.json"
    bank = json.load(open(path))
    lines = bank["lines"]
    old_parts = {p["id"]: p for p in bank["parts"]}
    # 1) existing prompts -> classic set (TOEFL legacy left untagged = never played)
    for p in bank["parts"]:
        for pr in p["prompts"]:
            pr.pop("set", None)
            if exam not in ("toefl", "det"):  # legacy formats: never played
                pr["set"] = f"{exam}-classic"
    # 2) canonical part order, reusing existing parts (and their intros) by id
    parts = []
    for label, pid, name, prep, ans, sil, mn, intro in spec:
        part = old_parts.pop(pid, None) or {"id": pid, "name": name, "prompts": []}
        if intro and not part.get("intro_line"):
            lid = f"{exam}.{pid}.intro"
            lines[lid] = intro
            part["intro_line"] = lid
        part["prompts"] = [pr for pr in part["prompts"] if not pr.get("web")]
        parts.append(part)
    parts += list(old_parts.values())  # anything else (e.g. TOEFL legacy) kept, untagged
    by_label = {s[0]: s for s in spec}
    by_pid = {p["id"]: p for p in parts}
    # 3) website sets
    for st in WEB[WEB_KEY.get(exam, exam)]:
        for i, pr in enumerate(st["prompts"]):
            label, pid, name, prep, ans, sil, mn, _ = by_label[pr["label"]]
            lid = f"{exam}.web.{st['id']}.{i + 1}"
            lines[lid] = pr["text"]
            by_pid[pid]["prompts"].append({
                "id": lid, "say_line": lid, "set": st["id"], "web": True,
                "capture": {"max_seconds": ans, "end_on_silence_ms": sil, "min_seconds": mn, "prep_seconds": prep},
                "followups": [],
            })
    bank["parts"] = parts
    json.dump(bank, open(path, "w"), indent=2, ensure_ascii=False)
    sets = sorted({pr["set"] for p in parts for pr in p["prompts"] if pr.get("set")})
    print(f"{exam:7} sets={len(sets):3}  prompts={sum(len(p['prompts']) for p in parts):4}  lines={len(lines)}")
