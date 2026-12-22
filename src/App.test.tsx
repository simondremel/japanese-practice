// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("App home", () => {
  it("switches between sentence and hiragana modes and starts a kana drill", () => {
    render(<App />);
    expect(screen.queryByText(/Setting up the Japanese keyboard/)).toBeNull();
    expect(screen.queryByText(/Course data from/)).toBeNull();
    expect(screen.getByText(/Start · \d+ sentences/)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Hiragana" }));
    expect(screen.getByText("Start · 20 characters")).toBeTruthy();
    expect(screen.getByText(/46 characters selected/)).toBeTruthy();
    fireEvent.click(screen.getByText("Select all"));
    expect(screen.getByText(/104 characters selected/)).toBeTruthy();

    fireEvent.click(screen.getByText(/Start · 20 characters/));
    expect(screen.getByPlaceholderText("ひらがな")).toBeTruthy();
    expect(screen.getByText("1/20")).toBeTruthy();
  });
});
