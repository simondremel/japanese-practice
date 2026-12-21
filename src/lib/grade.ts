import { hasKanji, normalize, toHiragana } from "./kana";

export type Verdict =
  | { ok: true; note?: string }
  | { ok: false; reason: "empty" | "kanji" | "wa-particle" | "wrong"; note?: string };

export type DiffPart = { text: string; kind: "same" | "missing" | "extra" };

/**
 * Compare a typed answer with the target sentence.
 * Punctuation, spaces and full/half width are ignored.
 * Katakana words typed in hiragana count as correct, with a reminder.
 */
export function grade(input: string, target: string): Verdict {
  const a = normalize(input);
  const t = normalize(target);
  if (!a) return { ok: false, reason: "empty" };
  if (a === t) return { ok: true };

  if (toHiragana(a) === toHiragana(t)) {
    return { ok: true, note: "Correct. Some words are usually written in katakana, shown below." };
  }

  if (hasKanji(a)) {
    return {
      ok: false,
      reason: "kanji",
      note: "Your keyboard converted part of the answer to kanji. These units use kana, so confirm the hiragana without converting.",
    };
  }

  // Common slip: writing the topic particle as わ (how it sounds) instead of は.
  if (a.length === t.length) {
    const ha = toHiragana(t);
    const ah = toHiragana(a);
    let onlyWa = true;
    let sawWa = false;
    for (let i = 0; i < ha.length; i++) {
      if (ah[i] === ha[i]) continue;
      if (ah[i] === "わ" && ha[i] === "は") sawWa = true;
      else { onlyWa = false; break; }
    }
    if (onlyWa && sawWa) {
      return { ok: false, reason: "wa-particle", note: "The topic particle is pronounced “wa” but written は." };
    }
  }

  return { ok: false, reason: "wrong" };
}

/** Character diff (LCS) between the typed answer and the target, both normalized and folded to hiragana for matching. */
export function diff(input: string, target: string): DiffPart[] {
  const a = [...normalize(input)];
  const t = [...normalize(target)];
  const fa = a.map(toHiragana);
  const ft = t.map(toHiragana);
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(t.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = t.length - 1; j >= 0; j--)
      dp[i][j] = fa[i] === ft[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);

  const parts: DiffPart[] = [];
  const push = (text: string, kind: DiffPart["kind"]) => {
    const last = parts[parts.length - 1];
    if (last && last.kind === kind) last.text += text;
    else parts.push({ text, kind });
  };
  let i = 0, j = 0;
  while (i < a.length && j < t.length) {
    if (fa[i] === ft[j]) { push(t[j], "same"); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { push(a[i], "extra"); i++; }
    else { push(t[j], "missing"); j++; }
  }
  while (i < a.length) push(a[i++], "extra");
  while (j < t.length) push(t[j++], "missing");
  return parts;
}
