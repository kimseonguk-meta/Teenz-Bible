// ─── Hero state (Slice 4, Dec 28 2026) ──────────────────────────────────────
// One localStorage key for everything Heroes needs:
//   - myHeroId: the companion hero walking with you on Home
//   - challengeDoneByDate: date -> hero id whose challenge was done
//     (one "I did it" pays +10 gems per day, through economy)
//   - bestScores: gameId -> best score ever (stars derive from the score)
// Unlock itself is NOT stored: it derives from real reading records
// (chaptersRead_<book>), so it can never disagree with what was read.
// Sync: rides the userData snapshot as `heroState`, monotonic merge
// (best scores max, challenge days union, latest myHero pick wins).

import { safeParseJSON } from "./safeStorage";
import { toLocalDateKey } from "./utils";
import { HEROES, type Hero } from "@/data/heroes";

export const HERO_STATE_KEY = "teensBibleHeroes";

export interface HeroState {
  version: 1;
  myHeroId: string | null;
  myHeroPickedAt: number;
  challengeDoneByDate: Record<string, string>;
  bestScores: Record<string, number>;
}

export function defaultHeroState(): HeroState {
  return { version: 1, myHeroId: null, myHeroPickedAt: 0, challengeDoneByDate: {}, bestScores: {} };
}

export function getHeroState(): HeroState {
  const raw = safeParseJSON<any>(HERO_STATE_KEY, null);
  if (!raw || typeof raw !== "object") return defaultHeroState();
  return {
    version: 1,
    myHeroId: typeof raw.myHeroId === "string" ? raw.myHeroId : null,
    myHeroPickedAt: typeof raw.myHeroPickedAt === "number" ? raw.myHeroPickedAt : 0,
    challengeDoneByDate:
      raw.challengeDoneByDate && typeof raw.challengeDoneByDate === "object" ? raw.challengeDoneByDate : {},
    bestScores: raw.bestScores && typeof raw.bestScores === "object" ? raw.bestScores : {},
  };
}

export function saveHeroState(state: HeroState, dispatch = true): void {
  try {
    localStorage.setItem(HERO_STATE_KEY, JSON.stringify(state));
  } catch {}
  if (dispatch) window.dispatchEvent(new CustomEvent("teensBibleDataChanged"));
}

// ─── Unlock (derived from reading records) ───────────────────────────────────
export function chaptersReadOf(book: string): number[] {
  const arr = safeParseJSON<number[]>(`chaptersRead_${book}`, []);
  return Array.isArray(arr) ? arr : [];
}

export interface UnlockProgress {
  done: number;
  total: number;
  unlocked: boolean;
  /** Per-chapter read flags, same order as hero.unlockChapters. */
  readFlags: boolean[];
}

export function getUnlockProgress(hero: Hero): UnlockProgress {
  const readFlags = hero.unlockChapters.map((c) => chaptersReadOf(c.book).includes(c.chapter));
  const done = readFlags.filter(Boolean).length;
  return { done, total: hero.unlockChapters.length, unlocked: done === hero.unlockChapters.length, readFlags };
}

export function isHeroUnlocked(hero: Hero): boolean {
  return getUnlockProgress(hero).unlocked;
}

export function unlockedHeroes(): Hero[] {
  return HEROES.filter(isHeroUnlocked);
}

// ─── My hero companion ───────────────────────────────────────────────────────
/** Only an unlocked hero can walk with you. Returns false when locked. */
export function chooseMyHero(heroId: string): boolean {
  const hero = HEROES.find((h) => h.id === heroId);
  if (!hero || !isHeroUnlocked(hero)) return false;
  const state = getHeroState();
  state.myHeroId = heroId;
  state.myHeroPickedAt = Date.now();
  saveHeroState(state);
  return true;
}

/** The companion, or null. A hero who somehow became locked drops off. */
export function getMyHero(): Hero | null {
  const state = getHeroState();
  if (!state.myHeroId) return null;
  const hero = HEROES.find((h) => h.id === state.myHeroId);
  if (!hero || !isHeroUnlocked(hero)) return null;
  return hero;
}

/** Today's challenge rotates through the hero's 4 by day-of-year. */
export function todaysChallenge(hero: Hero, date: Date = new Date()): string {
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86400000);
  return hero.challenges[dayOfYear % hero.challenges.length];
}

export function isChallengeDoneToday(today: string = toLocalDateKey()): boolean {
  return !!getHeroState().challengeDoneByDate[today];
}

export function markChallengeDoneToday(heroId: string, today: string = toLocalDateKey()): void {
  const state = getHeroState();
  // Keep only the last 14 days so the record cannot grow forever.
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 14);
  const cutoffKey = toLocalDateKey(cutoff);
  for (const key of Object.keys(state.challengeDoneByDate)) {
    if (key < cutoffKey) delete state.challengeDoneByDate[key];
  }
  state.challengeDoneByDate[today] = heroId;
  saveHeroState(state);
}

// ─── Mini-game best scores + stars ───────────────────────────────────────────
export function getBestScore(gameId: string): number {
  return getHeroState().bestScores[gameId] || 0;
}

/** Records a finished run. Returns whether it is a new best. */
export function recordGameScore(gameId: string, score: number): boolean {
  const state = getHeroState();
  const prev = state.bestScores[gameId] || 0;
  if (score <= prev) return false;
  state.bestScores[gameId] = score;
  saveHeroState(state);
  return true;
}

export function starsForScore(stars: [number, number, number], score: number, won: boolean): number {
  if (!won) return 0;
  if (score >= stars[2]) return 3;
  if (score >= stars[1]) return 2;
  return 1;
}

/** Gems for a win: score-proportional, about 27–40 (economy caps apply). */
export function gemsForWin(score: number, maxScore: number): number {
  const ratio = maxScore > 0 ? Math.min(1, Math.max(0, score / maxScore)) : 0;
  return Math.round(27 + 13 * ratio);
}

// ─── Sync merge ──────────────────────────────────────────────────────────────
export function mergeHeroState(local: HeroState, remote: any): HeroState {
  if (!remote || typeof remote !== "object") return local;
  const bestScores: Record<string, number> = { ...local.bestScores };
  if (remote.bestScores && typeof remote.bestScores === "object") {
    for (const [gameId, score] of Object.entries(remote.bestScores)) {
      if (typeof score === "number") bestScores[gameId] = Math.max(bestScores[gameId] || 0, score);
    }
  }
  const remotePickedAt = typeof remote.myHeroPickedAt === "number" ? remote.myHeroPickedAt : 0;
  const takeRemoteHero = remotePickedAt > local.myHeroPickedAt && typeof remote.myHeroId === "string";
  return {
    version: 1,
    myHeroId: takeRemoteHero ? remote.myHeroId : local.myHeroId,
    myHeroPickedAt: takeRemoteHero ? remotePickedAt : local.myHeroPickedAt,
    challengeDoneByDate: {
      ...(remote.challengeDoneByDate && typeof remote.challengeDoneByDate === "object"
        ? remote.challengeDoneByDate
        : {}),
      ...local.challengeDoneByDate,
    },
    bestScores,
  };
}
