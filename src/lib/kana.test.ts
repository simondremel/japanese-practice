import { describe, expect, it } from "vitest";
import { kanaToRomaji, normalize, segment, sentenceRomaji, toHiragana } from "./kana";
import { diff, grade } from "./grade";

describe("kana", () => {
  it("folds katakana to hiragana", () => {
    expect(toHiragana("ラーメン")).toBe("らーめん");
    expect(toHiragana("ベトナムじん")).toBe("べとなむじん");
  });

  it("romanizes kana", () => {
    expect(kanaToRomaji("ごはん")).toBe("gohan");
    expect(kanaToRomaji("おちゃ")).toBe("ocha");
    expect(kanaToRomaji("ラーメン")).toBe("raamen");
    expect(kanaToRomaji("がっこう")).toBe("gakkou");
    expect(kanaToRomaji("しゃしん")).toBe("shashin");
  });

  it("segments with longest-match vocab", () => {
    expect(segment("これはごはんです。", ["これ", "は", "ごはん", "です"])).toEqual(["これ", "は", "ごはん", "です", "。"]);
  });

  it("reads particles in sentence romaji", () => {
    const vocab = ["これ", "ごはん", "です", "はい", "おいしい", "こんにちは", "はな"];
    expect(sentenceRomaji("これはごはんです。", vocab)).toBe("kore wa gohan desu.");
    expect(sentenceRomaji("はい、これはおいしいです。", vocab)).toBe("hai, kore wa oishii desu.");
    expect(sentenceRomaji("こんにちは、はなです。", vocab)).toBe("konnichiwa, hana desu.");
  });

  it("normalizes punctuation and width", () => {
    expect(normalize("すし と みず、ください！")).toBe("すしとみずください");
    expect(normalize("ピザ、ください。")).toBe(normalize("ピザください"));
  });
});

describe("grade", () => {
  it("accepts exact answers without punctuation", () => {
    expect(grade("ごはんとみずください", "ごはんとみず、ください！")).toEqual({ ok: true });
  });

  it("accepts hiragana for katakana words with a note", () => {
    const v = grade("らーめんはおいしいですか", "ラーメンはおいしいですか。");
    expect(v.ok).toBe(true);
    expect(v.note).toBeTruthy();
  });

  it("flags わ written for the particle は", () => {
    expect(grade("これわすしです", "これはすしです。")).toMatchObject({ ok: false, reason: "wa-particle" });
  });

  it("flags kanji conversion", () => {
    expect(grade("寿司です", "すしです。")).toMatchObject({ ok: false, reason: "kanji" });
  });

  it("rejects wrong answers and empty input", () => {
    expect(grade("みずです", "おちゃです。")).toMatchObject({ ok: false, reason: "wrong" });
    expect(grade("  ", "おちゃです。")).toMatchObject({ ok: false, reason: "empty" });
  });

  it("diffs missing and extra characters", () => {
    expect(diff("すしです", "すしとみずです")).toEqual([
      { text: "すし", kind: "same" },
      { text: "とみず", kind: "missing" },
      { text: "です", kind: "same" },
    ]);
    expect(diff("おちゃだ", "おちゃです")).toEqual([
      { text: "おちゃ", kind: "same" },
      { text: "だ", kind: "extra" },
      { text: "です", kind: "missing" },
    ]);
  });
});
