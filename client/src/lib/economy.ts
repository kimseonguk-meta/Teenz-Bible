// ─── Unified gem economy (Slice 1, Dec 28 2026) ─────────────────────────────
// One currency: gems. XP/level stays as display-only progression.
// Rules (decided Dec 28, applied as-is):
//   - Daily gem cap: 300/day across all earning paths.
//   - Streak milestones are EXEMPT from the cap: 7 days +30, 30 days +100,
//     each paid once ever.
//   - Mini-games (not in the app yet): at most 40 gems/day total from games,
//     and each game pays at most once per day. Logic + schema ready here so
//     Slice 5 games plug straight in.
//   - Streak shield: 20 gems, buy at most once per week, held shields
//     auto-cover a single missed reading day.
//   - Quest rewards pay gems (Slice 2 home quests claim through here),
//     once per quest per day, inside the daily cap.
//
// All state lives in one localStorage key so it can sync as one unit.
// Existing users keep their gem balance (teensBible.gems is untouched as the
// balance store) and their streak (chapterReadDates is untouched); this
// module only ADDS bookkeeping keys, so migration is additive and safe.

import { safeParseJSON } from "./safeStorage";
import { toLocalDateKey } from "./utils";

export const DAILY_GEM_CAP = 300;
export const MINIGAME_DAILY_GEM_CAP = 40;
export const STREAK_MILESTONES = [
  { day: 7, gems: 30, emoji: "⭐" },
  { day: 30, gems: 100, emoji: "👑" },
] as const;
export const STREAK_SHIELD_PRICE = 20;

export const ECONOMY_KEY = "teensBibleEconomy";
const READ_DATES_KEY = "chapterReadDates";

export interface EconomyState {
  version: 1;
  daily: {
    date: string; // YYYY-MM-DD local
    earned: number; // gems earned today that count toward DAILY_GEM_CAP
    minigameEarned: number; // subset of earned, from mini-games
    minigamePaidGames: string[]; // game ids already paid today
    questClaims: string[]; // quest ids already claimed today
  };
  /** Streak milestone days already paid (7 / 30). Union-merged on sync. */
  streakMilestonesAwarded: number[];
  /** Books whose finish-a-book bonus was already paid. Union-merged. */
  bookBonusesAwarded: string[];
  shield: {
    count: number;
    /** ISO week key of last purchase, e.g. "2026-W52". One buy per week. */
    lastPurchaseWeek: string;
    /** Missed dates a shield covered. Union-merged; counts as read days. */
    coveredDates: string[];
  };
}

function freshDaily(date: string): EconomyState["daily"] {
  return { date, earned: 0, minigameEarned: 0, minigamePaidGames: [], questClaims: [] };
}

export function defaultEconomy(today: string = toLocalDateKey()): EconomyState {
  return {
    version: 1,
    daily: freshDaily(today),
    streakMilestonesAwarded: [],
    bookBonusesAwarded: [],
    shield: { count: 0, lastPurchaseWeek: "", coveredDates: [] },
  };
}

/** Read economy state, resetting the daily ledger when the day rolled over. */
export function getEconomy(today: string = toLocalDateKey()): EconomyState {
  const raw = safeParseJSON<any>(ECONOMY_KEY, null);
  const base = defaultEconomy(today);
  if (!raw || typeof raw !== "object") return base;
  const state: EconomyState = {
    version: 1,
    daily:
      raw.daily && raw.daily.date === today
        ? {
            date: today,
            earned: Math.max(0, raw.daily.earned || 0),
            minigameEarned: Math.max(0, raw.daily.minigameEarned || 0),
            minigamePaidGames: Array.isArray(raw.daily.minigamePaidGames) ? raw.daily.minigamePaidGames : [],
            questClaims: Array.isArray(raw.daily.questClaims) ? raw.daily.questClaims : [],
          }
        : freshDaily(today),
    streakMilestonesAwarded: Array.isArray(raw.streakMilestonesAwarded) ? raw.streakMilestonesAwarded : [],
    bookBonusesAwarded: Array.isArray(raw.bookBonusesAwarded) ? raw.bookBonusesAwarded : [],
    shield: {
      count: Math.max(0, raw.shield?.count || 0),
      lastPurchaseWeek: typeof raw.shield?.lastPurchaseWeek === "string" ? raw.shield.lastPurchaseWeek : "",
      coveredDates: Array.isArray(raw.shield?.coveredDates) ? raw.shield.coveredDates : [],
    },
  };
  return state;
}

export function saveEconomy(state: EconomyState): void {
  try {
    localStorage.setItem(ECONOMY_KEY, JSON.stringify(state));
  } catch {}
}

export function getGemBalance(): number {
  const data = safeParseJSON<any>("teensBible", {});
  return Math.max(0, data?.gems || 0);
}

function setGemBalance(balance: number): void {
  const data = safeParseJSON<any>("teensBible", {});
  data.gems = balance;
  try {
    localStorage.setItem("teensBible", JSON.stringify(data));
  } catch {}
  window.dispatchEvent(new CustomEvent("gems-changed", { detail: balance }));
  // Canonical local-mutation signal: touches the sync recency clock and
  // schedules an upload (see firebaseSync.ts).
  window.dispatchEvent(new CustomEvent("teensBibleDataChanged"));
}

export type GemSource =
  | "reading"
  | "quiz"
  | "video"
  | "book-complete"
  | "daily-login"
  | "streak-milestone"
  | "quest"
  | "minigame"
  | "general";

export interface AwardResult {
  /** Gems actually paid (may be less than requested when a cap applies). */
  awarded: number;
  /** True when a cap (daily 300 / minigame 40 / once-per-day) reduced the pay. */
  capped: boolean;
  balance: number;
}

/**
 * The single gate every gem-earning path goes through.
 * - streak-milestone: exempt from the daily cap.
 * - minigame: needs opts.gameId; pays once per game per day, max 40/day
 *   from games, still inside the overall 300/day cap.
 * - everything else: inside the 300/day cap.
 */
export function awardGems(
  amount: number,
  source: GemSource,
  opts: { gameId?: string; today?: string } = {},
): AwardResult {
  const today = opts.today ?? toLocalDateKey();
  const balance = getGemBalance();
  if (!Number.isFinite(amount) || amount <= 0) {
    return { awarded: 0, capped: false, balance };
  }
  const eco = getEconomy(today);

  let allowed = amount;
  if (source === "minigame") {
    if (!opts.gameId || eco.daily.minigamePaidGames.includes(opts.gameId)) {
      return { awarded: 0, capped: true, balance };
    }
    allowed = Math.min(
      amount,
      MINIGAME_DAILY_GEM_CAP - eco.daily.minigameEarned,
      DAILY_GEM_CAP - eco.daily.earned,
    );
  } else if (source !== "streak-milestone") {
    allowed = Math.min(amount, DAILY_GEM_CAP - eco.daily.earned);
  }
  allowed = Math.max(0, Math.floor(allowed));

  if (source === "minigame" && opts.gameId) {
    // Mark the game as paid for today even when the cap paid 0, so a capped
    // win cannot be re-farmed later the same day.
    eco.daily.minigamePaidGames.push(opts.gameId);
    eco.daily.minigameEarned += allowed;
  }
  if (source !== "streak-milestone") {
    eco.daily.earned += allowed;
  }
  saveEconomy(eco);

  const newBalance = balance + allowed;
  if (allowed > 0) setGemBalance(newBalance);
  else window.dispatchEvent(new CustomEvent("teensBibleDataChanged"));
  return { awarded: allowed, capped: allowed < amount, balance: newBalance };
}

/** Quest reward (Slice 2): gems, once per quest per day, inside the cap. */
export function claimQuestReward(
  questId: string,
  amount: number,
  today: string = toLocalDateKey(),
): AwardResult & { alreadyClaimed: boolean } {
  const eco = getEconomy(today);
  if (eco.daily.questClaims.includes(questId)) {
    return { awarded: 0, capped: true, balance: getGemBalance(), alreadyClaimed: true };
  }
  eco.daily.questClaims.push(questId);
  saveEconomy(eco);
  const result = awardGems(amount, "quest", { today });
  return { ...result, alreadyClaimed: false };
}

/**
 * Pay any streak milestone the current reading streak has reached.
 * Each milestone pays once ever (guard list), exempt from the daily cap.
 * `legacyAwarded` lets the old DailyBonus awarded-list (3/7/14/30 at the old
 * amounts) suppress re-paying 7/30 to users who already received them.
 */
export function claimStreakMilestones(
  readingStreak: number,
  legacyAwarded: number[] = [],
  today: string = toLocalDateKey(),
): { gems: number; milestoneDay?: number } {
  const eco = getEconomy(today);
  const awarded = new Set([...eco.streakMilestonesAwarded, ...legacyAwarded]);
  let gems = 0;
  let milestoneDay: number | undefined;
  for (const m of STREAK_MILESTONES) {
    if (readingStreak >= m.day && !awarded.has(m.day)) {
      const result = awardGems(m.gems, "streak-milestone", { today });
      gems += result.awarded;
      milestoneDay = m.day;
      awarded.add(m.day);
    }
  }
  if (gems > 0 || awarded.size !== eco.streakMilestonesAwarded.length) {
    const fresh = getEconomy(today);
    fresh.streakMilestonesAwarded = Array.from(awarded).filter((d) =>
      STREAK_MILESTONES.some((m) => m.day === d),
    );
    saveEconomy(fresh);
  }
  return { gems, milestoneDay };
}

/** Finish-a-book bonus: +20 gems, once per book ever, inside the daily cap. */
export function claimBookCompleteBonus(
  book: string,
  today: string = toLocalDateKey(),
): AwardResult & { alreadyAwarded: boolean } {
  const eco = getEconomy(today);
  if (eco.bookBonusesAwarded.includes(book)) {
    return { awarded: 0, capped: false, balance: getGemBalance(), alreadyAwarded: true };
  }
  eco.bookBonusesAwarded.push(book);
  saveEconomy(eco);
  const result = awardGems(20, "book-complete", { today });
  return { ...result, alreadyAwarded: false };
}

// ─── Streak shield ───────────────────────────────────────────────────────────

/** ISO-8601 week key in local time, e.g. "2026-W52". */
export function isoWeekKey(date: Date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  // Shift to the Thursday of this week (ISO week-year rule).
  const dayNum = (d.getDay() + 6) % 7; // Mon=0 … Sun=6
  d.setDate(d.getDate() - dayNum + 3);
  const weekYear = d.getFullYear();
  const firstThursday = new Date(weekYear, 0, 4);
  const firstDayNum = (firstThursday.getDay() + 6) % 7;
  firstThursday.setDate(firstThursday.getDate() - firstDayNum + 3);
  const week = 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
  return `${weekYear}-W${String(week).padStart(2, "0")}`;
}

export interface ShieldState {
  count: number;
  canBuyThisWeek: boolean;
  price: number;
}

export function getShieldState(now: Date = new Date()): ShieldState {
  const eco = getEconomy(toLocalDateKey(now));
  return {
    count: eco.shield.count,
    canBuyThisWeek: eco.shield.lastPurchaseWeek !== isoWeekKey(now),
    price: STREAK_SHIELD_PRICE,
  };
}

export function buyStreakShield(
  now: Date = new Date(),
): { success: boolean; message: string; count: number; balance: number } {
  const today = toLocalDateKey(now);
  const eco = getEconomy(today);
  const week = isoWeekKey(now);
  if (eco.shield.lastPurchaseWeek === week) {
    return { success: false, message: "You already bought a shield this week.", count: eco.shield.count, balance: getGemBalance() };
  }
  const balance = getGemBalance();
  if (balance < STREAK_SHIELD_PRICE) {
    return { success: false, message: "Not enough gems!", count: eco.shield.count, balance };
  }
  eco.shield.count += 1;
  eco.shield.lastPurchaseWeek = week;
  saveEconomy(eco);
  setGemBalance(balance - STREAK_SHIELD_PRICE);
  window.dispatchEvent(new CustomEvent("teensBibleCriticalSync"));
  return {
    success: true,
    message: "Streak Shield ready! It covers one missed day.",
    count: eco.shield.count,
    balance: balance - STREAK_SHIELD_PRICE,
  };
}

function shiftDateKey(key: string, deltaDays: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  date.setDate(date.getDate() + deltaDays);
  return toLocalDateKey(date);
}

/**
 * Auto-cover: if exactly one day was missed (yesterday) and the streak was
 * alive the day before, consume one held shield and mark yesterday covered.
 * A gap of 2+ missed days does NOT consume a shield — one shield cannot
 * save that streak, so wasting it would only punish the user.
 * Returns the covered date, or null when nothing was covered.
 */
export function reconcileStreakShield(today: string = toLocalDateKey()): string | null {
  const eco = getEconomy(today);
  if (eco.shield.count <= 0) return null;
  const readDates = new Set(safeParseJSON<string[]>(READ_DATES_KEY, []));
  for (const covered of eco.shield.coveredDates) readDates.add(covered);
  const yesterday = shiftDateKey(today, -1);
  const dayBefore = shiftDateKey(today, -2);
  if (readDates.has(yesterday)) return null; // no missed day
  if (!readDates.has(dayBefore)) return null; // streak already broken / none
  eco.shield.count -= 1;
  eco.shield.coveredDates = Array.from(new Set([...eco.shield.coveredDates, yesterday])).sort();
  saveEconomy(eco);
  window.dispatchEvent(new CustomEvent("streak-changed"));
  window.dispatchEvent(new CustomEvent("teensBibleDataChanged"));
  return yesterday;
}

/** Covered dates count as read days for the streak display. */
export function getShieldCoveredDates(): string[] {
  return getEconomy().shield.coveredDates;
}

// ─── Sync merge ──────────────────────────────────────────────────────────────
// Monotonic parts (milestones, book bonuses, covered dates, same-day claim
// lists and counters) union/max-merge unconditionally — merging can only
// add. Non-monotonic parts (shield count, last purchase week) follow the
// recency guard from firebaseSync: only a remote snapshot collected after
// our last local mutation may overwrite them.
export function mergeEconomy(
  local: EconomyState,
  remote: any,
  remoteIsNewer: boolean,
  today: string = toLocalDateKey(),
): EconomyState {
  if (!remote || typeof remote !== "object") return local;
  const merged: EconomyState = {
    version: 1,
    daily: { ...local.daily },
    streakMilestonesAwarded: Array.from(
      new Set([...local.streakMilestonesAwarded, ...(Array.isArray(remote.streakMilestonesAwarded) ? remote.streakMilestonesAwarded : [])]),
    ),
    bookBonusesAwarded: Array.from(
      new Set([...local.bookBonusesAwarded, ...(Array.isArray(remote.bookBonusesAwarded) ? remote.bookBonusesAwarded : [])]),
    ),
    shield: {
      count: local.shield.count,
      lastPurchaseWeek: local.shield.lastPurchaseWeek,
      coveredDates: Array.from(
        new Set([...local.shield.coveredDates, ...(Array.isArray(remote.shield?.coveredDates) ? remote.shield.coveredDates : [])]),
      ).sort(),
    },
  };
  if (remote.daily && remote.daily.date === today && local.daily.date === today) {
    merged.daily.earned = Math.max(local.daily.earned, remote.daily.earned || 0);
    merged.daily.minigameEarned = Math.max(local.daily.minigameEarned, remote.daily.minigameEarned || 0);
    merged.daily.minigamePaidGames = Array.from(
      new Set([...local.daily.minigamePaidGames, ...(Array.isArray(remote.daily.minigamePaidGames) ? remote.daily.minigamePaidGames : [])]),
    );
    merged.daily.questClaims = Array.from(
      new Set([...local.daily.questClaims, ...(Array.isArray(remote.daily.questClaims) ? remote.daily.questClaims : [])]),
    );
  }
  if (remoteIsNewer && remote.shield) {
    if (typeof remote.shield.count === "number") merged.shield.count = Math.max(0, remote.shield.count);
    if (typeof remote.shield.lastPurchaseWeek === "string") {
      merged.shield.lastPurchaseWeek =
        remote.shield.lastPurchaseWeek > local.shield.lastPurchaseWeek
          ? remote.shield.lastPurchaseWeek
          : local.shield.lastPurchaseWeek;
    }
  }
  return merged;
}
