import { DIFFICULTIES, type Difficulty } from './engine';

export const STORAGE_KEY = 'puzzle-minesweeper-v1';
export interface Records { version: 2; best: Partial<Record<Difficulty, number>>; daily: Record<string, Partial<Record<Difficulty, number>>> }
export interface StoragePort { getItem(key: string): string | null; setItem(key: string, value: string): void }
export const emptyRecords = (): Records => ({ version: 2, best: {}, daily: {} });

function validTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function parseBest(value: unknown): Partial<Record<Difficulty, number>> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const best: Partial<Record<Difficulty, number>> = {};
  for (const [difficulty, time] of Object.entries(value)) {
    if (!Object.hasOwn(DIFFICULTIES, difficulty) || !validTime(time)) return null;
    best[difficulty as Difficulty] = time;
  }
  return best;
}

export function parseRecords(raw: string | null): Records {
  try {
    if (!raw) return emptyRecords();
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return emptyRecords();
    const record = data as Record<string, unknown>;
    if (record.version === 1) {
      const best = parseBest(record.best);
      return best ? { version: 2, best, daily: {} } : emptyRecords();
    }
    if (record.version !== 2) return emptyRecords();
    const best = parseBest(record.best);
    if (!best || !record.daily || typeof record.daily !== 'object' || Array.isArray(record.daily)) return emptyRecords();
    const daily: Records['daily'] = {};
    for (const [date, value] of Object.entries(record.daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return emptyRecords();
      const times = parseBest(value);
      if (!times) return emptyRecords();
      daily[date] = times;
    }
    return { version: 2, best, daily };
  } catch { return emptyRecords(); }
}

export function loadRecords(storage: StoragePort | null): { records: Records; available: boolean } {
  try { return { records: parseRecords(storage?.getItem(STORAGE_KEY) ?? null), available: storage !== null }; }
  catch { return { records: emptyRecords(), available: false }; }
}

export function saveRecords(storage: StoragePort | null, records: Records): boolean {
  try {
    if (!storage) return false;
    storage.setItem(STORAGE_KEY, JSON.stringify(records));
    return true;
  } catch { return false; }
}

export function recordBest(records: Records, difficulty: Difficulty, elapsedMs: number): Records {
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0) return records;
  const previous = records.best[difficulty];
  if (previous !== undefined && previous <= elapsedMs) return records;
  return { ...records, best: { ...records.best, [difficulty]: elapsedMs } };
}

export function recordDailyBest(records: Records, difficulty: Difficulty, date: string, elapsedMs: number): Records {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isSafeInteger(elapsedMs) || elapsedMs < 0) return records;
  const previous = records.daily[date]?.[difficulty];
  if (previous !== undefined && previous <= elapsedMs) return records;
  return { ...records, daily: { ...records.daily, [date]: { ...records.daily[date], [difficulty]: elapsedMs } } };
}
