// Per-device progress, kept in localStorage. Everything degrades to defaults if storage is unavailable.

export type ItemStat = { seen: number; right: number; last: number };
export type Mode = "translate" | "kana";
export type Settings = { mode: Mode; units: number[]; length: number; kanaRows: string[]; kanaLength: number };

const STATS_KEY = "jp-practice:stats:v1";
const SETTINGS_KEY = "jp-practice:settings:v1";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: progress just isn't saved */
  }
}

export const loadStats = () => read<Record<string, ItemStat>>(STATS_KEY, {});
export const loadSettings = (defaults: Settings) => read<Settings>(SETTINGS_KEY, defaults);
export const saveSettings = (s: Settings) => write(SETTINGS_KEY, s);

export function recordAnswer(id: string, right: boolean) {
  const stats = loadStats();
  const s = stats[id] ?? { seen: 0, right: 0, last: 0 };
  stats[id] = { seen: s.seen + 1, right: s.right + (right ? 1 : 0), last: Date.now() };
  write(STATS_KEY, stats);
}

/** Undo a wrong mark (the "I was right" button). */
export function overrideLast(id: string) {
  const stats = loadStats();
  const s = stats[id];
  if (!s) return;
  stats[id] = { ...s, right: Math.min(s.seen, s.right + 1) };
  write(STATS_KEY, stats);
}

/** Pick n items, favouring unseen ones and ones you often get wrong. */
export function pickWeighted<T extends { id: string }>(items: T[], n: number, stats = loadStats()): T[] {
  const pool = items.map((it) => {
    const s = stats[it.id];
    const weight = !s ? 3 : 1 + 4 * (1 - s.right / s.seen);
    return { it, key: Math.random() ** (1 / weight) };
  });
  return pool.sort((a, b) => b.key - a.key).slice(0, n).map((p) => p.it);
}
