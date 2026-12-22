// Hiragana drill data: rows of the kana chart, romaji prompts and single-character grading.
import { kanaToRomaji, normalize, toHiragana } from "./kana";

export type KanaRow = { id: string; group: "Basic" | "Dakuten" | "Combos"; label: string; kana: string[] };
export type KanaItem = { id: string; kana: string; romaji: string; alt?: string; row: string };

const split = (s: string) => s.split(" ");
const chars = (s: string) => [...s];

export const KANA_ROWS: KanaRow[] = [
  { id: "a", group: "Basic", label: "あ", kana: chars("あいうえお") },
  { id: "ka", group: "Basic", label: "か", kana: chars("かきくけこ") },
  { id: "sa", group: "Basic", label: "さ", kana: chars("さしすせそ") },
  { id: "ta", group: "Basic", label: "た", kana: chars("たちつてと") },
  { id: "na", group: "Basic", label: "な", kana: chars("なにぬねの") },
  { id: "ha", group: "Basic", label: "は", kana: chars("はひふへほ") },
  { id: "ma", group: "Basic", label: "ま", kana: chars("まみむめも") },
  { id: "ya", group: "Basic", label: "や", kana: chars("やゆよ") },
  { id: "ra", group: "Basic", label: "ら", kana: chars("らりるれろ") },
  { id: "wa", group: "Basic", label: "わ", kana: chars("わをん") },
  { id: "ga", group: "Dakuten", label: "が", kana: chars("がぎぐげご") },
  { id: "za", group: "Dakuten", label: "ざ", kana: chars("ざじずぜぞ") },
  { id: "da", group: "Dakuten", label: "だ", kana: chars("だぢづでど") },
  { id: "ba", group: "Dakuten", label: "ば", kana: chars("ばびぶべぼ") },
  { id: "pa", group: "Dakuten", label: "ぱ", kana: chars("ぱぴぷぺぽ") },
  { id: "kya", group: "Combos", label: "きゃ", kana: split("きゃ きゅ きょ しゃ しゅ しょ ちゃ ちゅ ちょ にゃ にゅ にょ") },
  { id: "hya", group: "Combos", label: "ひゃ", kana: split("ひゃ ひゅ ひょ みゃ みゅ みょ りゃ りゅ りょ") },
  { id: "gya", group: "Combos", label: "ぎゃ", kana: split("ぎゃ ぎゅ ぎょ じゃ じゅ じょ びゃ びゅ びょ ぴゃ ぴゅ ぴょ") },
];

export const BASIC_ROWS = KANA_ROWS.filter((r) => r.group === "Basic").map((r) => r.id);

// Kana that share a reading with a more common one. The alt is how you'd type it on a romaji keyboard.
const ALT: Record<string, string> = { を: "wo", ぢ: "di", づ: "du" };

export const KANA: KanaItem[] = KANA_ROWS.flatMap((r) =>
  r.kana.map((k) => ({ id: `kana:${k}`, kana: k, romaji: kanaToRomaji(k), alt: ALT[k], row: r.id }))
);

export type KanaVerdict = { ok: boolean; empty?: boolean; note?: string };

export function gradeKana(input: string, item: KanaItem): KanaVerdict {
  const a = normalize(input);
  if (!a) return { ok: false, empty: true };
  if (a === item.kana) return { ok: true };
  if (/^[a-z]+$/i.test(a)) {
    return { ok: false, note: "That's romaji. Switch to the Japanese keyboard and type the hiragana." };
  }
  if (toHiragana(a) === item.kana) {
    return { ok: false, note: `${a} is katakana. The hiragana is ${item.kana}.` };
  }
  const read = kanaToRomaji(toHiragana(a));
  if (read === item.romaji && /^[぀-ゟ]+$/.test(a)) {
    // じ/ぢ, ず/づ, お/を: same sound, both acceptable.
    return { ok: true, note: `${a} is also read “${read}”, but ${item.kana} is the usual spelling.` };
  }
  return { ok: false, note: /^[぀-ヿ]+$/.test(a) ? `${a} is “${read}”.` : undefined };
}
