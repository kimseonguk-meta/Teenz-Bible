import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import Leaderboard from "./Leaderboard";
import { BOOK_BADGES, TOTAL_CHAPTERS } from "@/data/bookBadges";
import { HEROES } from "@/data/heroes";
import { chaptersReadOf, getHeroState, starsForScore, unlockedHeroes } from "@/lib/heroState";
import { getHomeState } from "@/lib/homeState";
import { safeParseJSON } from "@/lib/safeStorage";

// Trophies (Slice 6, Dec 28 2026): the old Ranking tab, re-centered on
// your own road. Book badges (66 books), streak, chapters, quiz and
// mini-game stars come first, picture-and-number style. Group ranking
// still exists, absorbed as the second segment — friends are there when
// you want them, never the front door.
const PRESS =
  "transition-transform duration-100 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100";

type Segment = "mine" | "groups";

interface MyStats {
  chaptersRead: number;
  booksDone: number;
  streak: number;
  longestStreak: number;
  quizTotal: number;
  quizCorrect: number;
  gameStars: number;
  gamesPlayed: number;
  heroesUnlocked: number;
  memesCollected: number;
}

function readStats(): MyStats {
  const streak = safeParseJSON<any>("teensBibleDailyStreak", {});
  const quiz = safeParseJSON<any[]>("quizHistory", []);
  const heroState = getHeroState();
  let gameStars = 0;
  let gamesPlayed = 0;
  for (const hero of HEROES) {
    for (const game of hero.games) {
      const best = heroState.bestScores[game.id] || 0;
      if (best > 0) {
        gamesPlayed += 1;
        gameStars += starsForScore(game.stars, best, true);
      }
    }
  }
  let chaptersRead = 0;
  let booksDone = 0;
  for (const badge of BOOK_BADGES) {
    const read = new Set(chaptersReadOf(badge.book).filter((c) => c >= 1 && c <= badge.chapters)).size;
    chaptersRead += read;
    if (read >= badge.chapters) booksDone += 1;
  }
  const quizList = Array.isArray(quiz) ? quiz : [];
  return {
    chaptersRead,
    booksDone,
    streak: typeof streak?.currentStreak === "number" ? streak.currentStreak : 0,
    longestStreak: typeof streak?.longestStreak === "number" ? streak.longestStreak : 0,
    quizTotal: quizList.length,
    quizCorrect: quizList.filter((q) => q?.correct).length,
    gameStars,
    gamesPlayed,
    heroesUnlocked: unlockedHeroes().length,
    memesCollected: getHomeState().collectedMemes.length,
  };
}

function StatTile({ emoji, value, label }: { emoji: string; value: string; label: string }) {
  return (
    <div className="tb-panel tb-panel-glow p-3 text-center">
      <div className="text-2xl leading-none" aria-hidden>{emoji}</div>
      <div className="mt-1.5 text-lg font-black leading-none text-white">{value}</div>
      <div className="mt-1 text-[10px] font-bold text-white/50">{label}</div>
    </div>
  );
}

export default function Trophies() {
  const [segment, setSegment] = useState<Segment>("mine");
  const [testament, setTestament] = useState<"OT" | "NT">("NT");
  const [, setLocation] = useLocation();
  const [, setTick] = useState(0);

  // Re-read records when sync restores or local data changes, so badges
  // never show stale progress after reading in another tab.
  useEffect(() => {
    const refresh = () => setTick((t) => t + 1);
    window.addEventListener("sync-restored", refresh);
    window.addEventListener("teensBibleDataChanged", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("sync-restored", refresh);
      window.removeEventListener("teensBibleDataChanged", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  // Read fresh each render: records are local and cheap, and the tick
  // listeners above re-render when sync or another tab changes them.
  const liveStats = readStats();

  const badges = BOOK_BADGES.filter((b) => b.testament === testament).map((badge) => {
    const read = new Set(chaptersReadOf(badge.book).filter((c) => c >= 1 && c <= badge.chapters)).size;
    return { ...badge, read, done: read >= badge.chapters };
  });
  const nextBadge = BOOK_BADGES.map((badge) => {
    const read = new Set(chaptersReadOf(badge.book).filter((c) => c >= 1 && c <= badge.chapters)).size;
    return { ...badge, read };
  })
    .filter((b) => b.read > 0 && b.read < b.chapters)
    .sort((a, b) => b.read / b.chapters - a.read / a.chapters)[0];

  const quizPct = liveStats.quizTotal > 0 ? Math.round((liveStats.quizCorrect / liveStats.quizTotal) * 100) : 0;
  const nothingYet = liveStats.chaptersRead === 0;

  return (
    <div className="px-4 pt-6 pb-4">
      <div className="text-center">
        <div className="text-5xl leading-none" aria-hidden>🏆</div>
        <h1 className="tb-title mt-2 text-3xl">Trophies</h1>
        <p className="mt-1 text-xs font-bold text-white/55">Your road, at your pace</p>
      </div>

      {/* Segment: mine first, groups second */}
      <div className="neon-card mt-4 grid grid-cols-2 gap-1 p-1" role="tablist" aria-label="Trophies sections">
        <button
          role="tab"
          aria-selected={segment === "mine"}
          data-testid="trophies-segment-mine"
          onClick={() => setSegment("mine")}
          className={`rounded-xl py-3 text-sm font-black ${PRESS} ${segment === "mine" ? "tb-btn text-white" : "tb-soft-button text-white/70"}`}
        >
          🏆 My Trophies
        </button>
        <button
          role="tab"
          aria-selected={segment === "groups"}
          data-testid="trophies-segment-groups"
          onClick={() => setSegment("groups")}
          className={`rounded-xl py-3 text-sm font-black ${PRESS} ${segment === "groups" ? "tb-btn text-white" : "tb-soft-button text-white/70"}`}
        >
          👥 Groups
        </button>
      </div>

      {segment === "groups" ? (
        <Leaderboard embedded />
      ) : (
        <div className="mt-4 space-y-4">
          {/* Personal records, picture + number */}
          <div className="grid grid-cols-3 gap-2.5">
            <StatTile emoji="🔥" value={String(liveStats.streak)} label="Day streak" />
            <StatTile emoji="📖" value={String(liveStats.chaptersRead)} label="Chapters" />
            <StatTile emoji="🏅" value={`${liveStats.booksDone}/66`} label="Book badges" />
            <StatTile emoji="🧠" value={liveStats.quizTotal > 0 ? `${quizPct}%` : "—"} label={`Quiz · ${liveStats.quizTotal} played`} />
            <StatTile emoji="⭐" value={`${liveStats.gameStars}/108`} label={`Game stars · ${liveStats.gamesPlayed}/36`} />
            <StatTile emoji="⚔️" value={`${liveStats.heroesUnlocked}/12`} label="Heroes" />
          </div>

          {/* Overall road */}
          <div className="tb-panel tb-panel-glow p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-white">Whole Bible</span>
              <span className="text-sm font-black text-amber-200">
                {liveStats.chaptersRead.toLocaleString()} / {TOTAL_CHAPTERS.toLocaleString()}
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300"
                style={{ width: `${Math.min(100, (liveStats.chaptersRead / TOTAL_CHAPTERS) * 100)}%` }}
              />
            </div>
            {liveStats.longestStreak > liveStats.streak && (
              <p className="mt-2 text-[11px] font-bold text-white/50">Best streak: {liveStats.longestStreak} days 🔥</p>
            )}
            {liveStats.memesCollected > 0 && (
              <p className="mt-1 text-[11px] font-bold text-white/50">😂 Memes collected: {liveStats.memesCollected}/88</p>
            )}
          </div>

          {nothingYet ? (
            <div className="tb-panel tb-panel-glow p-5 text-center">
              <div className="text-4xl" aria-hidden>🌱</div>
              <p className="mt-2 text-sm font-black text-white">Your first badge is waiting</p>
              <p className="mt-1 text-xs font-bold text-white/55">
                Finish one book — Ruth is only 4 chapters — and its badge lights up here.
              </p>
              <button
                onClick={() => setLocation("/bible")}
                className={`tb-btn mt-3 px-5 py-2.5 text-sm ${PRESS}`}
              >
                Start reading 📖
              </button>
            </div>
          ) : nextBadge ? (
            <button
              onClick={() => setLocation(`/bible/${nextBadge.book.toLowerCase().replace(/ /g, "-")}`)}
              className={`tb-panel tb-panel-glow flex w-full items-center gap-3.5 p-4 text-left ${PRESS}`}
              aria-label={`Keep reading ${nextBadge.book}`}
            >
              <span className="tb-medallion h-14 w-14 text-3xl" aria-hidden>{nextBadge.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-black uppercase tracking-[0.16em] text-amber-200">Closest badge</span>
                <span className="block truncate text-base font-black text-white">{nextBadge.book}</span>
                <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-white/10">
                  <span
                    className="block h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300"
                    style={{ width: `${(nextBadge.read / nextBadge.chapters) * 100}%` }}
                  />
                </span>
                <span className="mt-1 block text-[11px] font-bold text-white/55">
                  {nextBadge.read}/{nextBadge.chapters} chapters
                </span>
              </span>
              <span className="text-lg font-black text-white/70" aria-hidden>›</span>
            </button>
          ) : null}

          {/* Book badges */}
          <div>
            <div className="flex items-center justify-between">
              <h2 className="tb-gold-text text-base font-black">📚 Book Badges</h2>
              <div className="flex gap-1.5" role="tablist" aria-label="Testament">
                {(["OT", "NT"] as const).map((t) => (
                  <button
                    key={t}
                    role="tab"
                    aria-selected={testament === t}
                    onClick={() => setTestament(t)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-black ${PRESS} ${
                      testament === t ? "tb-btn text-white" : "tb-soft-button text-white/65"
                    }`}
                  >
                    {t === "OT" ? "Old · 39" : "New · 27"}
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-1 text-[11px] font-bold text-white/45">Finish a book to light its badge.</p>
            <div className="mt-3 grid grid-cols-3 gap-2.5" data-testid="book-badges">
              {badges.map((badge) => (
                <button
                  key={badge.book}
                  onClick={() => setLocation(`/bible/${badge.book.toLowerCase().replace(/ /g, "-")}`)}
                  className={`rounded-2xl p-3 text-center ${PRESS} ${
                    badge.done
                      ? "bg-amber-400/10 ring-1 ring-amber-300/50"
                      : "bg-white/[0.03] ring-1 ring-white/10"
                  }`}
                  aria-label={`${badge.book}: ${badge.read} of ${badge.chapters} chapters read${badge.done ? ", badge earned" : ""}`}
                  data-book-badge={badge.book}
                  data-done={badge.done ? "1" : "0"}
                >
                  <span
                    className={`relative mx-auto flex h-14 w-14 items-center justify-center rounded-full text-3xl ${
                      badge.done ? "tb-medallion" : "tb-medallion-dim grayscale opacity-45"
                    }`}
                    aria-hidden
                  >
                    {badge.emoji}
                    {badge.done && (
                      <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-[10px] font-black text-black">
                        ✓
                      </span>
                    )}
                  </span>
                  <span className={`mt-1.5 block truncate text-[11px] font-black ${badge.done ? "text-amber-100" : "text-white/70"}`}>
                    {badge.book}
                  </span>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
                    <span
                      className={`block h-full rounded-full ${badge.done ? "bg-amber-300" : "bg-white/40"}`}
                      style={{ width: `${(badge.read / badge.chapters) * 100}%` }}
                    />
                  </span>
                  <span className="mt-1 block text-[10px] font-bold text-white/45">
                    {badge.done ? "Badge earned 🏅" : `${badge.read}/${badge.chapters}`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
