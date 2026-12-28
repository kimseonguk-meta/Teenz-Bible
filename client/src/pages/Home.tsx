import { useState, useEffect, useRef } from "react";
import { safeParseJSON } from "@/lib/safeStorage";
import { toLocalDateKey } from "@/lib/utils";
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { registerPlugin } from '@capacitor/core';
import { isNativePlatform } from '@/lib/platform';

// Register the SaveToPhotos native plugin
interface SaveToPhotosPlugin {
  savePhoto(options: { url: string }): Promise<{ saved: boolean }>;
}
const SaveToPhotos = registerPlugin<SaveToPhotosPlugin>('SaveToPhotos');
import { useLocation } from "wouter";
import { getEquipped, PETS, getPetState, getPetMoodEmoji } from "@/data/storeItems";
import { getPetCardArt } from "@/data/petSprites";
import { queuedToast } from "@/lib/toastQueue";
import { isLinkedToGoogle, linkOrSignInWithGoogle } from "@/lib/googleAuth";
import { isLinkedToApple, linkOrSignInWithApple } from "@/lib/appleAuth";
import { celebrateLogin } from "@/lib/celebration";
import { getTodaysVerse } from "@/data/dailyVerses";
import { shareVerseCard } from "@/lib/verseCard";
import { claimQuestReward, getEconomy } from "@/lib/economy";
import {
  AMEN_TARGETS,
  DAILY_QUESTS,
  collectMeme,
  getAmenDoneToday,
  getHomeState,
  getKeepReadingTarget,
  getQuestProgress,
  toggleAmenToday,
} from "@/lib/homeState";
import {
  getMyHero,
  isChallengeDoneToday,
  markChallengeDoneToday,
  todaysChallenge,
} from "@/lib/heroState";
import {
  isNativeApp as isNativeAppForReminders,
  wasReminderAsked,
  requestReminderPermission,
  isTodayReadingDone,
  currentHour,
  isEveningBannerDismissedToday,
  dismissEveningBannerToday,
  getReadingStreak,
} from "@/lib/readingReminders";

// ─── Home renewal (Slice 2, Dec 28 2026) ────────────────────────────────────
// Purpose: teens (1) read easily, (2) come back for fun. Order on screen:
// Keep Reading -> Today's Quests -> Today's Verse (+Amen) -> Meme -> pet /
// quick actions. No top stat bar (Dec 17 feedback), no XP bar, no stats
// grid, no text-heavy explanations. Story rail / social is deliberately
// NOT here — it needs a moderation review first (next update).

// Apple-design press feedback: respond on pointer-down (:active), small
// scale, fast ease-out, nothing under reduced motion.
const PRESS = "transition-transform duration-100 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100";

function bookSlug(book: string) {
  return book.toLowerCase().replace(/\s+/g, "-");
}

// ─── Evening reading reminder UI ─────────────────────────────────────────────
// Native (iOS app): opt-in card -> system permission -> 6pm/8pm local notifications.
// Web/PWA: evening banner (no reliable scheduled push on web).

function ReminderOptInCard() {
  const [visible, setVisible] = useState(() => {
    try {
      return isNativeAppForReminders() && !wasReminderAsked();
    } catch {
      return false;
    }
  });
  const [busy, setBusy] = useState(false);
  if (!visible) return null;
  return (
    <div className="tb-panel tb-panel-glow p-4 flex items-center gap-4">
      <div className="tb-gold-panel flex h-12 w-12 items-center justify-center rounded-full text-2xl flex-shrink-0">🔔</div>
      <div className="flex-1 min-w-0">
        <p className="tb-gold-text text-[10px] font-black tracking-[0.16em] uppercase">Reading Reminder</p>
        <p className="text-white/80 text-[13px] font-bold mt-0.5">At 6 & 8 PM, we'll nudge you if you haven't read yet</p>
      </div>
      <button
        disabled={busy}
        className={`tb-btn px-4 py-2 text-[13px] flex-shrink-0 disabled:opacity-50 ${PRESS}`}
        onClick={async () => {
          setBusy(true);
          try {
            await requestReminderPermission();
          } finally {
            setVisible(false);
            setBusy(false);
          }
        }}
      >
        Turn On
      </button>
    </div>
  );
}

function EveningBanner({ onNavigate }: { onNavigate: (p: string) => void }) {
  const [visible, setVisible] = useState(() => {
    try {
      return (
        !isNativeAppForReminders() &&
        currentHour() >= 18 &&
        !isTodayReadingDone() &&
        !isEveningBannerDismissedToday()
      );
    } catch {
      return false;
    }
  });
  if (!visible) return null;
  return (
    <div className="tb-panel tb-panel-glow p-4 flex items-center gap-3">
      <div className="text-2xl flex-shrink-0">🌙</div>
      <p className="flex-1 min-w-0 text-white/85 text-[13px] font-bold">
        {"You haven't done today's Bible reading yet"}
      </p>
      <button
        className={`tb-btn px-4 py-2 text-[13px] flex-shrink-0 ${PRESS}`}
        onClick={() => onNavigate("/bible")}
      >
        {"Read Now"}
      </button>
      <button
        aria-label="Close"
        className="text-white/40 text-lg px-1 flex-shrink-0"
        onClick={() => {
          dismissEveningBannerToday();
          setVisible(false);
        }}
      >
        ✕
      </button>
    </div>
  );
}

function getPlayerName() { return localStorage.getItem("playerName") || ""; }

// Real meme images hosted on Firebase (same as old app). This array is the
// daily meme audit's source of truth — do not reorder or trim it here.
const MEME_BASE_URL = "https://teens-bible-94271.web.app/memes/";
const memeUrls = [
    "meme_001.jpg",
    "meme_002.jpg",
    "meme_003.jpg",
    "meme_005.jpg",
    "meme_007.jpg",
    "meme_010.jpg",
    "meme_011.webp",
    "meme_013.webp",
    "meme_014.jpg",
    "meme_015.jpg",
    "meme_016.jpg",
    "meme_017.webp",
    "meme_018.jpg",
    "meme_021.jpg",
    "meme_025.jpg",
    "meme_026.jpg",
    "meme_027.jpeg",
    "meme_028.jpg",
    "meme_030.jpg",
    "meme_031.jpg",
    "meme_032.jpg",
    "meme_035.jpeg",
    "meme_039.jpg",
    "meme_040.jpg",
    "meme_041.webp",
    "meme_042.jpg",
    "meme_043.jpg",
    "meme_044.jpg",
    "meme_045.jpg",
    "meme_046.jpeg",
    "meme_047.jpeg",
    "meme_048.png",
    "meme_049.jpg",
    "meme_050.jpg",
    "meme_051.webp",
    "meme_054.jpg",
    "meme_055.jpg",
    "meme_056.jpg",
    "meme_059.jpg",
    "meme_060.jpg",
    "meme_064.jpg",
    "meme_067.jpg",
    "meme_068.jpg",
    "meme_069.jpg",
    "meme_070.jpg",
    "meme_071.jpg",
    "meme_072.jpg",
    "meme_073.jpg",
    "meme_074.jpg",
    "meme_076.jpg",
    "meme_077.jpg",
    "meme_079.jpg",
    "meme_080.jpg",
    "meme_081.jpeg",
    "meme_083.jpg",
    "meme_084.jpg",
    "meme_085.jpg",
    "meme_086.jpg",
    "meme_088.jpg",
    "meme_089.jpg",
    "meme_090.jpg",
    "meme_093.jpg",
    "meme_094.jpg",
    "meme_096.jpg",
    "meme_097.jpg",
    "meme_098.jpg",
    "meme_099.jpg",
    "meme_100.jpg",
    "meme_104.jpg",
    "meme_105.jpg",
    "meme_107.jpg",
    "meme_108.webp",
    "meme_109.jpg",
    "meme_110.jpg",
    "meme_111.jpg",
    "meme_112.jpg",
    "meme_113.jpg",
    "meme_114.jpg",
    "meme_115.jpg",
    "meme_116.jpg",
    "meme_117.jpg",
    "meme_118.jpg",
    "meme_119.jpg",
    "meme_120.jpg",
    "meme_121.jpg",
    "meme_122.jpg",
    "meme_123.jpg",
    "meme_124.jpg"
  ];

function getDailyMemeFilename(): string {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  return memeUrls[dayOfYear % memeUrls.length];
}

// ─── Hero companion (Slice 4) ────────────────────────────────────────────────
// Your unlocked hero walks with you: key verse + one real-life challenge a
// day. "I did it" is self-reported (the app cannot see real life) and pays
// +10 gems once a day through economy, whatever hero is chosen.
function HeroCompanionCard({ onNavigate }: { onNavigate: (p: string) => void }) {
  const hero = getMyHero();
  const [, setTick] = useState(0);
  if (!hero) {
    return (
      <button
        onClick={() => onNavigate("/heroes")}
        className={`tb-panel tb-panel-glow flex w-full items-center gap-3.5 p-4 text-left ${PRESS}`}
        aria-label="Pick your hero"
        data-testid="hero-pick-card"
      >
        <span className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-3xl ring-1 ring-amber-300/40" aria-hidden>
          ⚔️
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-black text-white">Pick your hero</span>
          <span className="block text-xs font-bold text-white/50">Read a hero's story to unlock them + their games</span>
        </span>
        <span className="text-lg font-black text-amber-200" aria-hidden>›</span>
      </button>
    );
  }
  const done = isChallengeDoneToday();
  const challenge = todaysChallenge(hero);
  return (
    <section
      className="relative overflow-hidden rounded-[24px] p-4 ring-1 ring-white/15"
      style={{ background: hero.gradient }}
      aria-label={`${hero.name} is with you today`}
      data-testid="hero-companion-card"
    >
      <div className="absolute -right-3 -top-5 text-[88px] leading-none opacity-20 select-none" aria-hidden>
        {hero.emoji}
      </div>
      <div className="relative flex items-start gap-3.5">
        <button
          onClick={() => onNavigate("/heroes")}
          className={`flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-black/25 text-3xl ring-2 ring-amber-300/70 ${PRESS}`}
          aria-label={`Open ${hero.name}`}
        >
          {hero.emoji}
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-black leading-tight text-white">{hero.name} is with you today</p>
          <p className="mt-0.5 text-[13px] font-bold leading-snug text-white/85">
            “{hero.verse}” <span className="text-white/55">· {hero.verseRef}</span>
          </p>
          <p className="mt-2.5 text-[13px] font-black leading-snug text-amber-100">
            🎯 {challenge}
          </p>
          {done ? (
            <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3.5 py-1.5 text-[13px] font-black text-emerald-950">
              ✓ Done today
            </span>
          ) : (
            <button
              onClick={() => {
                markChallengeDoneToday(hero.id);
                const result = claimQuestReward("hero-challenge", 10);
                if (navigator.vibrate) navigator.vibrate([40, 30, 60]);
                queuedToast.success(
                  result.awarded > 0
                    ? `${hero.emoji} ${hero.name} is proud of you! +${result.awarded} 💎`
                    : `${hero.emoji} Done! (daily gem cap reached)`,
                  { duration: 3000, style: { bottom: "5rem" } },
                );
                setTick((t) => t + 1);
              }}
              className={`tb-btn mt-2.5 px-5 py-2 text-sm ${PRESS}`}
              data-testid="hero-challenge-done"
            >
              I did it · +10 💎
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const [, setLocation] = useLocation();
  const playerName = getPlayerName();
  // Re-derive everything from storage on any data change (quest progress,
  // claims, collection, keep-reading target all read real records).
  const [, setTick] = useState(0);
  const bump = () => setTick((t) => t + 1);

  useEffect(() => {
    const onStorage = () => bump();
    window.addEventListener("storage", onStorage as any);
    window.addEventListener("teensBibleDataChanged", bump as any);
    window.addEventListener("gems-changed", bump as any);
    window.addEventListener("sync-restored", bump as any);
    const iv = setInterval(bump, 3000);
    return () => {
      window.removeEventListener("storage", onStorage as any);
      window.removeEventListener("teensBibleDataChanged", bump as any);
      window.removeEventListener("gems-changed", bump as any);
      window.removeEventListener("sync-restored", bump as any);
      clearInterval(iv);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const today = toLocalDateKey();
  const keepReading = getKeepReadingTarget();
  const verse = getTodaysVerse();
  const amenDone = getAmenDoneToday(today);
  const questProgress = getQuestProgress(today);
  const questClaims = getEconomy(today).daily.questClaims;
  const streak = getReadingStreak();

  // Claim quest rewards the moment progress shows a quest complete.
  // claimQuestReward is once-per-quest-per-day, so re-renders and the
  // 3s refresh tick cannot double-pay.
  const claimingRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const quest of DAILY_QUESTS) {
      const done = (questProgress[quest.id] || 0) >= quest.goal;
      if (!done || questClaims.includes(quest.id) || claimingRef.current.has(quest.id)) continue;
      claimingRef.current.add(quest.id);
      const result = claimQuestReward(quest.id, quest.gems, today);
      if (!result.alreadyClaimed) {
        if (navigator.vibrate) navigator.vibrate([40, 30, 60]);
        queuedToast.success(
          result.awarded > 0
            ? `${quest.emoji} ${quest.title} done! +${result.awarded} 💎`
            : `${quest.emoji} ${quest.title} done! (daily gem cap reached)`,
          { duration: 3000, style: { bottom: "5rem" } },
        );
      }
      bump();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(questProgress), questClaims.join(","), today]);

  const [sharingVerse, setSharingVerse] = useState(false);
  const handleShareVerse = async () => {
    if (sharingVerse) return;
    setSharingVerse(true);
    try {
      const how = await shareVerseCard(verse);
      queuedToast.success(how === "shared" ? "Verse card shared! 📤" : "Verse card saved! 📥", { style: { bottom: "5rem" } });
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        queuedToast.error("Could not share the verse card", { style: { bottom: "5rem" } });
      }
    } finally {
      setSharingVerse(false);
    }
  };

  const memeFilename = getDailyMemeFilename();
  const memeUrl = MEME_BASE_URL + memeFilename;
  const collectedCount = getHomeState().collectedMemes.filter((f) => memeUrls.includes(f)).length;
  const [memeFullscreen, setMemeFullscreen] = useState(false);
  const [memeLoaded, setMemeLoaded] = useState(false);
  const [memeError, setMemeError] = useState(false);
  const [reactions, setReactions] = useState<Record<string, number>>(() => {
    try { return safeParseJSON<any>("memeReactions", {}); } catch { return {}; }
  });
  const [userReaction, setUserReaction] = useState<string | null>(() => localStorage.getItem("memeUserReaction_" + toLocalDateKey()));
  const handleReaction = (emoji: string) => {
    const newReactions = { ...reactions };
    if (userReaction) { newReactions[userReaction] = Math.max(0, (newReactions[userReaction] || 1) - 1); }
    if (userReaction === emoji) {
      setUserReaction(null);
      localStorage.removeItem("memeUserReaction_" + today);
    } else {
      newReactions[emoji] = (newReactions[emoji] || 0) + 1;
      setUserReaction(emoji);
      localStorage.setItem("memeUserReaction_" + today, emoji);
      // Reacting collects today's meme (Collected n/88).
      collectMeme(memeFilename);
    }
    setReactions(newReactions);
    localStorage.setItem("memeReactions", JSON.stringify(newReactions));
    window.dispatchEvent(new CustomEvent("teensBibleDataChanged"));
    bump();
  };

  const equipped = getEquipped();
  const equippedPet = PETS.find(p => p.id === equipped.pet);
  const [petState, setPetState] = useState(getPetState);
  useEffect(() => {
    const handler = () => setPetState(getPetState());
    window.addEventListener("pet-state-changed", handler);
    return () => window.removeEventListener("pet-state-changed", handler);
  }, []);

  const [accountLinked, setAccountLinked] = useState(() => isLinkedToGoogle() || isLinkedToApple());
  useEffect(() => {
    const checkLinked = () => {
      if (isLinkedToGoogle() || isLinkedToApple()) setAccountLinked(true);
    };
    const t1 = setTimeout(checkLinked, 500);
    const t2 = setTimeout(checkLinked, 1500);
    const t3 = setTimeout(checkLinked, 3000);
    window.addEventListener("auth-changed", checkLinked);
    return () => {
      clearTimeout(t1); clearTimeout(t2); clearTimeout(t3);
      window.removeEventListener("auth-changed", checkLinked);
    };
  }, []);
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    const dismissed = localStorage.getItem("syncBannerDismissed");
    if (!dismissed) return false;
    return Date.now() - parseInt(dismissed) < 3 * 24 * 60 * 60 * 1000;
  });
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [linkingApple, setLinkingApple] = useState(false);

  useEffect(() => {
    if (linkingGoogle || linkingApple) {
      localStorage.setItem("authLinking", "1");
      window.dispatchEvent(new CustomEvent("auth-linking-started"));
      const t = setTimeout(() => {
        setLinkingGoogle(false);
        setLinkingApple(false);
        localStorage.removeItem("authLinking");
        window.dispatchEvent(new CustomEvent("auth-linking-ended"));
        queuedToast.error("Sign-in timed out, please try again", { duration: 2500, style: { bottom: "5rem" } });
      }, 5000);
      return () => {
        clearTimeout(t);
      };
    } else {
      localStorage.removeItem("authLinking");
      window.dispatchEvent(new CustomEvent("auth-linking-ended"));
    }
  }, [linkingGoogle, linkingApple]);

  useEffect(() => {
    return () => {
      localStorage.removeItem("authLinking");
    };
  }, []);

  const handleBannerLinkGoogle = async () => {
    setLinkingGoogle(true);
    try {
      const result = await linkOrSignInWithGoogle();
      if (result.success) {
        setAccountLinked(true);
        celebrateLogin();
        queuedToast.success(result.type === "linked" ? "Account linked! Your data is now protected." : "Signed in with Google!", { duration: 2500, style: { bottom: "5rem" } });
      } else if (result.message && !result.message.toLowerCase().includes("cancel")) {
        queuedToast.error(result.message || "Failed to link account", { duration: 2500, style: { bottom: "5rem" } });
      }
    } catch {
      queuedToast.error("Something went wrong", { duration: 2500, style: { bottom: "5rem" } });
    } finally {
      setLinkingGoogle(false);
    }
  };
  const handleBannerLinkApple = async () => {
    setLinkingApple(true);
    try {
      const result = await linkOrSignInWithApple();
      if (result.success) {
        setAccountLinked(true);
        celebrateLogin();
        queuedToast.success(result.type === "linked" ? "Account linked! Your data is now protected." : "Signed in with Apple!", { duration: 2500, style: { bottom: "5rem" } });
      } else if (result.message && !result.message.toLowerCase().includes("cancel")) {
        queuedToast.error(result.message || "Failed to link account", { duration: 2500, style: { bottom: "5rem" } });
      }
    } catch {
      queuedToast.error("Something went wrong", { duration: 2500, style: { bottom: "5rem" } });
    } finally {
      setLinkingApple(false);
    }
  };
  const handleDismissBanner = () => {
    setBannerDismissed(true);
    localStorage.setItem("syncBannerDismissed", String(Date.now()));
  };

  const scrollToId = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleQuestTap = (questId: string) => {
    if (questId === "daily-bread") {
      setLocation(`/bible/${bookSlug(keepReading.book)}/${keepReading.chapter}`);
    } else if (questId === "quiz-whiz") {
      setLocation(`/bible/${bookSlug(keepReading.book)}/${keepReading.chapter}?view=quiz`);
    } else if (questId === "amen-x3") {
      scrollToId("todays-verse");
    } else if (questId === "meme-react") {
      scrollToId("todays-meme");
    }
  };

  const quickActions = [
    {
      label: "Quiz",
      emoji: "🧠",
      onClick: () => setLocation(`/bible/${bookSlug(keepReading.book)}/${keepReading.chapter}?view=quiz`),
    },
    {
      label: "Devotion",
      emoji: "🕯️",
      onClick: () => setLocation(`/bible/${bookSlug(keepReading.book)}/${keepReading.chapter}?view=devotion`),
    },
    { label: "Friends", emoji: "👥", onClick: () => setLocation("/leaderboard") },
    { label: "Map", emoji: "🗺️", onClick: () => setLocation("/bible-map") },
  ];

  return (
    <div className="teenz-page space-y-4">
      {(linkingApple || linkingGoogle) && (
        <div data-auth-linking="true" className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center gap-4">
          <svg className="animate-spin h-10 w-10 tb-gold-text" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
          <p className="text-white text-sm font-medium">
            {linkingApple ? "Connecting to Apple..." : "Connecting to Google..."}
          </p>
          <p className="text-white/60 text-xs">Please wait, this may take a moment</p>
        </div>
      )}

      {/* Greeting — one line, no stat bar */}
      <div className="flex items-center justify-between pt-1">
        <h1 className="tb-title text-[28px] leading-tight truncate">
          {playerName ? `Hey ${playerName}! 👋` : "Hey there! 👋"}
        </h1>
        {streak > 0 && (
          <span className="flex-shrink-0 ml-3 rounded-full border border-orange-300/40 bg-orange-500/15 px-3 py-1 text-sm font-black text-orange-200">
            🔥 {streak}
          </span>
        )}
      </div>

      <ReminderOptInCard />
      <EveningBanner onNavigate={setLocation} />

      {/* Keep Reading — the one big door into today's reading */}
      <button
        onClick={() => setLocation(`/bible/${bookSlug(keepReading.book)}/${keepReading.chapter}`)}
        className={`relative w-full overflow-hidden rounded-[24px] border border-amber-300/40 text-left shadow-[0_18px_36px_rgba(0,0,0,0.45),0_0_28px_rgba(255,190,70,0.22)] ${PRESS}`}
        style={{ background: "linear-gradient(135deg,#2b1d5e 0%,#4c1d95 45%,#92400e 130%)" }}
        aria-label={`${keepReading.isFirst ? "Start Reading" : "Continue Reading"} ${keepReading.book} ${keepReading.chapter}`}
      >
        <div className="absolute -right-6 -top-8 text-[120px] leading-none opacity-25 select-none" aria-hidden>📖</div>
        <div className="relative p-5">
          <p className="text-[11px] font-black uppercase tracking-[0.18em] text-amber-200/90">
            {keepReading.isFirst ? "Start Reading" : "Continue Reading"}
          </p>
          <p className="tb-title mt-1 text-4xl">{keepReading.book} {keepReading.chapter}</p>
          <span className="tb-btn mt-4 inline-flex items-center gap-2 px-5 py-2.5 text-sm">
            ▶ {keepReading.isFirst ? "Start" : "Keep going"}
          </span>
        </div>
      </button>

      {/* Hero companion — verse + today's challenge */}
      <HeroCompanionCard onNavigate={setLocation} />

      {/* Today's Quests */}
      <section aria-label="Today's Quests">
        <h2 className="tb-title text-xl mb-2">🎯 Today's Quests</h2>
        <div className="grid grid-cols-2 gap-3">
          {DAILY_QUESTS.map((quest) => {
            const progress = Math.min(questProgress[quest.id] || 0, quest.goal);
            const done = progress >= quest.goal;
            return (
              <button
                key={quest.id}
                onClick={() => handleQuestTap(quest.id)}
                className={`tb-panel tb-panel-glow relative overflow-hidden p-3.5 text-left ${PRESS} ${done ? "border-emerald-300/50" : ""}`}
                aria-label={`${quest.title}: ${quest.hint}, ${progress} of ${quest.goal}, reward ${quest.gems} gems${done ? ", done" : ""}`}
              >
                <div className="flex items-start justify-between">
                  <span className="text-3xl leading-none" aria-hidden>{quest.emoji}</span>
                  {done ? (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400 text-sm font-black text-emerald-950">✓</span>
                  ) : (
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-black text-amber-200">+{quest.gems} 💎</span>
                  )}
                </div>
                <p className="mt-2 text-[15px] font-black leading-tight text-white">{quest.title}</p>
                <p className="text-xs font-bold text-white/50">{quest.hint}</p>
                <div className="mt-2.5 flex gap-1" aria-hidden>
                  {Array.from({ length: quest.goal }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 flex-1 rounded-full ${i < progress ? "bg-emerald-400" : "bg-white/15"}`}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Today's Verse + Amen moments */}
      <section id="todays-verse" aria-label="Today's Verse" className="tb-panel tb-panel-glow overflow-hidden">
        <button
          onClick={() => setLocation(`/bible/${bookSlug(verse.book)}/${verse.chapter}`)}
          className={`relative block w-full p-5 text-left ${PRESS}`}
          style={{ background: "linear-gradient(150deg,rgba(76,29,149,0.55),rgba(20,26,51,0.2) 60%,rgba(146,64,14,0.35))" }}
          aria-label={`Today's verse, ${verse.ref}. Tap to read the chapter.`}
        >
          <div className="absolute right-4 top-4 text-5xl opacity-90" aria-hidden>{verse.emoji}</div>
          <p className="text-[11px] font-black uppercase tracking-[0.18em] text-amber-200/90">✨ Today's Verse</p>
          <p className="mt-2 pr-14 text-[19px] font-extrabold leading-snug text-white">{verse.text}</p>
          <p className="tb-gold-text mt-3 text-sm font-black">{verse.ref} ›</p>
        </button>
        <div className="flex flex-wrap items-center gap-2 px-4 pb-4 pt-1">
          {AMEN_TARGETS.map((target) => {
            const done = amenDone.includes(target.id);
            return (
              <button
                key={target.id}
                onClick={() => { toggleAmenToday(target.id, today); bump(); }}
                aria-pressed={done}
                className={`rounded-full border px-3 py-2 text-[13px] font-extrabold ${PRESS} ${
                  done
                    ? "border-emerald-300/60 bg-emerald-400/20 text-emerald-100"
                    : "border-white/20 bg-white/5 text-white/85"
                }`}
              >
                {target.emoji} {target.label}{done ? " ✓" : ""}
              </button>
            );
          })}
          <button
            onClick={handleShareVerse}
            disabled={sharingVerse}
            className={`tb-btn ml-auto px-4 py-2 text-[13px] disabled:opacity-50 ${PRESS}`}
          >
            {sharingVerse ? "Making card..." : "📤 Share"}
          </button>
        </div>
      </section>

      {/* Account backup — below the daily loop, dismissible, hidden when linked */}
      {!accountLinked && !bannerDismissed && (
        <div className="relative overflow-hidden rounded-[20px] border border-amber-300/25 bg-gradient-to-br from-amber-300/18 via-white/7 to-orange-500/10 p-3.5 shadow-[0_12px_30px_rgba(0,0,0,0.15)] backdrop-blur-xl">
          <button onClick={handleDismissBanner} aria-label="Dismiss" className="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-full bg-black/20 text-white/70 hover:text-white hover:bg-black/30 text-sm leading-none transition-colors">✕</button>
          <div className="flex items-start gap-3">
            <div className="text-2xl mt-0.5">⚠️</div>
            <div className="flex-1 pr-4">
              <h3 className="text-amber-100 font-black text-sm">Back up your progress</h3>
              <p className="text-white/65 text-xs mt-1">Link an account to save your Bible journey across devices.</p>
              <div className="flex gap-2 mt-3">
                <button
                  onClick={handleBannerLinkGoogle}
                  disabled={linkingGoogle || linkingApple}
                  className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white text-gray-800 text-xs font-semibold hover:bg-gray-100 disabled:opacity-50 ${PRESS}`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                  {linkingGoogle ? "Signing in..." : "Google"}
                </button>
                <button
                  onClick={handleBannerLinkApple}
                  disabled={linkingGoogle || linkingApple}
                  className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-black text-white text-xs font-semibold border border-gray-600/50 hover:bg-gray-900 disabled:opacity-50 ${PRESS}`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/></svg>
                  {linkingApple ? "Signing in..." : "Apple"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bible Meme of the Day — hidden entirely if the image fails to load */}
      {!memeError && (
      <section id="todays-meme" aria-label="Bible Meme of the Day" className="tb-panel tb-panel-glow p-4 overflow-hidden">
        <div className="flex items-center justify-between mb-2">
          <span className="text-white font-bold text-sm">😂 BIBLE MEME OF THE DAY</span>
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-black text-amber-200">
            Collected {collectedCount}/{memeUrls.length}
          </span>
        </div>
        <div className="rounded-xl overflow-hidden border border-[#8a530f]/30 relative cursor-pointer" onClick={() => setMemeFullscreen(true)}>
          {!memeLoaded && <div className="w-full h-64 bg-black/40 animate-pulse rounded-xl" />}
          <img
            src={memeUrl}
            alt="Bible Meme of the Day"
            className={`w-full h-auto rounded-xl ${memeLoaded ? '' : 'absolute opacity-0'}`}
            loading="lazy"
            onLoad={() => setMemeLoaded(true)}
            onError={() => setMemeError(true)}
          />
          {memeLoaded && <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-sm rounded-full px-2 py-1 flex items-center gap-1 text-[10px] text-white/70 pointer-events-none"><span>🔍</span> Tap to view</div>}
        </div>
        <div className="flex justify-center gap-3 mt-3">
          {["😂", "🔥", "💀", "🙏"].map(emoji => (
            <button key={emoji} onClick={() => handleReaction(emoji)} aria-pressed={userReaction === emoji} className={`flex items-center gap-1 px-3 py-1.5 rounded-full border text-sm ${PRESS} ${userReaction === emoji ? 'tb-btn border-[#fff0a7] scale-110' : 'tb-soft-button'}`}>
              <span>{emoji}</span>
              {(reactions[emoji] || 0) > 0 && <span className="text-xs text-white/70">{reactions[emoji]}</span>}
            </button>
          ))}
        </div>
      </section>
      )}

      {/* Meme Fullscreen Viewer */}
      {memeFullscreen && (
        <div className="fixed inset-0 z-[9999] bg-black/95 flex flex-col items-center justify-center" data-meme-fullscreen="true" onClick={() => setMemeFullscreen(false)}>
          <div className="flex-1 flex items-center justify-center w-full px-4 pt-4 pb-2 relative" onClick={(e) => e.stopPropagation()}>
            <img src={memeUrl} alt="Bible Meme of the Day" className="max-w-full max-h-[72vh] object-contain rounded-xl shadow-2xl" onError={() => setMemeError(true)} />
          </div>
          <div className="w-full flex flex-col items-center gap-3 px-4 pb-6 pt-2 relative z-[10000]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-md border border-white/15 px-2 py-2 shadow-lg relative z-[10000]">
              <button
                onClick={() => setMemeFullscreen(false)}
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white text-lg transition-all active:scale-95 relative z-[10001]"
                aria-label="Close"
              >
                ✕
              </button>
              <div className="w-px h-6 bg-white/15" />
              <button
                onClick={async () => {
                  try {
                    if (isNativePlatform()) {
                      const ext = memeUrl.split('.').pop() || 'jpg';
                      const fileName = `bible-meme-${Date.now()}.${ext}`;
                      await Filesystem.downloadFile({
                        url: memeUrl,
                        path: fileName,
                        directory: Directory.Cache,
                      });
                      const fileUri = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
                      await Share.share({
                        title: '😂 Bible Meme of the Day',
                        text: 'Check out this Bible meme from Teenz Bible!',
                        files: [fileUri.uri],
                      });
                      queuedToast.success('Shared successfully!', { style: { bottom: "5rem" } });
                    } else if (navigator.share) {
                      const response = await fetch(memeUrl);
                      const blob = await response.blob();
                      const file = new File([blob], 'bible-meme.jpg', { type: blob.type });
                      await navigator.share({ title: '😂 Bible Meme of the Day', text: 'Check out this Bible meme from Teenz Bible!', files: [file] });
                      queuedToast.success('Shared successfully!', { style: { bottom: "5rem" } });
                    } else {
                      await navigator.clipboard.writeText(memeUrl);
                      queuedToast.success('Link copied to clipboard!', { style: { bottom: "5rem" } });
                    }
                  } catch (err: any) {
                    if (err?.name !== 'AbortError') {
                      try { await navigator.clipboard.writeText(memeUrl); queuedToast.success('Link copied to clipboard!', { style: { bottom: "5rem" } }); } catch { queuedToast.error('Could not share', { style: { bottom: "5rem" } }); }
                    }
                  }
                }}
                className="px-4 h-10 rounded-full tb-btn text-white font-semibold text-sm flex items-center gap-1.5 transition-all active:scale-95 relative z-[10001]"
              >
                <span>📤</span> Share
              </button>
              <button
                onClick={async () => {
                  try {
                    if (isNativePlatform()) {
                      await SaveToPhotos.savePhoto({ url: memeUrl });
                      queuedToast.success('Saved to Photos! 📥', { style: { bottom: "5rem" } });
                    } else {
                      const response = await fetch(memeUrl);
                      const blob = await response.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `bible-meme-${new Date().toISOString().split('T')[0]}.jpg`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                      queuedToast.success('Meme saved! 📥', { style: { bottom: "5rem" } });
                    }
                  } catch (err: any) {
                    console.error('Save meme error:', err);
                    queuedToast.error('Could not save meme. Please allow photo access in Settings.', { style: { bottom: "5rem" } });
                  }
                }}
                className="px-4 h-10 rounded-full tb-soft-button text-white font-semibold text-sm flex items-center gap-1.5 transition-all active:scale-95 relative z-[10001]"
              >
                <span>💾</span> Save
              </button>
            </div>
            <p className="text-white/40 text-[11px]">Tap outside to close</p>
          </div>
        </div>
      )}

      {/* Pet companion + quick actions (real buttons, no mockup image) */}
      <section aria-label="Pet and quick actions" className="pb-24">
        <div className="grid grid-cols-[0.92fr_2fr] items-stretch gap-3">
          <button onClick={() => setLocation("/profile")} className={`w-full ${PRESS}`} aria-label="Your pet">
            <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border-2 border-amber-400/70 bg-gradient-to-b from-[#2a1f0d] to-[#14100a] p-2 drop-shadow-[0_10px_12px_rgba(0,0,0,0.6)]">
              {equippedPet && getPetCardArt(equippedPet.id.replace("pet_", "")) ? (
                <img src={getPetCardArt(equippedPet.id.replace("pet_", ""))!} alt={equippedPet.name} className="w-full aspect-square object-contain" />
              ) : (
                <span className="text-4xl py-4">{equippedPet?.petEmoji || "🐾"}</span>
              )}
              <p className="text-white text-sm font-extrabold leading-tight mt-1 truncate max-w-full">{equippedPet?.name || "Pet"}</p>
              <p className={`text-xs font-bold capitalize ${petState.mood === "happy" ? "text-emerald-300" : petState.mood === "hungry" ? "text-amber-300" : "text-sky-300"}`}>
                {petState.mood} {getPetMoodEmoji(petState.mood)}
              </p>
            </div>
          </button>
          <div className="grid grid-cols-2 gap-3">
            {quickActions.map((action) => (
              <button
                key={action.label}
                onClick={action.onClick}
                className={`tb-panel tb-panel-glow flex flex-col items-center justify-center gap-1 p-3 ${PRESS}`}
                aria-label={action.label}
              >
                <span className="text-3xl leading-none" aria-hidden>{action.emoji}</span>
                <span className="text-sm font-extrabold text-white">{action.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
