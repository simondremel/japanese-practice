#!/usr/bin/env node
// Pulls the words, key phrases and grammar tips for the Japanese units you've
// unlocked on Duolingo and writes them to data/course.json.
//
// Usage:
//   DUOLINGO_JWT=eyJ... npm run sync
//   npm run sync -- --token-file ~/path/to/jwt.txt
//   npm run sync -- --all-in-section     (every unit of your current section)
//
// Only read requests are sent. The token is never written anywhere.
// The output contains course content only: no user id, XP or progress.

import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "data", "course.json");
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

function readToken() {
  if (process.env.DUOLINGO_JWT) return process.env.DUOLINGO_JWT.trim();
  const file = opt("--token-file");
  if (file) return readFileSync(file.replace(/^~/, homedir()), "utf8").trim();
  console.error(
    "No token. Set DUOLINGO_JWT or pass --token-file <path>.\n" +
      "Get it from duolingo.com → DevTools → Application → Cookies → jwt_token."
  );
  process.exit(1);
}

function userIdFromJwt(jwt) {
  const payload = jwt.split(".")[1];
  if (!payload) throw new Error("Token doesn't look like a JWT.");
  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")).sub;
}

async function api(jwt, url, body) {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${jwt}`,
      "User-Agent": UA,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url.split("?")[0]}`);
  return res.json();
}

async function publicJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`${res.status} for guidebook ${url}`);
  return res.json();
}

// ---- guidebook parsing ----------------------------------------------------

const KANA = /[぀-ヿ]/;
const text = (x) => x?.styledString?.text ?? "";
const highlights = (x) => {
  const ss = x?.styledString;
  if (!ss) return [];
  return ss.styling
    .filter((r) => r.attributes?.textColor === "1CB0F6" && r.attributes?.fontWeight === "bold")
    .map((r) => ss.text.slice(r.from, r.to))
    .filter((s) => s.trim());
};

function parseGuidebook(gb) {
  const phrases = [];
  const tips = [];
  let mode = null;
  let tip = null;
  for (const { type, element: el } of gb.elements) {
    if (type === "text") {
      const t = text(el);
      const runs = el.styledString.styling;
      const bold = runs.length > 0 && runs.every((r) => r.attributes?.fontWeight === "bold");
      const upper = t.trim().toUpperCase();
      if (bold && upper === "KEY PHRASES") { mode = "phrases"; continue; }
      if (bold && (upper === "TIP" || upper === "TIPS")) { mode = "tips"; continue; }
      if (mode !== "tips") continue;
      if (bold) { tip = { title: t, body: [] }; tips.push(tip); }
      else {
        if (!tip) { tip = { title: "", body: [] }; tips.push(tip); }
        tip.body.push({ kind: "text", text: t, highlight: highlights(el) });
      }
    } else if (type === "dialogue") {
      for (const p of el.phrases) {
        const item = { jp: text(p.text), en: text(p.subtext) };
        if (mode === "tips" && tip) tip.body.push({ kind: "example", ...item, highlight: [] });
        else phrases.push(item);
      }
    } else if (type === "example" && tip) {
      tip.body.push({ kind: "example", jp: text(el.text), en: text(el.subtext), highlight: highlights(el.text) });
    } else if (type === "table" && tip) {
      tip.body.push({ kind: "table", rows: el.cells.map((r) => r.map(text)) });
    }
  }
  return { phrases, tips };
}

// Sentence pairs hidden in tips: examples, and table rows with one Japanese and one English cell.
function tipSentences(tips) {
  const out = [];
  for (const tip of tips) {
    for (const b of tip.body) {
      if (b.kind === "example" && b.jp && b.en) out.push({ jp: b.jp, en: b.en, source: "tip" });
      if (b.kind === "table" && b.rows[0]?.some((h) => /english/i.test(h))) {
        for (const row of b.rows.slice(1)) {
          if (row.length !== 2 || row.some((c) => c.includes("["))) continue;
          const jpCell = row.find((c) => KANA.test(c));
          const enCell = row.find((c) => !KANA.test(c) && /[a-z]/i.test(c));
          if (jpCell && enCell) out.push({ jp: jpCell, en: enCell, source: "tip" });
        }
      }
    }
  }
  return out;
}

// ---- main ------------------------------------------------------------------

const jwt = readToken();
const uid = userIdFromJwt(jwt);
const base = "https://www.duolingo.com/2017-06-30";

console.log("Fetching course…");
const user = await api(jwt, `${base}/users/${uid}?fields=currentCourse`);
const course = user.currentCourse;
if (course.learningLanguage !== "ja") {
  console.error(`Current course is "${course.learningLanguage}", not Japanese. Switch to Japanese in the app first.`);
  process.exit(1);
}

const isOpen = (lv) => ["passed", "legendary", "active"].includes(lv.state);
const units = [];
for (const [sIdx, section] of course.pathSectioned.entries()) {
  if (section.type !== "learning" || !section.units) continue;
  const sectionOpen = section.units.some((u) => u.levels.some(isOpen));
  for (const u of section.units) {
    const unlocked = u.levels.some(isOpen);
    if (!unlocked && !(flag("--all-in-section") && sectionOpen)) continue;
    units.push({ section: sIdx + 1, unit: u, unlocked });
  }
}
if (!units.length) { console.error("No unlocked units found."); process.exit(1); }

const result = [];
for (const { section, unit, unlocked } of units) {
  const n = unit.unitIndex + 1;
  process.stdout.write(`  Unit ${n}: ${unit.teachingObjective} … `);
  const skillIds = [...new Set(unit.levels.filter((l) => l.type === "skill").map((l) => l.pathLevelMetadata?.skillId).filter(Boolean))];

  const words = [];
  for (const skillId of skillIds) {
    const res = await api(jwt, `${base}/users/${uid}/courses/ja/en/learned-lexemes?sortBy=LEARNED_DATE&startIndex=0&limit=500`, {
      lastTotalLexemeCount: 0,
      progressedSkills: [{ finishedLevels: 2, finishedSessions: 0, skillId: { id: skillId } }],
    });
    for (const lx of res.learnedLexemes) {
      if (!words.some((w) => w.jp === lx.text)) words.push({ jp: lx.text, en: lx.translations.slice(0, 4) });
    }
  }

  let phrases = [], tips = [];
  if (unit.guidebook?.url) ({ phrases, tips } = parseGuidebook(await publicJson(unit.guidebook.url)));

  const seen = new Set();
  const sentences = [...phrases.map((p) => ({ ...p, source: "phrase" })), ...tipSentences(tips)].filter((s) => {
    if (!s.jp || !s.en || seen.has(s.jp)) return false;
    seen.add(s.jp);
    return true;
  });

  result.push({ section, unit: n, title: unit.teachingObjective, unlocked, words, sentences, tips });
  console.log(`${words.length} words, ${sentences.length} sentences`);
}

writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), units: result }, null, 1) + "\n");
console.log(`Wrote ${path.relative(ROOT, OUT)} (${result.length} units).`);
