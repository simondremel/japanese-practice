// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import TranslateMode from "./TranslateMode";
import type { Sentence } from "../data";

const items: Sentence[] = [
  { id: "1001:おちゃです。", unit: 1001, jp: "おちゃです。", en: "It's green tea.", source: "phrase" },
  { id: "1004:ラーメンはおいしいですか。", unit: 1004, jp: "ラーメンはおいしいですか。", en: "Is ramen tasty?", source: "phrase" },
];

afterEach(cleanup);

const input = () => screen.getByPlaceholderText("にほんごで…") as HTMLTextAreaElement;
const type = (v: string) => fireEvent.change(input(), { target: { value: v } });
const enter = (composing = false) => fireEvent.keyDown(input(), { key: "Enter", keyCode: composing ? 229 : 13, isComposing: composing });

describe("TranslateMode", () => {
  it("runs a session: right answer, wrong answer, requeue, finish", () => {
    const onDone = vi.fn();
    render(<TranslateMode items={items} onDone={onDone} onQuit={() => {}} />);

    expect(screen.getByText("It's green tea.")).toBeTruthy();
    type("おちゃです");
    enter();
    expect(screen.getByText("Correct")).toBeTruthy();
    enter(); // next

    expect(screen.getByText("Is ramen tasty?")).toBeTruthy();
    type("らーめんわおいしいですか");
    // Enter during IME composition must not submit
    enter(true);
    expect(screen.queryByText("Not quite")).toBeNull();
    enter();
    expect(screen.getByText("Not quite")).toBeTruthy();
    expect(screen.getByText(/pronounced “wa” but written は/)).toBeTruthy();

    // missed sentence is queued again
    fireEvent.click(screen.getByText("Next"));
    expect(screen.getByText("Is ramen tasty?")).toBeTruthy();
    expect(screen.getByText("3/3")).toBeTruthy();
    type("ラーメンはおいしいですか");
    enter();
    expect(screen.getByText("Correct")).toBeTruthy();
    fireEvent.click(screen.getByText("Finish"));

    expect(onDone).toHaveBeenCalledTimes(1);
    const results = onDone.mock.calls[0][0];
    expect(results.map((r: { right: boolean }) => r.right)).toEqual([true, false, true]);
  });

  it("shows word and romaji hints", () => {
    render(<TranslateMode items={[items[0]]} onDone={() => {}} onQuit={() => {}} />);
    fireEvent.click(screen.getByText("Hint: words"));
    expect(screen.getByText("green tea")).toBeTruthy();
    fireEvent.click(screen.getByText("Hint: romaji"));
    expect(screen.getByText("ocha desu.")).toBeTruthy();
  });

  it("tapping a hint word inserts it at the cursor", () => {
    render(<TranslateMode items={[items[0]]} onDone={() => {}} onQuit={() => {}} />);
    fireEvent.click(screen.getByText("Hint: words"));
    fireEvent.click(screen.getByText("おちゃ"));
    expect(input().value).toBe("おちゃ");
    type("おちゃです");
    input().setSelectionRange(0, 0);
    fireEvent.select(input());
    fireEvent.click(screen.getByText("おちゃ"));
    expect(input().value).toBe("おちゃおちゃです");
    fireEvent.click(screen.getByText("おちゃ"));
    expect(input().value).toBe("おちゃおちゃおちゃです");
  });

  it("'I was right' removes the requeued copy", () => {
    const onDone = vi.fn();
    render(<TranslateMode items={[items[0]]} onDone={onDone} onQuit={() => {}} />);
    type("おちゃだよ");
    enter();
    expect(screen.getByText("1/2")).toBeTruthy();
    fireEvent.click(screen.getByText("I was right"));
    expect(screen.getByText("1/1")).toBeTruthy();
    fireEvent.click(screen.getByText("Finish"));
    expect(onDone.mock.calls[0][0][0].right).toBe(true);
  });
});
