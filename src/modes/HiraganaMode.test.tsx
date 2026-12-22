// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import HiraganaMode from "./HiraganaMode";
import { KANA, gradeKana } from "../lib/hiragana";

const k = (kana: string) => KANA.find((x) => x.kana === kana)!;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const input = () => screen.getByPlaceholderText("ひらがな") as HTMLInputElement;
const type = (v: string) => fireEvent.change(input(), { target: { value: v } });
const enter = (composing = false) => fireEvent.keyDown(input(), { key: "Enter", keyCode: composing ? 229 : 13, isComposing: composing });

describe("gradeKana", () => {
  it("grades single characters", () => {
    expect(gradeKana("か", k("か")).ok).toBe(true);
    expect(gradeKana(" か ", k("か")).ok).toBe(true);
    expect(gradeKana("", k("か")).empty).toBe(true);
    expect(gradeKana("き", k("か"))).toEqual({ ok: false, note: "き is “ki”." });
    expect(gradeKana("カ", k("か")).note).toMatch(/katakana/);
    expect(gradeKana("ka", k("か")).note).toMatch(/romaji/);
    expect(gradeKana("しゃ", k("しゃ")).ok).toBe(true);
  });
  it("accepts same-sound spellings with a note", () => {
    const v = gradeKana("ぢ", k("じ"));
    expect(v.ok).toBe(true);
    expect(v.note).toMatch(/usual/);
    expect(gradeKana("を", k("お")).ok).toBe(true);
  });
  it("has prompts for every row", () => {
    expect(k("し").romaji).toBe("shi");
    expect(k("ちゃ").romaji).toBe("cha");
    expect(k("を").alt).toBe("wo");
    expect(new Set(KANA.map((x) => x.id)).size).toBe(KANA.length);
  });
});

describe("HiraganaMode", () => {
  it("auto-advances on a right answer, requeues a miss, and finishes", () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    render(<HiraganaMode items={[k("か"), k("し")]} onDone={onDone} onQuit={() => {}} />);

    expect(screen.getByText("ka")).toBeTruthy();
    type("か");
    enter(true); // IME confirm only
    expect(screen.queryByText("Correct")).toBeNull();
    enter();
    expect(screen.getByText("Correct")).toBeTruthy();
    act(() => vi.advanceTimersByTime(800));

    expect(screen.getByText("shi")).toBeTruthy();
    type("す");
    enter();
    expect(screen.getByText("Not quite")).toBeTruthy();
    expect(screen.getByText("す is “su”.")).toBeTruthy();
    expect(screen.getByText("2/3")).toBeTruthy();
    enter(); // next

    expect(screen.getByText("shi")).toBeTruthy();
    fireEvent.click(screen.getByText("Show answer"));
    expect(screen.getByText("し")).toBeTruthy();
    fireEvent.click(screen.getByText("Finish"));

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][0].map((r: { right: boolean }) => r.right)).toEqual([true, false, false]);
  });
});
