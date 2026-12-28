// Evening reading reminders (6pm/8pm reading reminders)
// Native (iOS app): device-local scheduled notifications via @capacitor/local-notifications.
//   Free, no server, no FCM. Works offline.
// Web/PWA: no reliable scheduled push -> in-app evening banner instead (see Home.tsx).
// All native calls are dynamically imported and wrapped in try/catch so web/PWA never breaks.

import { Capacitor } from "@capacitor/core";

export const REMINDER_IDS = [601, 602];
const ASKED_KEY = "readingReminderAsked";
const READ_DATES_KEY = "chapterReadDates";
const BANNER_DISMISS_PREFIX = "eveningBannerDismissed_";

function todayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function safeParse<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const v = JSON.parse(raw);
    return v as T;
  } catch {
    return fallback;
  }
}

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** Call when a chapter is finished. Keeps a deduped list of local dates (last 90 days). */export function recordChapterReadToday(): void {
  try {
    const t = todayKey();
    let arr = safeParse<string[]>(READ_DATES_KEY, []);
    if (!Array.isArray(arr)) arr = [];
    if (!arr.includes(t)) {
      arr.push(t);
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 90);
      const cut = todayKey(cutoff);
      arr = arr.filter((d) => typeof d === "string" && d >= cut);
      localStorage.setItem(READ_DATES_KEY, JSON.stringify(arr));
    }
  } catch {
    /* ignore */
  }
}

/**
 * Consecutive days with a chapter read (Duolingo-style: if today isn't
 * read yet, count the streak through yesterday).
 * Single source of truth for the "🔥 streak" shown across the app
 * (home badge, Daily Bonus modal, leaderboard sync).
 * This replaces the old split where the home badge showed the *login*
 * streak (teensBibleDailyStreak) while the reading streak was shown
 * elsewhere — two different numbers for what looked like one 🔥.
 */
export function getReadingStreak(): number {
  try {
    const dates = new Set(safeParse<string[]>(READ_DATES_KEY, []));
    // Streak-shield covered dates count as read days (economy.ts). Read the
    // key directly here to avoid an import cycle (economy never imports this
    // module; this module must not import economy either).
    try {
      const eco = safeParse<any>("teensBibleEconomy", null);
      const covered: string[] = Array.isArray(eco?.shield?.coveredDates) ? eco.shield.coveredDates : [];
      for (const d of covered) dates.add(d);
    } catch {}
    if (!(dates instanceof Set) || dates.size === 0) return 0;
    let streak = 0;
    const d = new Date();
    // Today not read yet → the streak runs through yesterday.
    if (!dates.has(todayKey(d))) d.setDate(d.getDate() - 1);
    while (dates.has(todayKey(d)) && streak < 365) {
      streak++;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  } catch {
    return 0;
  }
}

/** "Today's reading done" = chapter finished today OR quiz taken today. */
export function isTodayReadingDone(): boolean {
  try {
    const t = todayKey();
    const dates = safeParse<string[]>(READ_DATES_KEY, []);
    if (Array.isArray(dates) && dates.includes(t)) return true;
    const history = safeParse<any[]>(quizHistoryKey(), []);
    if (Array.isArray(history)) {
      for (const h of history) {
        if (h && typeof h.timestamp === "number" && todayKey(new Date(h.timestamp)) === t) return true;
      }
    }
  } catch {
    /* ignore */
  }
  return false;
}

function quizHistoryKey(): string {
  return "quizHistory";
}

async function getLN(): Promise<any> {
  const mod: any = await import("@capacitor/local-notifications");
  return mod.LocalNotifications;
}

export async function getReminderPermission(): Promise<"granted" | "denied" | "prompt" | "unknown"> {
  try {
    if (!isNativeApp()) return "unknown";
    const LN = await getLN();
    const r = await LN.checkPermissions();
    return (r && r.display) || "unknown";
  } catch {
    return "unknown";
  }
}

/** Ask iOS permission, then schedule. Returns true when reminders are active. */
export async function requestReminderPermission(): Promise<boolean> {
  try {
    if (!isNativeApp()) return false;
    const LN = await getLN();
    const r = await LN.requestPermissions();
    const granted = r && r.display === "granted";
    try {
      localStorage.setItem(ASKED_KEY, granted ? "granted" : "asked");
    } catch {
      /* ignore */
    }
    if (granted) await scheduleEveningReminders();
    return granted;
  } catch {
    return false;
  }
}

export function wasReminderAsked(): boolean {
  try {
    return !!localStorage.getItem(ASKED_KEY);
  } catch {
    return false;
  }
}

export async function scheduleEveningReminders(): Promise<void> {
  try {
    if (!isNativeApp()) return;
    const LN = await getLN();
    const perm = await LN.checkPermissions();
    if (!perm || perm.display !== "granted") return;
    // Idempotent: clear our two slots, then schedule daily repeats.
    await LN.cancel({ notifications: REMINDER_IDS.map((id) => ({ id })) });
    await LN.schedule({
      notifications: [
        {
          id: REMINDER_IDS[0],
          title: "📖 Today's Bible Reading",
          body: "You haven't read today's portion yet. Want to start now?",
          schedule: { on: { hour: 18, minute: 0 }, repeats: true, allowWhileIdle: true },
        },
        {
          id: REMINDER_IDS[1],
          title: "📖 Reading Reminder",
          body: "The day's almost over! 10 minutes is enough.",
          schedule: { on: { hour: 20, minute: 0 }, repeats: true, allowWhileIdle: true },
        },
      ],
    });
  } catch {
    /* ignore */
  }
}

export async function cancelEveningReminders(): Promise<void> {
  try {
    if (!isNativeApp()) return;
    const LN = await getLN();
    await LN.cancel({ notifications: REMINDER_IDS.map((id) => ({ id })) });
  } catch {
    /* ignore */
  }
}

/**
 * Reconcile on app start / foreground / after reading:
 * - reading done today  -> cancel tonight's reminders (nothing to remind)
 * - not done + permission granted -> make sure 6pm/8pm are scheduled
 */
export async function reconcileReminders(): Promise<void> {
  try {
    if (!isNativeApp()) return;
    if (isTodayReadingDone()) {
      await cancelEveningReminders();
    } else {
      const perm = await getReminderPermission();
      if (perm === "granted") await scheduleEveningReminders();
    }
  } catch {
    /* ignore */
  }
}

// ─── Web/PWA evening banner helpers ──────────────────────────────────

export function currentHour(): number {
  return new Date().getHours();
}

export function isEveningBannerDismissedToday(): boolean {
  try {
    return localStorage.getItem(BANNER_DISMISS_PREFIX + todayKey()) === "1";
  } catch {
    return false;
  }
}

export function dismissEveningBannerToday(): void {
  try {
    localStorage.setItem(BANNER_DISMISS_PREFIX + todayKey(), "1");
  } catch {
    /* ignore */
  }
}
