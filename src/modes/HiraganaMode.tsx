import { useEffect, useRef, useState } from "react";
import { gradeKana, type KanaItem, type KanaVerdict } from "../lib/hiragana";
import { canSpeak, speak } from "../lib/speech";
import { recordAnswer } from "../lib/store";

export type KanaResult = { item: KanaItem; answer: string; right: boolean };

type Props = { items: KanaItem[]; onDone: (results: KanaResult[]) => void; onQuit: () => void };

/** Romaji → hiragana: see a syllable, type its hiragana. */
export default function HiraganaMode({ items, onDone, onQuit }: Props) {
  const [queue, setQueue] = useState(items);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [verdict, setVerdict] = useState<KanaVerdict | null>(null);
  const [results, setResults] = useState<KanaResult[]>([]);
  const [requeued, setRequeued] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number>();

  const item = queue[index];
  const total = queue.length;
  const answered = verdict !== null && !verdict.empty;

  useEffect(() => {
    inputRef.current?.focus();
  }, [index]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function finishItem(v: KanaVerdict, typed: string) {
    setVerdict(v);
    recordAnswer(item.id, v.ok);
    setResults((r) => [...r, { item, answer: typed, right: v.ok }]);
    if (!v.ok && !requeued.has(item.id)) {
      setQueue((q) => [...q, item]);
      setRequeued((s) => new Set(s).add(item.id));
    }
    // A clean right answer moves on by itself to keep the drill quick.
    if (v.ok && !v.note) timer.current = window.setTimeout(() => nextRef.current(), 700);
  }

  function check() {
    const v = gradeKana(answer, item);
    if (v.empty) return setVerdict(v);
    finishItem(v, answer);
  }

  function giveUp() {
    setAnswer("");
    finishItem({ ok: false }, "");
  }

  function next() {
    window.clearTimeout(timer.current);
    if (index + 1 >= queue.length) return onDone(results);
    setIndex(index + 1);
    setAnswer("");
    setVerdict(null);
  }

  // The auto-advance timer must call the latest next(), which sees the updated results.
  const nextRef = useRef(next);
  nextRef.current = next;

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter") {
      e.preventDefault();
      if (answered) next();
      else check();
    }
  }

  if (!item) return null;

  return (
    <div className="practice">
      <div className="topbar">
        <button className="ghost" onClick={onQuit} aria-label="End session">✕</button>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
          <i style={{ width: `${(index / total) * 100}%` }} />
        </div>
        <span className="count">{index + 1}/{total}</span>
      </div>

      <div className="syllable">
        <span className="eyebrow">Write in hiragana</span>
        <p className="big" lang="en">{item.romaji}</p>
        {item.alt && <span className="sub">typed “{item.alt}” on a romaji keyboard</span>}
      </div>

      <input
        ref={inputRef}
        className={`answer kana ${answered ? (verdict.ok ? "is-right" : "is-wrong") : ""}`}
        lang="ja"
        value={answer}
        placeholder="ひらがな"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint={answered ? "next" : "done"}
        onChange={(e) => {
          if (!answered) setAnswer(e.target.value);
        }}
        onKeyDown={onKeyDown}
      />

      {verdict?.empty && <p className="nudge">Type the hiragana first, or tap “Show answer”.</p>}

      {answered && (
        <div className={`feedback ${verdict.ok ? "right" : "wrong"}`} role="status">
          <strong>{verdict.ok ? "Correct" : answer ? "Not quite" : "Answer"}</strong>
          {verdict.note && <p className="note">{verdict.note}</p>}
          {(!verdict.ok || verdict.note) && <p className="kana-solution" lang="ja">{item.kana}</p>}
          {canSpeak && (
            <div className="row">
              <button className="ghost" onClick={() => speak(item.kana)}>🔊 Listen</button>
            </div>
          )}
        </div>
      )}

      <div className="actions">
        {!answered ? (
          <>
            <button className="ghost" onClick={giveUp}>Show answer</button>
            <button className="primary" onClick={check}>Check</button>
          </>
        ) : (
          <button className="primary wide" onClick={() => next()}>{index + 1 >= total ? "Finish" : "Next"}</button>
        )}
      </div>
    </div>
  );
}
