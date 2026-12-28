/**
 * Firebase Data Sync Module
 * 
 * Syncs all localStorage data to Firebase Realtime DB so that:
 * 1. Data persists across devices
 * 2. Data survives browser cache clears
 * 3. Leaderboard always has up-to-date stats
 * 
 * Data synced:
 * - Profile (nickname, avatar, groupCode, joinedAt)
 * - XP & Gems
 * - Chapters read (per book)
 * - Quiz scores
 * - Watched videos
 * - Store inventory & equipped items
 * - Settings (font size, language)
 * - Meme reactions
 */

import { db, ref, get, set, update, remove, serverTimestamp, auth, deleteUser } from "./firebase";
import { safeParseJSON } from "./safeStorage";
import { getReadingStreak } from "./readingReminders";
import { toLocalDateKey } from "./utils";
import { getEconomy, saveEconomy, mergeEconomy, type EconomyState } from "./economy";
import { getHomeState, saveHomeState, mergeHomeState, type HomeState } from "./homeState";
import { getHeroState, saveHeroState, mergeHeroState, type HeroState } from "./heroState";

// ─── Types ──────────────────────────────────────────────────────
interface UserDataSnapshot {
  // Profile
  profile: {
    nickname: string;
    avatar: string;
    groupCode: string;
    joinedAt: number;
    isNasumMember: boolean;
  };
  // Stats
  stats: {
    totalXP: number;
    gems: number;
    quizTotal: number;
    quizCorrect: number;
  };
  // Reading progress
  chaptersRead: Record<string, number[]>; // { "Matthew": [1,2,3], "Genesis": [1] }
  watchedVideos: string[];
  lastRead: {
    book: string;
    chapter: number;
    chapterIdx: number;
  } | null;
  // Store
  inventory: {
    ownedItems: string[];
  };
  equipped: {
    theme: string;
    readerBg: string;
    frame: string;
    pet: string | null;
  };
  // Settings
  settings: {
    readerFontSize: string;
    readerLang: string;
    bibleTestament: string;
  };
  // Meme reactions
  memeReactions: Record<string, string>;
  // Daily streak
  dailyStreak?: {
    currentStreak: number;
    lastClaimDate: string;
    totalDaysClaimed: number;
    longestStreak: number;
    awardedMilestones?: number[];
  };
  // Unified economy (Slice 1): daily cap ledger, milestone/book-bonus
  // guards, streak shield. Optional so old snapshots still parse.
  economy?: EconomyState;
  // Reading-streak dates (previously local-only, so the streak did not
  // survive a device switch). Union-merged.
  chapterReadDates?: string[];
  // Home state (Slice 2): last finished chapter, meme collection, Amen
  // days. Optional so old snapshots still parse. Union-merged.
  homeState?: HomeState;
  // Hero state (Slice 4): my hero, challenge days, game best scores.
  // Optional so old snapshots still parse. Monotonic merge.
  heroState?: HeroState;
  // Metadata
  lastSyncedAt: number;
  version: number;
}

const SYNC_VERSION = 1;

// ─── Local mutation clock ───────────────────────────────────────
// THE RACE, in one sentence: a remote snapshot collected BEFORE a local
// mutation can resolve AFTER that mutation, and the old code then let it
// overwrite the fresh local value (quiz XP lost, store gems un-deducted —
// both reproduced Dec 4 with instrumented logs).
//
// Wall-clock `lastSyncedAt` alone cannot order those two events, because
// the local side never maintained it: `lastSyncedAt` was only ever written
// by downloads, never by uploads or local mutations. So we keep a second
// clock — the time of the last local mutation on THIS device — and a remote
// snapshot may only overwrite local scalars (gems, equipped, profile) when
// it was collected AFTER that moment.
//
// Every local mutation in the app dispatches `teensBibleDataChanged`
// (rewards, reads, quiz) or `teensBibleCriticalSync` (purchases, equips),
// so those two events are the canonical mutation signals. A download is
// NOT a mutation, so `applyDataToLocal` deliberately does not touch this
// clock. The clock is a guard, not a delay: nothing waits or retries on
// it, so this is not a "make the race less likely" patch — a stale
// snapshot is structurally unable to overwrite a newer local write.
const LOCAL_MUTATION_KEY = "teenzBibleLastLocalMutationAt";

function getLastLocalMutationAt(): number {
  try {
    return parseInt(localStorage.getItem(LOCAL_MUTATION_KEY) || "0") || 0;
  } catch {
    return 0;
  }
}

function touchLocalMutation(): void {
  try {
    localStorage.setItem(LOCAL_MUTATION_KEY, String(Date.now()));
  } catch {}
}

// ─── Upload serialization ───────────────────────────────────────
// Two uploads running at once can land out of order: the one that
// collected an older local snapshot can arrive last and rewind the server.
// Queue uploads so they run one at a time, in call order.
let syncQueue: Promise<boolean> = Promise.resolve(true);
function enqueueSync(run: () => Promise<boolean>): Promise<boolean> {
  // Arrow wrappers (not passing `run` directly): they pin the callback
  // signatures so the chained type is Promise<boolean>, not Promise<void>.
  const next: Promise<boolean> = syncQueue.then(
    () => run(),
    () => run(),
  );
  // Keep the chain alive even if one run rejects.
  syncQueue = next.then(
    () => true,
    () => true,
  );
  return next;
}

// ─── Recency test ───────────────────────────────────────────────
// True when the remote snapshot was collected after our last local
// mutation, i.e. it cannot be missing a local write. Only then may it
// overwrite local scalars. Append-only / monotonic data (chapters,
// inventory, XP, quiz totals) merges unconditionally — merging can only
// add, never rewind — so it does not need this test.
function remoteIsNewerThanLocalMutation(remote: UserDataSnapshot | null): boolean {
  if (!remote) return false;
  return (remote.lastSyncedAt || 0) > getLastLocalMutationAt();
}

if (typeof window !== "undefined") {
  window.addEventListener("teensBibleDataChanged", touchLocalMutation);
  window.addEventListener("teensBibleCriticalSync", touchLocalMutation);
}

// ─── Collect all localStorage data into a snapshot ──────────────
function collectLocalData(): UserDataSnapshot {
  // Profile
  let profile = { nickname: "Anonymous", avatar: "😎", groupCode: "GLOBAL", joinedAt: Date.now(), isNasumMember: false };
  const pRaw = safeParseJSON<any>("teensBibleProfile", {});
  if (pRaw && Object.keys(pRaw).length > 0) {
    profile = { ...profile, ...pRaw };
  }

  // teensBible object (gems, quiz)
  const teensBible = safeParseJSON<any>("teensBible", {});

  // Stats
  const stats = {
    totalXP: parseInt(localStorage.getItem("totalXP") || "0") || 0,
    gems: teensBible.gems || 0,
    quizTotal: teensBible.quizTotal || 0,
    quizCorrect: teensBible.quizCorrect || 0,
  };

  // Chapters read (dynamic keys: chaptersRead_BookName)
  const chaptersRead: Record<string, number[]> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith("chaptersRead_")) {
      const bookName = key.replace("chaptersRead_", "");
      chaptersRead[bookName] = safeParseJSON<number[]>(key, []);
    }
  }

  // Watched videos
  const watchedVideos = safeParseJSON<string[]>("watchedVideos", []);

  // Last read position
  let lastRead: UserDataSnapshot["lastRead"] = null;
  const lastReadBook = localStorage.getItem("lastReadBook");
  if (lastReadBook) {
    lastRead = {
      book: lastReadBook,
      chapter: parseInt(localStorage.getItem("lastReadChapter") || "1") || 1,
      chapterIdx: parseInt(localStorage.getItem("lastReadChapterIdx") || "0") || 0,
    };
  }

  // Store inventory
  const inventory = safeParseJSON<{ ownedItems: string[] }>("teensBibleInventory", { ownedItems: ["theme_twilight", "reader_dark", "frame_none"] });

  // Equipped items
  const equipped = safeParseJSON<{ theme: string; readerBg: string; frame: string; pet: string | null }>("teensBibleEquipped", { theme: "theme_twilight", readerBg: "reader_dark", frame: "frame_none", pet: null as string | null });

  // Settings
  const settings = {
    readerFontSize: localStorage.getItem("readerFontSize") || "16",
    readerLang: localStorage.getItem("readerLang") || "en",
    bibleTestament: localStorage.getItem("bibleTestament") || "ot",
  };

  // Meme reactions
  const memeReactions: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith("memeUserReaction_")) {
      const memeId = key.replace("memeUserReaction_", "");
      memeReactions[memeId] = localStorage.getItem(key) || "";
    }
  }

  // Daily streak
  const dailyStreak = safeParseJSON<{ currentStreak: number; lastClaimDate: string; totalDaysClaimed: number; longestStreak: number; awardedMilestones?: number[] }>("teensBibleDailyStreak", { currentStreak: 0, lastClaimDate: "", totalDaysClaimed: 0, longestStreak: 0 });
  const economy = getEconomy();
  const chapterReadDates = safeParseJSON<string[]>("chapterReadDates", []);
  const homeState = getHomeState();
  const heroState = getHeroState();

  return {
    profile,
    stats,
    chaptersRead,
    watchedVideos,
    lastRead,
    inventory,
    equipped,
    settings,
    memeReactions,
    dailyStreak,
    economy,
    chapterReadDates,
    homeState,
    heroState,
    // The upload timestamp must be >= the last local mutation this snapshot
    // includes; otherwise a later download would (correctly, by the recency
    // rule) treat this snapshot as stale and refuse it.
    lastSyncedAt: Math.max(Date.now(), getLastLocalMutationAt()),
    version: SYNC_VERSION,
  };
}

// ─── Apply snapshot data to localStorage ────────────────────────
function applyDataToLocal(data: UserDataSnapshot) {
  // Profile
  if (data.profile) {
    localStorage.setItem("teensBibleProfile", JSON.stringify(data.profile));
    localStorage.setItem("playerName", data.profile.nickname);
    localStorage.setItem("className", data.profile.groupCode);
  }

  // Stats — cumulative counters (XP, quiz totals) only ever grow on this
  // device, so a stale remote snapshot must never rewind them, even on the
  // wholesale path (defense in depth behind the recency guard in
  // syncFromFirebase). Gems are NOT monotonic — spending lowers them — so
  // gems follow the recency guard, not max().
  if (data.stats) {
    const localXP = parseInt(localStorage.getItem("totalXP") || "0") || 0;
    localStorage.setItem("totalXP", String(Math.max(localXP, data.stats.totalXP || 0)));
    // Update teensBible object
    const teensBible = safeParseJSON<any>("teensBible", {});
    teensBible.gems = data.stats.gems;
    teensBible.quizTotal = Math.max(teensBible.quizTotal || 0, data.stats.quizTotal || 0);
    teensBible.quizCorrect = Math.max(teensBible.quizCorrect || 0, data.stats.quizCorrect || 0);
    localStorage.setItem("teensBible", JSON.stringify(teensBible));
  }

  // Chapters read — append-only: union, never replace, so a snapshot that
  // predates a chapter read on this device cannot un-read it.
  if (data.chaptersRead) {
    Object.entries(data.chaptersRead).forEach(([book, chapters]) => {
      const local = safeParseJSON<number[]>(`chaptersRead_${book}`, []);
      const merged = Array.from(new Set([...local, ...(chapters || [])])).sort((a, b) => a - b);
      localStorage.setItem(`chaptersRead_${book}`, JSON.stringify(merged));
    });
  }

  // Watched videos — append-only: union, never replace.
  if (data.watchedVideos) {
    const local = safeParseJSON<string[]>("watchedVideos", []);
    localStorage.setItem("watchedVideos", JSON.stringify(Array.from(new Set([...local, ...(data.watchedVideos || [])]))));
  }

  // Last read
  if (data.lastRead) {
    localStorage.setItem("lastReadBook", data.lastRead.book);
    localStorage.setItem("lastReadChapter", String(data.lastRead.chapter));
    localStorage.setItem("lastReadChapterIdx", String(data.lastRead.chapterIdx));
  }

  // Inventory — append-only: union, never replace, so a snapshot that
  // predates a purchase on this device cannot un-own it.
  if (data.inventory) {
    const localInv = safeParseJSON<{ ownedItems: string[] }>("teensBibleInventory", { ownedItems: ["theme_twilight", "reader_dark", "frame_none"] });
    const owned = new Set(localInv.ownedItems || []);
    for (const item of data.inventory.ownedItems || []) owned.add(item);
    localStorage.setItem("teensBibleInventory", JSON.stringify({ ownedItems: Array.from(owned) }));
  }

  // Equipped
  if (data.equipped) {
    localStorage.setItem("teensBibleEquipped", JSON.stringify(data.equipped));
  }

  // Settings
  if (data.settings) {
    // Convert legacy CSS class values ("text-lg") to numeric px values
    const syncedFontSize = data.settings.readerFontSize;
    const numericFontSize = isNaN(parseInt(syncedFontSize)) ? "16" : String(parseInt(syncedFontSize));
    localStorage.setItem("readerFontSize", numericFontSize);
    localStorage.setItem("readerLang", data.settings.readerLang);
    localStorage.setItem("bibleTestament", data.settings.bibleTestament);
  }

  // Meme reactions
  if (data.memeReactions) {
    Object.entries(data.memeReactions).forEach(([memeId, reaction]) => {
      localStorage.setItem(`memeUserReaction_${memeId}`, reaction);
    });
  }

  // Daily streak (login ledger — gates the once-per-day gem claim only).
  // A server restore must NOT rewind a same-day claim made on this device:
  // if the local ledger says "claimed today" and the server copy says
  // otherwise, the local record wins (a restore re-claiming the day was one
  // of the duplicate-bonus paths).
  if (data.dailyStreak) {
    const localStreak = safeParseJSON<{ currentStreak: number; lastClaimDate: string; totalDaysClaimed: number; longestStreak: number }>("teensBibleDailyStreak", { currentStreak: 0, lastClaimDate: "", totalDaysClaimed: 0, longestStreak: 0 });
    const localClaimedToday = localStreak.lastClaimDate === toLocalDateKey(new Date());
    if (!localClaimedToday) {
      localStorage.setItem("teensBibleDailyStreak", JSON.stringify(data.dailyStreak));
    }
    // teensBible.streak is leaderboard-facing: it holds the canonical
    // READING streak (single source of truth), not the login count.
    const teensBible = safeParseJSON<any>("teensBible", {});
    teensBible.streak = getReadingStreak();
    localStorage.setItem("teensBible", JSON.stringify(teensBible));
  }

  // Economy: monotonic parts union/max-merge; shield count follows the
  // recency guard (applyDataToLocal only runs for snapshots collected
  // after our last local mutation, so remoteIsNewer=true is correct here).
  if (data.economy) {
    saveEconomy(mergeEconomy(getEconomy(), data.economy, true));
  }
  // Reading dates: append-only union.
  if (Array.isArray(data.chapterReadDates)) {
    const local = safeParseJSON<string[]>("chapterReadDates", []);
    const merged = Array.from(new Set([...local, ...data.chapterReadDates])).sort();
    localStorage.setItem("chapterReadDates", JSON.stringify(merged));
  }
  // Home state: monotonic union merge.
  if (data.homeState) {
    saveHomeState(mergeHomeState(getHomeState(), data.homeState), false);
  }
  // Hero state: monotonic merge (best scores max, latest hero pick wins).
  if (data.heroState) {
    saveHeroState(mergeHeroState(getHeroState(), data.heroState), false);
  }
}

// ─── Upload: Push localStorage → Firebase ───────────────────────
export async function syncToFirebase(): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    console.log("[Sync] No authenticated user, skipping upload");
    return false;
  }

  let data = collectLocalData();

  // 🛡️ Corruption guard: if local looks empty but remote has real data, don't overwrite
  try {
    const remoteSnap = await get(ref(db, `userData/${uid}`));
    const remote = remoteSnap.val();
    if (remote) {
      const localEmpty = (data.stats.totalXP === 0 && Object.keys(data.chaptersRead).length === 0 && (data.profile.nickname === "Anonymous" || !data.profile.nickname));
      const remoteHasData = (remote.stats?.totalXP > 0 || Object.keys(remote.chaptersRead || {}).length > 0 || remote.profile?.nickname && remote.profile.nickname !== "Anonymous");
      if (localEmpty && remoteHasData) {
        console.warn("[Sync] Local appears empty/corrupted while remote has data – aborting upload to protect remote");
        return false;
      }
    }
  } catch {}

  try {
    // Re-collect immediately before uploading: a local mutation that landed
    // while the guard's read was in flight must be in the uploaded
    // snapshot, not overwritten by the one collected before it.
    data = collectLocalData();
    // Save full user data snapshot
    await set(ref(db, `userData/${uid}`), data);

    // The upload is now the freshest snapshot: record its timestamp locally
    // so the download guard compares against a real baseline (previously
    // `lastSyncedAt` was only ever written by downloads, which made the
    // guard compare against a stale value).
    localStorage.setItem("lastSyncedAt", String(data.lastSyncedAt));

    // Also update the leaderboard-facing data (groups + users nodes)
    const groupCode = data.profile.groupCode || "GLOBAL";
    const leaderboardData: Record<string, any> = {
      nickname: data.profile.nickname,
      avatar: data.profile.avatar,
      groupCode,
      xp: data.stats.totalXP,
      streak: getReadingStreak(),
      chaptersRead: Object.values(data.chaptersRead).reduce((sum, arr) => sum + arr.length, 0),
      quizTotal: data.stats.quizTotal,
      quizCorrect: data.stats.quizCorrect,
      joinedAt: data.profile.joinedAt,
      isNasumMember: data.profile.isNasumMember,
      lastActive: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    // Include profile photo URL if available locally
    const profilePhotoUrl = localStorage.getItem("profilePhotoUrl") || localStorage.getItem("profilePhoto") || null;
    if (profilePhotoUrl) {
      leaderboardData.profilePhotoUrl = profilePhotoUrl;
    } else {
      // Preserve existing photo from DB
      try {
        const existingSnapshot = await get(ref(db, `users/${uid}/profilePhotoUrl`));
        const existingUrl = existingSnapshot.val();
        if (existingUrl) {
          leaderboardData.profilePhotoUrl = existingUrl;
          localStorage.setItem("profilePhotoUrl", existingUrl);
        }
      } catch {}
    }

    // Include equipped frame if available
    try {
      const equipped = safeParseJSON<any>("teensBibleEquipped", {});
      if (equipped.frame) {
        leaderboardData.equippedFrame = equipped.frame;
      }
    } catch {}

    await update(ref(db, `users/${uid}`), leaderboardData);
    await update(ref(db, `groups/${groupCode}/members/${uid}`), leaderboardData);

    // Also sync to all other groups the user belongs to
    try {
      const { getLocalGroups } = await import("./groups");
      const allGroups = getLocalGroups();
      for (const g of allGroups) {
        if (g.groupCode !== groupCode) {
          const groupData = { ...leaderboardData, groupCode: g.groupCode };
          await update(ref(db, `groups/${g.groupCode}/members/${uid}`), groupData);
        }
      }
    } catch (e) {
      // Groups module not yet loaded or no groups — skip
    }

    console.log("[Sync] \u2705 Data uploaded to Firebase");
    return true;
  } catch (err) {
    console.error("[Sync] \u274c Upload failed:", err);
    return false;
  }
}

// \u2500\u2500\u2500 Download: Pull Firebase \u2192 localStorage───────────────
export async function syncFromFirebase(): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    console.log("[Sync] No authenticated user, skipping download");
    return false;
  }

  try {
    const snapshot = await get(ref(db, `userData/${uid}`));
    const remoteData = snapshot.val() as UserDataSnapshot | null;

    if (!remoteData) {
      console.log("[Sync] No remote data found, this is a fresh user");
      return false;
    }

    // Compare timestamps: only apply remote data if it's newer — and only
    // if it was collected after our last local mutation. A snapshot that
    // predates a local write does not contain that write, so applying it
    // wholesale would rewind it (the quiz-XP / store-gems race).
    const localSyncTime = parseInt(localStorage.getItem("lastSyncedAt") || "0");
    const remoteSyncTime = remoteData.lastSyncedAt || 0;

    if (remoteSyncTime > localSyncTime && remoteIsNewerThanLocalMutation(remoteData)) {
      // 🛡️ Never let an EMPTY remote snapshot clobber local state on timestamp
      // alone. (E.g. an "Anonymous"/0-XP snapshot auto-uploaded from this same
      // browser before a profile existed would otherwise overwrite a freshly
      // seeded local profile.) Only restore when the remote actually has data.
      const remoteHasData = (remoteData.stats?.totalXP > 0
        || Object.keys(remoteData.chaptersRead || {}).length > 0
        || (remoteData.profile?.nickname && remoteData.profile.nickname !== "Anonymous"));
      if (!remoteHasData) {
        console.log("[Sync] Remote snapshot is newer but empty – keeping local state");
        return false;
      }
      console.log("[Sync] Remote data is newer, applying to local...");
      applyDataToLocal(remoteData);
      localStorage.setItem("lastSyncedAt", String(remoteSyncTime));
      
      // Restore profile photo from Firebase
      await restoreProfilePhotoFromFirebase(uid);
      
      return true; // Data was restored
    } else {
      // Even if local is newer, merge critical data from remote
      // This ensures admin-granted items and gems are always picked up
      let anyMerged = false;

      // Merge inventory items
      if (remoteData.inventory?.ownedItems) {
        try {
          const localInv = safeParseJSON<{ ownedItems: string[] }>("teensBibleInventory", { ownedItems: ["theme_twilight", "reader_dark", "frame_none"] });
          const localOwned = new Set(localInv.ownedItems || []);
          const remoteOwned = remoteData.inventory.ownedItems || [];
          for (const item of remoteOwned) {
            if (!localOwned.has(item)) {
              localInv.ownedItems.push(item);
              anyMerged = true;
              console.log(`[Sync] Merged missing item from remote: ${item}`);
            }
          }
          if (anyMerged) {
            localStorage.setItem("teensBibleInventory", JSON.stringify(localInv));
          }
        } catch {}
      }

      // Merge gems — ONLY when the remote snapshot was collected after our
      // last local mutation. The old "always take the higher value" rule is
      // what un-deducted store purchases: a snapshot collected before the
      // purchase (higher pre-purchase gems) beat the post-purchase local
      // value. Admin grants still propagate: a grant uploaded after our
      // last mutation has a newer timestamp and is adopted here.
      if (remoteData.stats?.gems !== undefined && remoteIsNewerThanLocalMutation(remoteData)) {
        try {
          const localData = safeParseJSON<any>("teensBible", {});
          const localGems = localData.gems || 0;
          const remoteGems = remoteData.stats.gems || 0;
          if (remoteGems > localGems) {
            localData.gems = remoteGems;
            localStorage.setItem("teensBible", JSON.stringify(localData));
            anyMerged = true;
            console.log(`[Sync] Merged gems from remote: ${localGems} → ${remoteGems}`);
            // Dispatch event so UI updates
            window.dispatchEvent(new CustomEvent("gems-changed", { detail: remoteGems }));
          }
        } catch {}
      }

      // Merge equipped state from remote (in case admin changed it) — only
      // when the snapshot postdates our last local mutation, so a stale
      // snapshot cannot re-equip an item we just changed locally.
      if (remoteData.equipped && remoteIsNewerThanLocalMutation(remoteData)) {
        try {
          const localEq = safeParseJSON<{ theme: string; readerBg: string; frame: string; pet: string | null }>("teensBibleEquipped", { theme: "theme_twilight", readerBg: "reader_dark", frame: "frame_none", pet: null });
          // Only apply remote equipped if it references items the user owns
          const localInv = safeParseJSON<{ ownedItems: string[] }>("teensBibleInventory", { ownedItems: [] });
          const owned = new Set(localInv.ownedItems || []);
          let eqChanged = false;
          if (remoteData.equipped.readerBg && remoteData.equipped.readerBg !== localEq.readerBg && owned.has(remoteData.equipped.readerBg)) {
            localEq.readerBg = remoteData.equipped.readerBg;
            eqChanged = true;
          }
          if (remoteData.equipped.theme && remoteData.equipped.theme !== localEq.theme && owned.has(remoteData.equipped.theme)) {
            localEq.theme = remoteData.equipped.theme;
            eqChanged = true;
          }
          if (remoteData.equipped.frame && remoteData.equipped.frame !== localEq.frame && owned.has(remoteData.equipped.frame)) {
            localEq.frame = remoteData.equipped.frame;
            eqChanged = true;
          }
          if (remoteData.equipped.pet !== undefined && remoteData.equipped.pet !== localEq.pet) {
            if (remoteData.equipped.pet === null || owned.has(remoteData.equipped.pet)) {
              localEq.pet = remoteData.equipped.pet;
              eqChanged = true;
            }
          }
          if (eqChanged) {
            localStorage.setItem("teensBibleEquipped", JSON.stringify(localEq));
            anyMerged = true;
            console.log(`[Sync] Merged equipped state from remote`);
            window.dispatchEvent(new CustomEvent("equipped-changed", { detail: localEq }));
          }
        } catch {}
      }

      // Monotonic counters and append-only sets merge unconditionally:
      // taking the max / union can only add, never rewind a local write —
      // so chapters read or XP earned on another device still propagate
      // even when the snapshot is too stale to overwrite scalars.
      try {
        if (remoteData.stats) {
          const localXP = parseInt(localStorage.getItem("totalXP") || "0") || 0;
          const remoteXP = remoteData.stats.totalXP || 0;
          if (remoteXP > localXP) {
            localStorage.setItem("totalXP", String(remoteXP));
            anyMerged = true;
            console.log(`[Sync] Merged XP from remote: ${localXP} → ${remoteXP}`);
          }
          const tb = safeParseJSON<any>("teensBible", {});
          const qT = Math.max(tb.quizTotal || 0, remoteData.stats.quizTotal || 0);
          const qC = Math.max(tb.quizCorrect || 0, remoteData.stats.quizCorrect || 0);
          if (qT !== (tb.quizTotal || 0) || qC !== (tb.quizCorrect || 0)) {
            tb.quizTotal = qT;
            tb.quizCorrect = qC;
            localStorage.setItem("teensBible", JSON.stringify(tb));
            anyMerged = true;
          }
        }
        if (remoteData.chaptersRead) {
          for (const [book, chapters] of Object.entries(remoteData.chaptersRead)) {
            const local = safeParseJSON<number[]>(`chaptersRead_${book}`, []);
            const merged = Array.from(new Set([...local, ...(chapters || [])])).sort((a, b) => a - b);
            if (merged.length !== local.length) {
              localStorage.setItem(`chaptersRead_${book}`, JSON.stringify(merged));
              anyMerged = true;
            }
          }
        }
        if (remoteData.watchedVideos) {
          const local = safeParseJSON<string[]>("watchedVideos", []);
          const merged = Array.from(new Set([...local, ...(remoteData.watchedVideos || [])]));
          if (merged.length !== local.length) {
            localStorage.setItem("watchedVideos", JSON.stringify(merged));
            anyMerged = true;
          }
        }
      } catch {}

      // Economy + reading dates merge even on the stale-snapshot path:
      // union/max can only add. Shield count stays local unless the
      // snapshot postdates our last local mutation.
      try {
        if (remoteData.economy) {
          const before = JSON.stringify(getEconomy());
          const mergedEco = mergeEconomy(getEconomy(), remoteData.economy, remoteIsNewerThanLocalMutation(remoteData));
          if (JSON.stringify(mergedEco) !== before) {
            saveEconomy(mergedEco);
            anyMerged = true;
          }
        }
        if (Array.isArray(remoteData.chapterReadDates)) {
          const local = safeParseJSON<string[]>("chapterReadDates", []);
          const merged = Array.from(new Set([...local, ...remoteData.chapterReadDates])).sort();
          if (merged.length !== local.length) {
            localStorage.setItem("chapterReadDates", JSON.stringify(merged));
            anyMerged = true;
          }
        }
        if (remoteData.homeState) {
          const before = JSON.stringify(getHomeState());
          const mergedHome = mergeHomeState(getHomeState(), remoteData.homeState);
          if (JSON.stringify(mergedHome) !== before) {
            saveHomeState(mergedHome, false);
            anyMerged = true;
          }
        }
        if (remoteData.heroState) {
          const before = JSON.stringify(getHeroState());
          const mergedHero = mergeHeroState(getHeroState(), remoteData.heroState);
          if (JSON.stringify(mergedHero) !== before) {
            saveHeroState(mergedHero, false);
            anyMerged = true;
          }
        }
      } catch {}

      if (anyMerged) {
        console.log("[Sync] Merged remote data into local (local was newer)");
      } else {
        console.log("[Sync] Local data is newer or same, no merge needed");
      }
      return false;
    }
  } catch (err) {
    console.error("[Sync] ❌ Download failed:", err);
    return false;
  }
}

// ─── Restore profile photo from Firebase Realtime DB ──────────────────
async function restoreProfilePhotoFromFirebase(uid: string): Promise<void> {
  try {
    // Check if there's a profilePhotoUrl in the DB (base64 or URL)
    const userSnapshot = await get(ref(db, `users/${uid}/profilePhotoUrl`));
    const photoData = userSnapshot.val();
    
    if (photoData && typeof photoData === "string") {
      // Restore to localStorage
      localStorage.setItem("profilePhotoUrl", photoData);
      console.log("[Sync] ✅ Profile photo restored from Firebase DB");
      window.dispatchEvent(new CustomEvent("profile-photo-changed"));
    }
  } catch (err: any) {
    console.log("[Sync] No profile photo to restore");
  }
}

// ─── Full sync: Download first, then upload ─────────────────────
export async function fullSync(): Promise<{ restored: boolean }> {
  const uid = auth.currentUser?.uid;
  if (!uid) return { restored: false };

  // Step 1: Check if remote has newer data (e.g., user cleared browser or switched device)
  const restored = await syncFromFirebase();

  // Step 2: Upload current state, but use smart merge to not overwrite admin-granted data
  await smartSyncToFirebase();

  return { restored };
}

// Smart sync: reads remote first, merges admin-granted values, then uploads
async function smartSyncToFirebase(): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;

  try {
    // Read current remote state
    const snapshot = await get(ref(db, `userData/${uid}`));
    const remoteData = snapshot.val() as UserDataSnapshot | null;

    let localData = collectLocalData();

    // 🛡️ Corruption guard: if local looks empty but remote has real data, abort upload and restore instead
    if (remoteData) {
      const localEmpty = (localData.stats.totalXP === 0 && Object.keys(localData.chaptersRead).length === 0 && (localData.profile.nickname === "Anonymous" || !localData.profile.nickname));
      const remoteHasData = (remoteData.stats?.totalXP > 0 || Object.keys(remoteData.chaptersRead || {}).length > 0 || remoteData.profile?.nickname && remoteData.profile.nickname !== "Anonymous");
      if (localEmpty && remoteHasData) {
        console.warn("[Sync] Smart sync: local empty/corrupted while remote has data – restoring remote instead of overwriting");
        applyDataToLocal(remoteData);
        localStorage.setItem("lastSyncedAt", String(remoteData.lastSyncedAt || Date.now()));
        await restoreProfilePhotoFromFirebase(uid);
        return true;
      }
    }

    // Re-collect immediately before merging/uploading: the remote read (and
    // the guard above) can take seconds on a slow link, and a local mutation
    // that landed in the meantime — a purchase, a quiz reward — must be in
    // the uploaded snapshot, not overwritten by the one collected before it.
    // (This is the exact window that uploaded the pre-read (770, 6346)
    // snapshot over the read's +10 XP in the Dec 4 repro.)
    localData = collectLocalData();

    // If remote has higher gems (admin grant), preserve the higher value —
    // but ONLY when the remote snapshot was collected after our last local
    // mutation. The old unconditional rule is what un-deducted store
    // purchases: a snapshot collected before the purchase (higher
    // pre-purchase gems) beat the post-purchase local value. A genuine
    // admin grant uploaded after our last mutation is still adopted.
    if (remoteData?.stats?.gems !== undefined && remoteIsNewerThanLocalMutation(remoteData)) {
      const remoteGems = remoteData.stats.gems || 0;
      if (remoteGems > localData.stats.gems) {
        localData.stats.gems = remoteGems;
        // Also update localStorage so UI stays in sync
        const teensBible = safeParseJSON<any>("teensBible", {});
        teensBible.gems = remoteGems;
        localStorage.setItem("teensBible", JSON.stringify(teensBible));
        console.log(`[Sync] Preserved higher remote gems: ${remoteGems}`);
        // Notify UI
        window.dispatchEvent(new CustomEvent("gems-changed", { detail: remoteGems }));
      }
    }

    // If remote has inventory items we don't have, merge them
    if (remoteData?.inventory?.ownedItems) {
      const localOwned = new Set(localData.inventory.ownedItems);
      for (const item of remoteData.inventory.ownedItems) {
        if (!localOwned.has(item)) {
          localData.inventory.ownedItems.push(item);
          console.log(`[Sync] Preserved remote inventory item: ${item}`);
        }
      }
    }

    // Preserve remote home-state collections (union) before uploading.
    if (remoteData?.homeState) {
      localData.homeState = mergeHomeState(localData.homeState || getHomeState(), remoteData.homeState);
      saveHomeState(localData.homeState, false);
    }
    // Preserve remote hero state (best scores, hero pick) before uploading.
    if (remoteData?.heroState) {
      localData.heroState = mergeHeroState(localData.heroState || getHeroState(), remoteData.heroState);
      saveHeroState(localData.heroState, false);
    }

    // Now upload the merged data
    await set(ref(db, `userData/${uid}`), localData);

    // The upload is now the freshest snapshot: record its timestamp locally
    // so the download guard compares against a real baseline.
    localStorage.setItem("lastSyncedAt", String(localData.lastSyncedAt));

    // Also update leaderboard-facing data
    const groupCode = localData.profile.groupCode || "GLOBAL";
    const leaderboardData: Record<string, any> = {
      nickname: localData.profile.nickname,
      avatar: localData.profile.avatar,
      groupCode,
      xp: localData.stats.totalXP,
      streak: getReadingStreak(),
      chaptersRead: Object.values(localData.chaptersRead).reduce((sum, arr) => sum + arr.length, 0),
      quizTotal: localData.stats.quizTotal,
      quizCorrect: localData.stats.quizCorrect,
      joinedAt: localData.profile.joinedAt,
      isNasumMember: localData.profile.isNasumMember,
      lastActive: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    // Include profile photo URL if available locally
    const profilePhotoUrl = localStorage.getItem("profilePhotoUrl") || localStorage.getItem("profilePhoto") || null;
    if (profilePhotoUrl) {
      leaderboardData.profilePhotoUrl = profilePhotoUrl;
    } else {
      // Preserve existing photo from DB
      try {
        const existingSnapshot = await get(ref(db, `users/${uid}/profilePhotoUrl`));
        const existingUrl = existingSnapshot.val();
        if (existingUrl) {
          leaderboardData.profilePhotoUrl = existingUrl;
          localStorage.setItem("profilePhotoUrl", existingUrl);
        }
      } catch {}
    }

    // Include equipped frame if available
    try {
      const equipped = safeParseJSON<any>("teensBibleEquipped", {});
      if (equipped.frame) {
        leaderboardData.equippedFrame = equipped.frame;
      }
    } catch {}

    await update(ref(db, `users/${uid}`), leaderboardData);
    await update(ref(db, `groups/${groupCode}/members/${uid}`), leaderboardData);

    // Also sync to all other groups the user belongs to
    try {
      const { getLocalGroups } = await import("./groups");
      const allGroups = getLocalGroups();
      for (const g of allGroups) {
        if (g.groupCode !== groupCode) {
          const groupData = { ...leaderboardData, groupCode: g.groupCode };
          await update(ref(db, `groups/${g.groupCode}/members/${uid}`), groupData);
        }
      }
    } catch (e) {
      // Groups module not yet loaded or no groups — skip
    }

    console.log("[Sync] \u2705 Smart sync uploaded to Firebase");   return true;
  } catch (err) {
    console.error("[Sync] ❌ Smart sync failed, falling back to regular sync:", err);
    return syncToFirebase();
  }
}

// ─── Delete all user data from Firebase (Account Deletion) ──────
export async function deleteAllUserData(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) {
    console.log("[Delete] No authenticated user");
    return false;
  }

  const uid = user.uid;

  try {
    // Get user's group code to clean up group membership
    let groupCode = "GLOBAL";
    const profileData = safeParseJSON<any>("teensBibleProfile", {});
    if (profileData && profileData.groupCode) {
      groupCode = profileData.groupCode;
    }

    // 1. Delete user data snapshot
    await remove(ref(db, `userData/${uid}`));
    console.log("[Delete] Removed userData/" + uid);

    // 2. Delete from global users node
    await remove(ref(db, `users/${uid}`));
    console.log("[Delete] Removed users/" + uid);

    // 3. Delete from group membership (all groups)
    await remove(ref(db, `groups/${groupCode}/members/${uid}`));
    console.log("[Delete] Removed groups/" + groupCode + "/members/" + uid);

    // 3b. Delete from all other groups
    try {
      const { getLocalGroups } = await import("./groups");
      const allGroups = getLocalGroups();
      for (const g of allGroups) {
        if (g.groupCode !== groupCode) {
          await remove(ref(db, `groups/${g.groupCode}/members/${uid}`));
          console.log("[Delete] Removed groups/" + g.groupCode + "/members/" + uid);
        }
      }
      // Delete userGroups node
      await remove(ref(db, `userGroups/${uid}`));
      console.log("[Delete] Removed userGroups/" + uid);
    } catch (e) {
      // Groups module not loaded — skip
    }

    // 4. Clear ALL localStorage
    localStorage.clear();
    console.log("[Delete] Cleared all localStorage");

    // 5. Delete Firebase Auth account
    try {
      await deleteUser(user);
      console.log("[Delete] Firebase Auth account deleted");
    } catch (authErr: any) {
      // If deleteUser fails (e.g., requires recent login), still consider data deletion successful
      console.warn("[Delete] Auth account deletion failed (may need re-auth):", authErr.message);
      // Sign out instead
      await auth.signOut();
    }

    return true;
  } catch (err) {
    console.error("[Delete] ❌ Account deletion failed:", err);
    return false;
  }
}

// ─── Auto-sync: Call after any significant data change ──────────
let syncTimeout: ReturnType<typeof setTimeout> | null = null;

export function scheduleSyncToFirebase() {
  // Debounce: wait 2 seconds after last change before syncing
  if (syncTimeout) clearTimeout(syncTimeout);
  syncTimeout = setTimeout(() => {
    enqueueSync(smartSyncToFirebase);
  }, 2000);
}

// Immediate sync for critical operations (purchases, equips)
export function immediateSyncToFirebase(): Promise<boolean> {
  if (syncTimeout) clearTimeout(syncTimeout);
  return enqueueSync(smartSyncToFirebase);
}

// Sync on page unload to prevent data loss
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    // Use sendBeacon-style sync or at least attempt sync
    if (syncTimeout) {
      clearTimeout(syncTimeout);
      enqueueSync(smartSyncToFirebase);
    }
  });

  // Also sync on visibility change (user switches tabs/minimizes)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && syncTimeout) {
      clearTimeout(syncTimeout);
      enqueueSync(smartSyncToFirebase);
    }
  });
}

// ─── Initialize sync on app load ────────────────────────────────
export async function initializeSync(): Promise<{ restored: boolean }> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    // Wait for auth to be ready
    return new Promise((resolve) => {
      const unsubscribe = auth.onAuthStateChanged((user) => {
        unsubscribe();
        if (user) {
          fullSync().then(async (result) => {
            // Also sync group memberships from Firebase
            try {
              const { syncGroupsFromFirebase } = await import("./groups");
              await syncGroupsFromFirebase();
            } catch (e) { /* groups module not loaded */ }
            resolve(result);
          });
        } else {
          resolve({ restored: false });
        }
      });
    });
  }
  const result = await fullSync();
  // Also sync group memberships from Firebase
  try {
    const { syncGroupsFromFirebase } = await import("./groups");
    await syncGroupsFromFirebase();
  } catch (e) { /* groups module not loaded */ }
  return result;
}
