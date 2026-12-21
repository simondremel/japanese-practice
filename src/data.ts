import course from "../data/course.json";

export type Word = { jp: string; en: string[] };
export type Sentence = { id: string; unit: number; jp: string; en: string; source: "phrase" | "tip" };
export type TipBlock =
  | { kind: "text"; text: string; highlight: string[] }
  | { kind: "example"; jp: string; en: string; highlight: string[] }
  | { kind: "table"; rows: string[][] };
export type Tip = { title: string; body: TipBlock[] };
export type Unit = {
  section: number;
  unit: number;
  title: string;
  unlocked: boolean;
  words: Word[];
  sentences: Omit<Sentence, "id" | "unit">[];
  tips: Tip[];
};

export const UNITS = course.units as Unit[];
export const GENERATED_AT: string = course.generatedAt;

const unitKey = (u: Unit) => u.section * 1000 + u.unit;
export const unitId = unitKey;

export const SENTENCES: Sentence[] = UNITS.flatMap((u) =>
  u.sentences.map((s) => ({ ...s, unit: unitKey(u), id: `${unitKey(u)}:${s.jp}` }))
);

/** All words taught up to and including this unit, for segmenting and romaji. */
export const ALL_WORDS: Word[] = UNITS.flatMap((u) => u.words);
export const VOCAB = ALL_WORDS.map((w) => w.jp);

export function unitLabel(id: number) {
  const u = UNITS.find((x) => unitKey(x) === id);
  return u ? `Unit ${u.unit} · ${u.title}` : "";
}

export function wordMeaning(jp: string): string | undefined {
  return ALL_WORDS.find((w) => w.jp === jp)?.en[0];
}
