// ─── Home state + daily quests (Slice 2, Dec 28 2026) ──────────────────────
// One localStorage key for everything the renewed Home needs:
//   - lastCompleted: last chapter actually finished (Keep Reading target)
//   - collectedMemes: meme filenames the user has reacted to (Collected n/88)
//   - amenByDate: which Amen moments were done, per local date (Amen x3)
// Quest progress is NOT stored here — it is derived from real records
// (chapterReadDates, quizHistory, amenByDate, today's meme reaction), so
// progress can never disagree with what the user actually did. Rewards are
// claimed through economy.claimQuestReward (once per quest per day,
// inside the 300/day cap) when Home observes a quest complete.
//
// Sync: this state rides the userData snapshot as `homeState` and merges
// monotonically (union of collections, latest lastCompleted wins), so a
// device switch does not lose it. No public/shared nodes are involved —
// Amen counts are personal, not server-aggregated.

import { safeParseJSON } from "./safeStorage";
import { toLocalDateKey } from "./utils";

export const HOME_STATE_KEY = "teensBibleHome";

export interface LastCompleted {
  book: string;
  chapter: number;
  at: number; // epoch ms
}

export interface HomeState {
  version: 1;
  lastCompleted: LastCompleted | null;
  collectedMemes: string[];
  /** date key -> amen target ids done that day */
  amenByDate: Record<string, string[]>;
}

export function defaultHomeState(): HomeState {
  return { version: 1, lastCompleted: null, collectedMemes: [], amenByDate: {} };
}

export function getHomeState(): HomeState {
  const raw = safeParseJSON<any>(HOME_STATE_KEY, null);
  if (!raw || typeof raw !== "object") return defaultHomeState();
  return {
    version: 1,
    lastCompleted:
      raw.lastCompleted && typeof raw.lastCompleted.book === "string" && raw.lastCompleted.chapter > 0
        ? { book: raw.lastCompleted.book, chapter: raw.lastCompleted.chapter, at: raw.lastCompleted.at || 0 }
        : null,
    collectedMemes: Array.isArray(raw.collectedMemes) ? raw.collectedMemes.filter((x: any) => typeof x === "string") : [],
    amenByDate: raw.amenByDate && typeof raw.amenByDate === "object" ? raw.amenByDate : {},
  };
}

export function saveHomeState(state: HomeState, dispatch = true): void {
  try {
    localStorage.setItem(HOME_STATE_KEY, JSON.stringify(state));
  } catch {}
  // Sync-merge writes pass dispatch=false: applying a remote snapshot is
  // not a local mutation and must not touch the sync recency clock.
  if (dispatch) window.dispatchEvent(new CustomEvent("teensBibleDataChanged"));
}

/** Called from GameContext.markChapterRead — the reader's finish signal. */
export function recordChapterCompleted(book: string, chapter: number): void {
  const state = getHomeState();
  state.lastCompleted = { book, chapter, at: Date.now() };
  saveHomeState(state);
}

/**
 * Keep Reading target. First user (nothing finished, nothing opened):
 * Genesis 1 with "Start Reading". Existing user: the last finished
 * chapter (falling back to the last opened chapter for users from before
 * this record existed) with "Continue Reading".
 */
export function getKeepReadingTarget(): { book: string; chapter: number; isFirst: boolean } {
  const state = getHomeState();
  if (state.lastCompleted) {
    return { book: state.lastCompleted.book, chapter: state.lastCompleted.chapter, isFirst: false };
  }
  const lastBook = localStorage.getItem("lastReadBook");
  const lastChapter = parseInt(localStorage.getItem("lastReadChapter") || "0") || 0;
  if (lastBook && lastChapter > 0) {
    return { book: lastBook, chapter: lastChapter, isFirst: false };
  }
  // Any chapter ever finished counts as an existing user even without a
  // recorded position.
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith("chaptersRead_")) {
      const arr = safeParseJSON<number[]>(key, []);
      if (arr.length > 0) {
        return { book: key.replace("chaptersRead_", ""), chapter: Math.max(...arr), isFirst: false };
      }
    }
  }
  return { book: "Genesis", chapter: 1, isFirst: true };
}

// ─── Amen moments ────────────────────────────────────────────────────────────
// Three personal prayer moments a day. Self-reported by design (the app
// cannot know a prayer happened) — same honesty model as the hero
// challenge "I did it". No server aggregation, nothing public.
export const AMEN_TARGETS = [
  { id: "verse", label: "Amen to today's verse", emoji: "🙏" },
  { id: "thanks", label: "Thank God for today", emoji: "💛" },
  { id: "friend", label: "Pray for a friend", emoji: "🤲" },
] as const;

export function getAmenDoneToday(today: string = toLocalDateKey()): string[] {
  const state = getHomeState();
  const done = state.amenByDate[today];
  return Array.isArray(done) ? done : [];
}

/** Toggle one Amen moment for today. Returns the new done list. */
export function toggleAmenToday(targetId: string, today: string = toLocalDateKey()): string[] {
  const state = getHomeState();
  const done = new Set(Array.isArray(state.amenByDate[today]) ? state.amenByDate[today] : []);
  if (done.has(targetId)) done.delete(targetId);
  else done.add(targetId);
  // Keep only the last 14 days so the record cannot grow forever.
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 14);
  const cutoffKey = toLocalDateKey(cutoff);
  for (const key of Object.keys(state.amenByDate)) {
    if (key < cutoffKey) delete state.amenByDate[key];
  }
  state.amenByDate[today] = Array.from(done);
  saveHomeState(state);
  return state.amenByDate[today];
}

// ─── Meme collection ─────────────────────────────────────────────────────────
export function collectMeme(filename: string): string[] {
  const state = getHomeState();
  if (!state.collectedMemes.includes(filename)) {
    state.collectedMemes.push(filename);
    saveHomeState(state);
  }
  return state.collectedMemes;
}

// ─── Daily quests ────────────────────────────────────────────────────────────
// Four quests. Hero Meet-Up is replaced by Meme React until the Heroes
// tab exists (Slice 4): the meme is today's daily fun hook and already
// has a real action behind it. Rewards are gems, scaled to the existing
// store prices (shield 20, frames 65-95, pets 120-220): a full quest day
// pays 45, so quests move the economy without inflating it.
export interface QuestDef {
  id: string;
  title: string;
  hint: string;
  emoji: string;
  gems: number;
  goal: number;
}

export const DAILY_QUESTS: QuestDef[] = [
  { id: "daily-bread", title: "Daily Bread", hint: "Read 1 chapter", emoji: "📖", gems: 15, goal: 1 },
  { id: "amen-x3", title: "Amen ×3", hint: "Say Amen 3 times", emoji: "🙏", gems: 10, goal: 3 },
  { id: "quiz-whiz", title: "Quiz Whiz", hint: "Finish 1 quiz", emoji: "🧠", gems: 15, goal: 1 },
  { id: "meme-react", title: "Meme React", hint: "React to today's meme", emoji: "😂", gems: 5, goal: 1 },
];

/** Progress derived from real records only. */
export function getQuestProgress(today: string = toLocalDateKey()): Record<string, number> {
  const readDates = safeParseJSON<string[]>("chapterReadDates", []);
  const readToday = Array.isArray(readDates) && readDates.includes(today) ? 1 : 0;

  const history = safeParseJSON<any[]>("quizHistory", []);
  const quizzesToday = Array.isArray(history)
    ? history.filter((h) => h && typeof h.timestamp === "number" && toLocalDateKey(new Date(h.timestamp)) === today).length
    : 0;

  const amenToday = getAmenDoneToday(today).length;
  const memeReacted = localStorage.getItem("memeUserReaction_" + today) ? 1 : 0;

  return {
    "daily-bread": readToday,
    "amen-x3": amenToday,
    "quiz-whiz": quizzesToday,
    "meme-react": memeReacted,
  };
}

// ─── Sync merge ──────────────────────────────────────────────────────────────
// Monotonic: collections union, amen days union, lastCompleted = latest.
export function mergeHomeState(local: HomeState, remote: any): HomeState {
  if (!remote || typeof remote !== "object") return local;
  const amenByDate: Record<string, string[]> = { ...local.amenByDate };
  if (remote.amenByDate && typeof remote.amenByDate === "object") {
    for (const [date, ids] of Object.entries(remote.amenByDate)) {
      if (!Array.isArray(ids)) continue;
      amenByDate[date] = Array.from(new Set([...(amenByDate[date] || []), ...(ids as string[])]));
    }
  }
  const remoteLast =
    remote.lastCompleted && typeof remote.lastCompleted.book === "string" && remote.lastCompleted.chapter > 0
      ? remote.lastCompleted
      : null;
  return {
    version: 1,
    lastCompleted:
      remoteLast && (!local.lastCompleted || (remoteLast.at || 0) > local.lastCompleted.at)
        ? { book: remoteLast.book, chapter: remoteLast.chapter, at: remoteLast.at || 0 }
        : local.lastCompleted,
    collectedMemes: Array.from(
      new Set([...local.collectedMemes, ...(Array.isArray(remote.collectedMemes) ? remote.collectedMemes : [])]),
    ),
    amenByDate,
  };
}
