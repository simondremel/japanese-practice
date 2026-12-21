import { useMemo, useState } from "react";
import { GENERATED_AT, SENTENCES, UNITS, unitId, type Sentence } from "./data";
import { loadSettings, loadStats, pickWeighted, saveSettings, type Settings } from "./lib/store";
import TranslateMode, { type Result } from "./modes/TranslateMode";

type Screen = { name: "home" } | { name: "translate"; items: Sentence[] } | { name: "summary"; results: Result[] };

const DEFAULTS: Settings = { units: UNITS.map(unitId), length: 10 };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [settings, setSettings] = useState(() => {
    const s = loadSettings(DEFAULTS);
    const valid = s.units.filter((id) => UNITS.some((u) => unitId(u) === id));
    return { ...s, units: valid.length ? valid : DEFAULTS.units };
  });

  const update = (s: Settings) => {
    setSettings(s);
    saveSettings(s);
  };

  const start = (items?: Sentence[]) => {
    const pool = SENTENCES.filter((s) => settings.units.includes(s.unit));
    setScreen({ name: "translate", items: items ?? pickWeighted(pool, settings.length) });
  };

  if (screen.name === "translate")
    return (
      <TranslateMode
        key={screen.items.map((i) => i.id).join()}
        items={screen.items}
        onDone={(results) => setScreen({ name: "summary", results })}
        onQuit={() => setScreen({ name: "home" })}
      />
    );
  if (screen.name === "summary")
    return <Summary results={screen.results} onHome={() => setScreen({ name: "home" })} onRetry={start} />;
  return <Home settings={settings} onChange={update} onStart={() => start()} />;
}

function Home({ settings, onChange, onStart }: { settings: Settings; onChange: (s: Settings) => void; onStart: () => void }) {
  const stats = useMemo(loadStats, []);
  const pool = SENTENCES.filter((s) => settings.units.includes(s.unit));
  const seen = pool.filter((s) => stats[s.id]);
  const acc = seen.length
    ? Math.round((100 * seen.reduce((a, s) => a + stats[s.id].right, 0)) / seen.reduce((a, s) => a + stats[s.id].seen, 0))
    : null;

  const toggle = (id: number) => {
    const has = settings.units.includes(id);
    const units = has ? settings.units.filter((x) => x !== id) : [...settings.units, id];
    if (units.length) onChange({ ...settings, units });
  };

  return (
    <div className="home">
      <header>
        <h1><span lang="ja">日本語</span> practice</h1>
        <p className="lede">Practice the sentences from the Duolingo units you've unlocked.</p>
      </header>

      <section className="card mode">
        <div>
          <span className="eyebrow">Mode</span>
          <h2>English → Japanese</h2>
          <p>Read an English sentence and type it in Japanese with your hiragana keyboard.</p>
        </div>
      </section>

      <section className="card">
        <div className="cardhead">
          <span className="eyebrow">Units</span>
          <button
            className="link"
            onClick={() => onChange({ ...settings, units: settings.units.length === UNITS.length ? [unitId(UNITS[UNITS.length - 1])] : UNITS.map(unitId) })}
          >
            {settings.units.length === UNITS.length ? "Latest only" : "Select all"}
          </button>
        </div>
        <ul className="units">
          {UNITS.map((u) => {
            const id = unitId(u);
            const on = settings.units.includes(id);
            return (
              <li key={id}>
                <label className={on ? "on" : ""}>
                  <input type="checkbox" checked={on} onChange={() => toggle(id)} id={`unit-${id}`} />
                  <span className="n">{u.unit}</span>
                  <span className="t">{u.title}</span>
                  <span className="c">{u.sentences.length}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card">
        <span className="eyebrow">Session length</span>
        <div className="seg" role="radiogroup" aria-label="Session length">
          {[5, 10, 20].map((n) => (
            <button key={n} role="radio" aria-checked={settings.length === n} className={settings.length === n ? "on" : ""} onClick={() => onChange({ ...settings, length: n })}>
              {n}
            </button>
          ))}
        </div>
      </section>

      <button className="primary wide start" onClick={onStart}>
        Start · {Math.min(settings.length, pool.length)} sentences
      </button>

      <p className="meta">
        {pool.length} sentences in the selected units · {seen.length} practiced{acc !== null ? ` · ${acc}% right` : ""}
      </p>

      <details className="help">
        <summary>Setting up the Japanese keyboard</summary>
        <p><b>iPhone:</b> Settings → General → Keyboard → Keyboards → Add New Keyboard → Japanese → Kana (flick) or Romaji. Switch with the 🌐 key.</p>
        <p><b>Android (Gboard):</b> Gboard settings → Languages → Add keyboard → Japanese → 12-key (flick) or QWERTY. Long-press the space bar to switch.</p>
        <p>Type the hiragana and confirm it without converting to kanji. Katakana words such as ラーメン are also accepted in hiragana.</p>
      </details>

      <footer className="meta">Course data from {GENERATED_AT}.</footer>
    </div>
  );
}

function Summary({ results, onHome, onRetry }: { results: Result[]; onHome: () => void; onRetry: (items: Sentence[]) => void }) {
  // Score on first attempts only; repeats at the end are practice.
  const first = new Map<string, Result>();
  results.forEach((r) => { if (!first.has(r.item.id)) first.set(r.item.id, r); });
  const firsts = [...first.values()];
  const right = firsts.filter((r) => r.right).length;
  const missed = firsts.filter((r) => !r.right).map((r) => r.item);

  return (
    <div className="home summary">
      <header>
        <span className="eyebrow">Session done</span>
        <h1>{right}/{firsts.length} right first time</h1>
      </header>
      {missed.length > 0 && (
        <section className="card">
          <span className="eyebrow">To review</span>
          <ul className="missed">
            {missed.map((m) => (
              <li key={m.id}><span className="en">{m.en}</span><span className="jp" lang="ja">{m.jp}</span></li>
            ))}
          </ul>
        </section>
      )}
      <div className="actions stack">
        {missed.length > 0 && <button className="primary wide" onClick={() => onRetry(missed)}>Practice these {missed.length} again</button>}
        <button className={missed.length ? "ghost wide" : "primary wide"} onClick={onHome}>Back to start</button>
      </div>
    </div>
  );
}
