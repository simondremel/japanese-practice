import { useEffect, useMemo, useRef, useState } from "react";
import type { Sentence } from "../data";
import { unitLabel, VOCAB, wordMeaning } from "../data";
import { diff, grade, type Verdict } from "../lib/grade";
import { hasKatakana, segment, sentenceRomaji } from "../lib/kana";
import { canSpeak, speak } from "../lib/speech";
import { overrideLast, recordAnswer } from "../lib/store";

export type Result = { item: Sentence; answer: string; right: boolean; hinted: boolean };

type Props = { items: Sentence[]; onDone: (results: Result[]) => void; onQuit: () => void };

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** English → Japanese: read the English sentence, type it in Japanese with the kana keyboard. */
export default function TranslateMode({ items, onDone, onQuit }: Props) {
  const [queue, setQueue] = useState(items);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [hint, setHint] = useState(0); // 0 none, 1 word bank, 2 romaji
  const [results, setResults] = useState<Result[]>([]);
  const [requeued, setRequeued] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Where tapped hint words go. Tracked separately so tapping doesn't need to refocus
  // the field (which would pop the keyboard up over the word list on phones).
  const caret = useRef(0);

  const item = queue[index];
  const total = queue.length;

  const bank = useMemo(() => {
    const toks = segment(item.jp, VOCAB).filter((t) => wordMeaning(t));
    return shuffle([...new Set(toks)]);
  }, [item]);
  const romaji = useMemo(() => sentenceRomaji(item.jp, VOCAB), [item]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [index]);

  function check() {
    const v = grade(answer, item.jp);
    if (!v.ok && v.reason === "empty") {
      setVerdict(v);
      return;
    }
    setVerdict(v);
    recordAnswer(item.id, v.ok);
    setResults((r) => [...r, { item, answer, right: v.ok, hinted: hint > 0 }]);
    // Missed sentences come back once at the end of the session.
    if (!v.ok && !requeued.has(item.id)) {
      setQueue((q) => [...q, item]);
      setRequeued((s) => new Set(s).add(item.id));
    }
  }

  function giveUp() {
    setAnswer("");
    const v: Verdict = { ok: false, reason: "wrong" };
    setVerdict(v);
    recordAnswer(item.id, false);
    setResults((r) => [...r, { item, answer: "", right: false, hinted: hint > 0 }]);
    if (!requeued.has(item.id)) {
      setQueue((q) => [...q, item]);
      setRequeued((s) => new Set(s).add(item.id));
    }
  }

  function iWasRight() {
    overrideLast(item.id);
    setResults((r) => r.map((x, i) => (i === r.length - 1 ? { ...x, right: true } : x)));
    // Take the requeued copy back out if it hasn't been reached yet.
    setQueue((q) => {
      const last = q.lastIndexOf(item);
      return last > index ? q.filter((_, i) => i !== last) : q;
    });
    setVerdict({ ok: true, note: "Marked as correct." });
  }

  function insertWord(w: string) {
    if (answered) return;
    const at = Math.min(caret.current, answer.length);
    setAnswer(answer.slice(0, at) + w + answer.slice(at));
    caret.current = at + w.length;
  }

  function next() {
    if (index + 1 >= queue.length) {
      onDone(results);
      return;
    }
    setIndex(index + 1);
    setAnswer("");
    caret.current = 0;
    setVerdict(null);
    setHint(0);
  }

  const answered = verdict !== null && !(!verdict.ok && verdict.reason === "empty");

  function onKeyDown(e: React.KeyboardEvent) {
    // Enter while the IME is composing only confirms the kana, it must not submit.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (answered) next();
      else check();
    }
  }

  const parts = answered && !verdict.ok && answer ? diff(answer, item.jp) : null;

  return (
    <div className="practice">
      <div className="topbar">
        <button className="ghost" onClick={onQuit} aria-label="End session">✕</button>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
          <i style={{ width: `${(index / total) * 100}%` }} />
        </div>
        <span className="count">{index + 1}/{total}</span>
      </div>

      <div className="prompt">
        <span className="eyebrow">{unitLabel(item.unit)}</span>
        <p className="en" lang="en">{item.en}</p>
        <span className="sub">Write this in Japanese</span>
      </div>

      <textarea
        ref={inputRef}
        id="answer"
        className={`answer ${answered ? (verdict.ok ? "is-right" : "is-wrong") : ""}`}
        lang="ja"
        rows={2}
        value={answer}
        placeholder="にほんごで…"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint={answered ? "next" : "done"}
        onChange={(e) => {
          if (answered) return;
          setAnswer(e.target.value);
          caret.current = e.target.selectionEnd ?? e.target.value.length;
        }}
        onSelect={(e) => {
          caret.current = e.currentTarget.selectionEnd ?? answer.length;
        }}
        onKeyDown={onKeyDown}
      />

      {!answered && hint > 0 && (
        <div className="hints">
          {bank.length > 0 && (
            <ul className="bank" aria-label="Words in this sentence. Tap one to add it to your answer.">
              {bank.map((w) => (
                <li key={w}>
                  <button type="button" onClick={() => insertWord(w)} aria-label={`Add ${w} (${wordMeaning(w)})`}>
                    <b lang="ja">{w}</b>
                    <span>{wordMeaning(w)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {hint > 1 && <p className="romaji">{romaji}</p>}
        </div>
      )}

      {verdict && !verdict.ok && verdict.reason === "empty" && <p className="nudge">Type an answer first, or tap “Show answer”.</p>}

      {answered && (
        <div className={`feedback ${verdict.ok ? "right" : "wrong"}`} role="status">
          <strong>{verdict.ok ? "Correct" : answer ? "Not quite" : "Answer"}</strong>
          {verdict.note && <p className="note">{verdict.note}</p>}
          {parts && (
            <p className="diff" lang="ja" aria-label="Your answer compared with the correct one">
              {parts.map((p, i) => <span key={i} className={p.kind}>{p.text}</span>)}
            </p>
          )}
          {(!verdict.ok || verdict.note || hasKatakana(item.jp)) && (
            <div className="solution">
              <p className="jp" lang="ja">{item.jp}</p>
              <p className="romaji">{romaji}</p>
            </div>
          )}
          <div className="row">
            {canSpeak && <button className="ghost" onClick={() => speak(item.jp)}>🔊 Listen</button>}
            {!verdict.ok && answer && <button className="ghost" onClick={iWasRight}>I was right</button>}
          </div>
        </div>
      )}

      <div className="actions">
        {!answered ? (
          <>
            <button className="ghost" onClick={giveUp}>Show answer</button>
            {hint < 2 && <button className="ghost" onClick={() => setHint(hint + 1)}>{hint === 0 ? "Hint: words" : "Hint: romaji"}</button>}
            <button className="primary" onClick={check}>Check</button>
          </>
        ) : (
          <button className="primary wide" onClick={next}>{index + 1 >= queue.length ? "Finish" : "Next"}</button>
        )}
      </div>
    </div>
  );
}
