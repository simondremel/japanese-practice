// Kana utilities: katakana↔hiragana folding, romaji for hints, and answer normalization.

const KATA_START = 0x30a1; // ァ
const KATA_END = 0x30f6; // ヶ

export const isKana = (ch: string) => /[぀-ヿー]/.test(ch);
export const hasKanji = (s: string) => /[一-鿿㐀-䶿]/.test(s);
export const hasKatakana = (s: string) => /[ァ-ヺ]/.test(s);

export function toHiragana(s: string): string {
  let out = "";
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    out += c >= KATA_START && c <= KATA_END ? String.fromCodePoint(c - 0x60) : ch;
  }
  return out;
}

const PUNCT = /[\s、。，．,.!！?？・「」『』（）()〜~…:：;；"'“”‘’]/g;

/** Strip punctuation/whitespace and unify width so answers compare on content only. */
export function normalize(s: string): string {
  return s.normalize("NFKC").replace(PUNCT, "");
}

const BASE: Record<string, string> = Object.fromEntries(
  (
    "あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto " +
    "なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo " +
    "らra りri るru れre ろro わwa をo んn がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo " +
    "だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo ゔvu " +
    "ぁa ぃi ぅu ぇe ぉo"
  )
    .split(" ")
    .map((p) => [p[0], p.slice(1)])
);
const SMALL_Y: Record<string, string> = { ゃ: "a", ゅ: "u", ょ: "o" };

/** Hepburn-style romaji for a kana string (no particle handling). */
export function kanaToRomaji(s: string): string {
  const h = toHiragana(s);
  let out = "";
  for (let i = 0; i < h.length; i++) {
    const c = h[i];
    const next = h[i + 1] ?? "";
    if (c === "っ" && BASE[next]) {
      out += BASE[next][0];
      continue;
    }
    if (BASE[c] && SMALL_Y[next]) {
      const b = BASE[c];
      out += ["shi", "chi", "ji"].includes(b) ? b.slice(0, -1) + SMALL_Y[next] : b.slice(0, -1) + "y" + SMALL_Y[next];
      i++;
      continue;
    }
    if (c === "ー") {
      out += out.slice(-1);
      continue;
    }
    out += BASE[c] ?? c;
  }
  return out;
}

/** Split a sentence into known words (longest match first). Unknown kana runs stay together. */
export function segment(sentence: string, vocab: Iterable<string>): string[] {
  const words = [...new Set(vocab)].filter(Boolean).sort((a, b) => b.length - a.length);
  const out: string[] = [];
  const known = new Set(words);
  let i = 0;
  while (i < sentence.length) {
    const w = words.find((w) => sentence.startsWith(w, i));
    if (w) {
      out.push(w);
      i += w.length;
      continue;
    }
    const ch = sentence[i];
    const last = out[out.length - 1];
    if (last && !known.has(last) && isKana(ch) && isKana(last.slice(-1))) out[out.length - 1] = last + ch;
    else out.push(ch);
    i++;
  }
  return out;
}

const PARTICLES: Record<string, string> = { は: "wa", へ: "e", を: "o" };
const PUNCT_ROMAJI: Record<string, string> = { "、": ",", "。": ".", "！": "!", "？": "?" };

/** Romaji for a whole sentence, spacing words and reading particles は/へ/を as wa/e/o. */
export function sentenceRomaji(sentence: string, vocab: Iterable<string>): string {
  const parts: string[] = [];
  for (const tok of segment(sentence, [...vocab, "は", "へ", "を"])) {
    if (PUNCT_ROMAJI[tok]) {
      if (parts.length) parts[parts.length - 1] += PUNCT_ROMAJI[tok];
      continue;
    }
    if (/^\s+$/.test(tok)) continue;
    let r = PARTICLES[tok] ?? kanaToRomaji(tok);
    if (/^(こんにち|こんばん)は$/.test(tok)) r = kanaToRomaji(tok.slice(0, -1)) + "wa";
    parts.push(r);
  }
  return parts.join(" ");
}
