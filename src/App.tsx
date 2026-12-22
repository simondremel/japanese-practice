import { useMemo, useState } from "react";
import { SENTENCES, UNITS, unitId, type Sentence } from "./data";
import { BASIC_ROWS, KANA, KANA_ROWS, type KanaItem } from "./lib/hiragana";
import { loadSettings, loadStats, pickWeighted, saveSettings, type Mode, type Settings } from "./lib/store";
import HiraganaMode from "./modes/HiraganaMode";
import TranslateMode from "./modes/TranslateMode";

/** What the summary screen needs from either mode. */
type Outcome = { id: string; prompt: string; solution: string; right: boolean };

type Screen =
  | { name: "home" }
  | { name: "translate"; items: Sentence[] }
  | { name: "kana"; items: KanaItem[] }
  | { name: "summary"; mode: Mode; results: Outcome[] };

const DEFAULTS: Settings = { mode: "translate", units: UNITS.map(unitId), length: 10, kanaRows: BASIC_ROWS, kanaLength: 20 };

const MODES: { id: Mode; label: string }[] = [
  { id: "translate", label: "Sentences" },
  { id: "kana", label: "Hiragana" },
];

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [settings, setSettings] = useState(() => {
    const s = loadSettings(DEFAULTS);
    const units = s.units.filter((id) => UNITS.some((u) => unitId(u) === id));
    const kanaRows = s.kanaRows.filter((id) => KANA_ROWS.some((r) => r.id === id));
    return { ...s, units: units.length ? units : DEFAULTS.units, kanaRows: kanaRows.length ? kanaRows : DEFAULTS.kanaRows };
  });

  const update = (s: Settings) => {
    setSettings(s);
    saveSettings(s);
  };

  const start = (mode: Mode, ids?: string[]) => {
    if (mode === "translate") {
      const pool = ids ? SENTENCES.filter((s) => ids.includes(s.id)) : SENTENCES.filter((s) => settings.units.includes(s.unit));
      setScreen({ name: "translate", items: ids ? pool : pickWeighted(pool, settings.length) });
    } else {
      const pool = ids ? KANA.filter((k) => ids.includes(k.id)) : KANA.filter((k) => settings.kanaRows.includes(k.row));
      setScreen({ name: "kana", items: ids ? pool : pickWeighted(pool, settings.kanaLength) });
    }
  };

  const home = () => setScreen({ name: "home" });

  if (screen.name === "translate")
    return (
      <TranslateMode
        key={screen.items.map((i) => i.id).join()}
        items={screen.items}
        onDone={(rs) =>
          setScreen({ name: "summary", mode: "translate", results: rs.map((r) => ({ id: r.item.id, prompt: r.item.en, solution: r.item.jp, right: r.right })) })
        }
        onQuit={home}
      />
    );
  if (screen.name === "kana")
    return (
      <HiraganaMode
        key={screen.items.map((i) => i.id).join()}
        items={screen.items}
        onDone={(rs) =>
          setScreen({ name: "summary", mode: "kana", results: rs.map((r) => ({ id: r.item.id, prompt: r.item.romaji, solution: r.item.kana, right: r.right })) })
        }
        onQuit={home}
      />
    );
  if (screen.name === "summary")
    return <Summary mode={screen.mode} results={screen.results} onHome={home} onRetry={(ids) => start(screen.mode, ids)} />;
  return <Home settings={settings} onChange={update} onStart={() => start(settings.mode)} />;
}

function Home({ settings, onChange, onStart }: { settings: Settings; onChange: (s: Settings) => void; onStart: () => void }) {
  const stats = useMemo(loadStats, []);
  const kana = settings.mode === "kana";
  const pool: { id: string }[] = kana
    ? KANA.filter((k) => settings.kanaRows.includes(k.row))
    : SENTENCES.filter((s) => settings.units.includes(s.unit));
  const seen = pool.filter((s) => stats[s.id]);
  const acc = seen.length
    ? Math.round((100 * seen.reduce((a, s) => a + stats[s.id].right, 0)) / seen.reduce((a, s) => a + stats[s.id].seen, 0))
    : null;
  const length = kana ? settings.kanaLength : settings.length;
  const noun = kana ? "characters" : "sentences";

  return (
    <div className="home">
      <header>
        <h1><span lang="ja">日本語</span> practice</h1>
      </header>

      <div className="tabs" role="tablist" aria-label="Mode">
        {MODES.map((m) => (
          <button key={m.id} role="tab" aria-selected={settings.mode === m.id} className={settings.mode === m.id ? "on" : ""} onClick={() => onChange({ ...settings, mode: m.id })}>
            {m.label}
          </button>
        ))}
      </div>

      {kana ? <KanaPicker settings={settings} onChange={onChange} /> : <UnitPicker settings={settings} onChange={onChange} />}

      <section className="card">
        <span className="eyebrow">Session length</span>
        <div className="seg" role="radiogroup" aria-label="Session length">
          {(kana ? [10, 20, 50] : [5, 10, 20]).map((n) => (
            <button
              key={n}
              role="radio"
              aria-checked={length === n}
              className={length === n ? "on" : ""}
              onClick={() => onChange(kana ? { ...settings, kanaLength: n } : { ...settings, length: n })}
            >
              {n}
            </button>
          ))}
        </div>
      </section>

      <button className="primary wide start" onClick={onStart}>
        Start · {Math.min(length, pool.length)} {noun}
      </button>

      <p className="meta">
        {pool.length} {noun} selected · {seen.length} practiced{acc !== null ? ` · ${acc}% right` : ""}
      </p>
    </div>
  );
}

function UnitPicker({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  const toggle = (id: number) => {
    const has = settings.units.includes(id);
    const units = has ? settings.units.filter((x) => x !== id) : [...settings.units, id];
    if (units.length) onChange({ ...settings, units });
  };
  const all = settings.units.length === UNITS.length;

  return (
    <section className="card">
      <div className="cardhead">
        <span className="eyebrow">Units</span>
        <button className="link" onClick={() => onChange({ ...settings, units: all ? [unitId(UNITS[UNITS.length - 1])] : UNITS.map(unitId) })}>
          {all ? "Latest only" : "Select all"}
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
  );
}

function KanaPicker({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  const toggle = (id: string) => {
    const has = settings.kanaRows.includes(id);
    const kanaRows = has ? settings.kanaRows.filter((x) => x !== id) : [...settings.kanaRows, id];
    if (kanaRows.length) onChange({ ...settings, kanaRows });
  };
  const all = settings.kanaRows.length === KANA_ROWS.length;
  const groups = ["Basic", "Dakuten", "Combos"] as const;

  return (
    <section className="card">
      <div className="cardhead">
        <span className="eyebrow">Rows</span>
        <button className="link" onClick={() => onChange({ ...settings, kanaRows: all ? BASIC_ROWS : KANA_ROWS.map((r) => r.id) })}>
          {all ? "Basic only" : "Select all"}
        </button>
      </div>
      {groups.map((g) => (
        <div key={g} className="kgroup">
          <span className="ghead">{g === "Dakuten" ? "Dakuten ゛゜" : g === "Combos" ? "Combinations ゃゅょ" : "Basic"}</span>
          <div className="krows">
            {KANA_ROWS.filter((r) => r.group === g).map((r) => {
              const on = settings.kanaRows.includes(r.id);
              return (
                <button key={r.id} className={`krow ${on ? "on" : ""}`} aria-pressed={on} onClick={() => toggle(r.id)} title={r.kana.join(" ")}>
                  <b lang="ja">{r.label}</b>
                  <span lang="ja">{g === "Combos" ? `${r.kana.length}` : r.kana.join("")}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}

function Summary({ mode, results, onHome, onRetry }: { mode: Mode; results: Outcome[]; onHome: () => void; onRetry: (ids: string[]) => void }) {
  // Score on first attempts only; repeats at the end are practice.
  const first = new Map<string, Outcome>();
  results.forEach((r) => { if (!first.has(r.id)) first.set(r.id, r); });
  const firsts = [...first.values()];
  const right = firsts.filter((r) => r.right).length;
  const missed = firsts.filter((r) => !r.right);

  return (
    <div className="home summary">
      <header>
        <span className="eyebrow">Session done</span>
        <h1>{right}/{firsts.length} right first time</h1>
      </header>
      {missed.length > 0 && (
        <section className="card">
          <span className="eyebrow">To review</span>
          <ul className={mode === "kana" ? "missed kana" : "missed"}>
            {missed.map((m) => (
              <li key={m.id}><span className="en">{m.prompt}</span><span className="jp" lang="ja">{m.solution}</span></li>
            ))}
          </ul>
        </section>
      )}
      <div className="actions stack">
        {missed.length > 0 && <button className="primary wide" onClick={() => onRetry(missed.map((m) => m.id))}>Practice these {missed.length} again</button>}
        <button className={missed.length ? "ghost wide" : "primary wide"} onClick={onHome}>Back to start</button>
      </div>
    </div>
  );
}
