export const DIFFICULTIES = {
  easy: { label: '入门', size: 8, mines: 10 },
  normal: { label: '标准', size: 10, mines: 16 },
  hard: { label: '挑战', size: 12, mines: 24 },
} as const;

export type Difficulty = keyof typeof DIFFICULTIES;
export type Status = 'ready' | 'playing' | 'won' | 'lost';
export type Random = () => number;
export interface Cell { mine: boolean; adjacent: number; revealed: boolean; flagged: boolean }
export interface Game {
  difficulty: Difficulty;
  size: number;
  mineCount: number;
  status: Status;
  minesPlaced: boolean;
  startIndex: number | null;
  cells: Cell[];
  exploded: number | null;
}

export function createGame(difficulty: Difficulty = 'easy'): Game {
  const { size, mines } = DIFFICULTIES[difficulty];
  return {
    difficulty, size, mineCount: mines, status: 'ready', minesPlaced: false, startIndex: null, exploded: null,
    cells: Array.from({ length: size * size }, () => ({ mine: false, adjacent: 0, revealed: false, flagged: false })),
  };
}

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Daily boards are fixed by UTC+8 date and difficulty, with a fixed center start. */
export function createDailyGame(difficulty: Difficulty, date: string): Game {
  const game = createGame(difficulty);
  const start = Math.floor(game.size / 2) * game.size + Math.floor(game.size / 2);
  plant(game, start, seededRandom(hashSeed(`minesweeper:${date}:${difficulty}`)));
  game.minesPlaced = true;
  game.startIndex = start;
  return game;
}

export function neighbors(index: number, size: number): number[] {
  const row = Math.floor(index / size), col = index % size;
  const result: number[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const r = row + dy, c = col + dx;
    if ((dx || dy) && r >= 0 && r < size && c >= 0 && c < size) result.push(r * size + c);
  }
  return result;
}

const valid = (game: Game, index: number) => Number.isInteger(index) && index >= 0 && index < game.cells.length;
const terminal = (game: Game) => game.status === 'won' || game.status === 'lost';
const copy = (game: Game): Game => ({ ...game, cells: game.cells.map(cell => ({ ...cell })) });

/** Partial Fisher–Yates: a finite number of draws, even for a constant RNG. */
function plant(game: Game, first: number, random: Random): void {
  const safe = new Set([first, ...neighbors(first, game.size)]);
  const candidates = game.cells.map((_, index) => index).filter(index => !safe.has(index));
  if (candidates.length < game.mineCount) throw new Error('Safe area leaves insufficient mine positions');
  for (let i = 0; i < game.mineCount; i++) {
    const value = random();
    const fraction = Number.isFinite(value) ? Math.min(1 - Number.EPSILON, Math.max(0, value)) : 0;
    const j = i + Math.floor(fraction * (candidates.length - i));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    game.cells[candidates[i]].mine = true;
  }
  game.cells.forEach((cell, index) => {
    cell.adjacent = neighbors(index, game.size).filter(near => game.cells[near].mine).length;
  });
}

export function toggleFlag(game: Game, index: number): Game {
  if (!valid(game, index) || terminal(game) || game.cells[index].revealed) return game;
  const next = copy(game);
  next.cells[index].flagged = !next.cells[index].flagged;
  return next;
}

export function reveal(game: Game, index: number, random: Random = Math.random): Game {
  if (!valid(game, index) || terminal(game) || game.cells[index].flagged || game.cells[index].revealed) return game;
  if (game.status === 'ready' && game.startIndex !== null && index !== game.startIndex) return game;
  const next = copy(game);
  if (next.status === 'ready') {
    if (!next.minesPlaced) { plant(next, index, random); next.minesPlaced = true; }
    next.status = 'playing';
  }
  if (next.cells[index].mine) {
    next.cells[index].revealed = true;
    next.exploded = index;
    next.status = 'lost';
    return next;
  }
  // Mark when enqueuing: each cell is visited at most once; flags remain intact.
  const queue = [index];
  next.cells[index].revealed = true;
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (next.cells[current].adjacent !== 0) continue;
    for (const near of neighbors(current, next.size)) {
      const cell = next.cells[near];
      if (cell.mine || cell.flagged || cell.revealed) continue;
      cell.revealed = true;
      queue.push(near);
    }
  }
  if (next.cells.every(cell => cell.mine || cell.revealed)) next.status = 'won';
  return next;
}

export const flagCount = (game: Game) => game.cells.filter(cell => cell.flagged).length;
export const revealedCount = (game: Game) => game.cells.filter(cell => cell.revealed && !cell.mine).length;
