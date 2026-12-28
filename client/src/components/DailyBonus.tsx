import { useState, useEffect } from "react";
import { queuedToast } from "@/lib/toastQueue";
import { safeParseJSON, safeParseRaw } from "@/lib/safeStorage";
import { toLocalDateKey } from "@/lib/utils";
import { getReadingStreak } from "@/lib/readingReminders";
import { awardGems, claimStreakMilestones, reconcileStreakShield, STREAK_MILESTONES } from "@/lib/economy";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// ─── Daily Bonus Streak System ───────────────────────────────
// Awards bonus gems for consecutive daily logins.
// Unified economy (Dec 28): daily login = +2 gems (inside the 300/day cap).
// Reading-streak milestones: Day 7 = +30, Day 30 = +100, each once ever,
// EXEMPT from the daily cap (economy.ts claimStreakMilestones).
//
// DISPLAYED streak vs LOGIN ledger (P0 fix, Nov 2026):
// The number this modal shows — and the number the home badge shows — is
// the canonical *reading* streak (getReadingStreak: consecutive days with
// a chapter read). The login ledger below (teensBibleDailyStreak) only
// gates the once-per-day gem claim; it is no longer displayed anywhere,
// because the login streak and the reading streak are different numbers
// and showing both as "🔥 streak" made the app contradict itself
// (badge 🔥1 vs "2 day streak" vs popup "1 Day Streak").
// Milestones are awarded on the READING streak, with an awarded-list guard
// (a reading streak can stay at 7 across days when the user doesn't read,
// so a milestone must be paid once, not once per claim).

const STREAK_KEY = "teensBibleDailyStreak";

// Set once a claim has been made in this page load. Module state survives
// component remounts, so a remount (or a second claim trigger) can never
// claim twice / show the modal twice in one session.
let claimedThisSession = false;

export interface StreakData {
  currentStreak: number;
  lastClaimDate: string; // YYYY-MM-DD
  totalDaysClaimed: number;
  longestStreak: number;
  /** Milestone days already paid (reading-streak milestones are paid once). */
  awardedMilestones?: number[];
}

const MILESTONES = STREAK_MILESTONES;

function getToday(): string {
  return toLocalDateKey();
}

function getYesterday(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toLocalDateKey(d);
}

export function getStreakData(): StreakData {
  return safeParseJSON<StreakData>(STREAK_KEY, { currentStreak: 0, lastClaimDate: "", totalDaysClaimed: 0, longestStreak: 0 });
}

export function saveStreakData(data: StreakData) {
  localStorage.setItem(STREAK_KEY, JSON.stringify(data));
  // teensBible.streak is the leaderboard-facing streak: it holds the
  // canonical READING streak (single source of truth), not the login count.
  try {
    const teensBible = safeParseJSON<any>("teensBible", {});
    teensBible.streak = getReadingStreak();
    localStorage.setItem("teensBible", JSON.stringify(teensBible));
  } catch {}
  window.dispatchEvent(new CustomEvent("streak-changed", { detail: getReadingStreak() }));
}

function canClaimToday(): boolean {
  const data = getStreakData();
  return data.lastClaimDate !== getToday();
}

function claimDailyBonus(): { streakData: StreakData; displayStreak: number; gemsEarned: number; isMilestone: boolean; milestoneDay?: number } {
  const data = getStreakData();
  const today = getToday();
  const yesterday = getYesterday();

  // Already claimed today — or already claimed once this page load
  // (a remount must never claim twice / show the modal twice).
  if (data.lastClaimDate === today || claimedThisSession) {
    return { streakData: data, displayStreak: getReadingStreak(), gemsEarned: 0, isMilestone: false };
  }

  // Continue streak if last claim was yesterday
  if (data.lastClaimDate === yesterday) {
    data.currentStreak += 1;
  } else {
    // Streak broken (or first time)
    data.currentStreak = 1;
  }

  data.lastClaimDate = today;
  data.totalDaysClaimed += 1;
  data.longestStreak = Math.max(data.longestStreak, data.currentStreak);

  // A held streak shield covers a single missed yesterday before we
  // measure the streak, so the display and milestone check see it alive.
  reconcileStreakShield();

  // Milestones are paid on the READING streak (the number the modal shows),
  // not on the login count — each once ever, exempt from the daily cap.
  // The legacy awarded-list is passed so users who already received the old
  // Day 7/30 amounts are not paid twice.
  const displayStreak = getReadingStreak();
  const legacyAwarded = Array.isArray(data.awardedMilestones) ? data.awardedMilestones : [];
  const milestone = claimStreakMilestones(displayStreak, legacyAwarded);
  if (milestone.milestoneDay) {
    data.awardedMilestones = Array.from(new Set([...legacyAwarded, milestone.milestoneDay]));
  }
  // Daily login +2 goes through the cap gate like every other path.
  const login = awardGems(2, "daily-login");
  const gemsEarned = login.awarded + milestone.gems;

  claimedThisSession = true;
  saveStreakData(data);

  return { streakData: data, displayStreak, gemsEarned, isMilestone: milestone.gems > 0, milestoneDay: milestone.milestoneDay };
}

// ─── DailyBonus Component ────────────────────────────────────
export default function DailyBonus() {
  const [showModal, setShowModal] = useState(false);
  const [claimResult, setClaimResult] = useState<{
    streakData: StreakData;
    displayStreak: number;
    gemsEarned: number;
    isMilestone: boolean;
    milestoneDay?: number;
  } | null>(null);

  // Single claim trigger: on app open (2s delay). There used to be a second
  // trigger — the "auth-linking-ended" listener re-claimed after sign-in
  // linking — which could fire the modal a second time on another screen
  // (the reported "popup appeared again on Feedback"). It is removed:
  // the mount timer's isLinking check below already delays the claim while
  // the linking overlay is active, and claimDailyBonus itself is guarded
  // once-per-session at module level, so no second trigger can re-claim.
  useEffect(() => {
    const scheduleClaim = (extraDelay = 0) => {
      const timer = setTimeout(() => {
        // Guard: if auth linking overlay active, delay 2s extra
        const isLinking = localStorage.getItem("authLinking") === "1" ||
          !!document.querySelector('[data-auth-linking="true"]');
        if (isLinking) {
          // Delay milestone by 2s
          setTimeout(() => {
            if (canClaimToday()) {
              const result = claimDailyBonus();
              if (result.gemsEarned > 0) {
                setClaimResult(result);
                setShowModal(true);
                window.dispatchEvent(new CustomEvent("teensBibleDataChanged"));
              }
            }
          }, 2000);
          return;
        }

        if (canClaimToday()) {
          const result = claimDailyBonus();
          if (result.gemsEarned > 0) {
            setClaimResult(result);
            setShowModal(true);
            // Also trigger sync
            window.dispatchEvent(new CustomEvent("teensBibleDataChanged"));
          }
        }
      }, 2000 + extraDelay);

      return timer;
    };

    const timer = scheduleClaim(0);

    return () => {
      clearTimeout(timer);
    };
  }, []);

  // Auto-dismiss milestone modal after 4s per fix #6 (doesn't block toast)
  useEffect(() => {
    if (showModal) {
      // Flag for toastQueue coordination
      localStorage.setItem("milestoneOpen", "1");
      window.dispatchEvent(new CustomEvent("milestone-open-changed", { detail: { open: true } }));
      const t = setTimeout(() => setShowModal(false), 4000);
      return () => clearTimeout(t);
    } else {
      localStorage.removeItem("milestoneOpen");
      window.dispatchEvent(new CustomEvent("milestone-open-changed", { detail: { open: false } }));
    }
  }, [showModal]);

  // Ensure flag cleared on unmount
  useEffect(() => {
    return () => {
      localStorage.removeItem("milestoneOpen");
    };
  }, []);

  // The number shown is the canonical READING streak (displayStreak), not
  // the login ledger's currentStreak — see the header comment.
  const displayStreak = claimResult?.displayStreak ?? getReadingStreak();
  const nextMilestone = MILESTONES.find(m => m.day > displayStreak);

  return (
    <Dialog open={showModal} onOpenChange={setShowModal}>
      <DialogContent className="bg-[#0f0f2e] border-amber-500/20 max-w-[340px] rounded-2xl z-[200] backdrop-blur-xl data-[state=open]:animate-in data-[state=closed]:animate-out shadow-2xl shadow-amber-500/10">
        <DialogHeader>
          <DialogTitle className="text-center text-white text-xl font-bold">
            {claimResult?.isMilestone ? "🎉 Milestone Reached!" : "🔥 Daily Bonus!"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center py-4 space-y-4">
          {/* Streak Fire */}
          <div className="text-5xl">
            {claimResult?.isMilestone
              ? MILESTONES.find(m => m.day === claimResult.milestoneDay)?.emoji || "🔥"
              : "🔥"}
          </div>

          {/* Streak count — canonical reading streak */}
          <div className="text-center">
            <p className="text-3xl font-bold text-white">{displayStreak} Day{displayStreak !== 1 ? "s" : ""}</p>
            <p className="text-gray-400 text-sm mt-1 leading-relaxed">Reading streak</p>
          </div>

          {/* Gems earned */}
          <div className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border border-amber-500/30">
            <p className="text-amber-300 font-bold text-lg text-center">
              +{claimResult?.gemsEarned || 0} 💎
            </p>
          </div>

          {/* Milestone progress */}
          <div className="w-full space-y-2">
            <p className="text-gray-400 text-xs text-center">Upcoming Milestones</p>
            <div className="flex justify-between gap-1">
              {MILESTONES.map((m) => {
                const reached = displayStreak >= m.day;
                const current = displayStreak === m.day;
                return (
                  <div
                    key={m.day}
                    className={`flex-1 text-center p-2 rounded-lg border transition-all min-w-0 overflow-hidden ${
                      current
                        ? "bg-yellow-500/20 border-yellow-500/50 scale-105"
                        : reached
                        ? "bg-green-500/10 border-green-500/30"
                        : "bg-white/[0.03] border-purple-500/20"
                    }`}
                  >
                    <p className="text-lg">{reached ? "✅" : m.emoji}</p>
                    <p className={`text-[10px] font-bold truncate ${reached ? "text-green-400" : "text-gray-400"}`}>
                      Day {m.day}
                    </p>
                    <p className={`text-[9px] ${reached ? "text-green-300" : "text-gray-500"}`}>
                      +{m.gems}💎
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Next milestone hint */}
          {nextMilestone && (
            <p className="text-gray-500 text-xs text-center leading-relaxed line-clamp-2">
              {nextMilestone.day - displayStreak} more day{nextMilestone.day - displayStreak !== 1 ? "s" : ""} until +{nextMilestone.gems}💎 bonus!
            </p>
          )}
        </div>

        <button
          onClick={() => setShowModal(false)}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-600 text-black font-bold text-sm hover:opacity-90 transition-opacity shadow-lg shadow-amber-500/20"
        >
          Awesome! 🎉
        </button>
      </DialogContent>
    </Dialog>
  );
}
