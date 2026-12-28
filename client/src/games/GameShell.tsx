// ─── Mini-game shell (Slice 4, Dec 28 2026) ─────────────────────────────────
// Shared frame for every hero mini-game: intro (one story line + picture +
// Start — never text-heavy), play, then the result card with stars, score,
// best score and gems. Rules (Dec 17/21 decisions):
//   - unlocked hero -> play any time, unlimited runs
//   - win pays gems once per game per day, score-proportional ~27–40,
//     inside the 40/day mini-game cap and 300/day cap (economy.ts)
//   - same-day re-win pays 0, best score still updates
//   - lose pays nothing, best score still updates
//   - Play again as many times as you want

import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Hero, HeroGameDef } from "@/data/heroes";
import { awardGems } from "@/lib/economy";
import { gemsForWin, getBestScore, recordGameScore, starsForScore } from "@/lib/heroState";

export const PRESS =
  "transition-transform duration-100 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100";

export interface GameResult {
  score: number;
  won: boolean;
}

interface DoneState extends GameResult {
  stars: number;
  gemsPaid: number;
  gemsCapped: boolean;
  newBest: boolean;
  best: number;
}

export function Hearts({ n, max = 3 }: { n: number; max?: number }) {
  return (
    <span aria-label={`${n} hearts left`} className="text-lg leading-none tracking-[2px]">
      {Array.from({ length: max }).map((_, i) => (
        <span key={i} className={i < n ? "" : "opacity-25 grayscale"}>
          ❤️
        </span>
      ))}
    </span>
  );
}

export function TimerBar({ fraction }: { fraction: number }) {
  return (
    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15" aria-hidden>
      <div
        className={`h-full rounded-full transition-[width] duration-100 ease-linear ${
          fraction < 0.25 ? "bg-red-400" : "bg-amber-300"
        }`}
        style={{ width: `${Math.max(0, Math.min(1, fraction)) * 100}%` }}
      />
    </div>
  );
}

export default function GameShell({
  hero,
  game,
  onClose,
  children,
}: {
  hero: Hero;
  game: HeroGameDef;
  onClose: () => void;
  /** Render prop: call onEnd(score, won) exactly once when the run ends. */
  children: (onEnd: (result: GameResult) => void) => ReactNode;
}) {
  const [phase, setPhase] = useState<"intro" | "playing" | "done">("intro");
  const [runKey, setRunKey] = useState(0);
  const [done, setDone] = useState<DoneState | null>(null);
  const endedRef = useRef(false);
  const bestBefore = getBestScore(game.id);
  const bestStars = starsForScore(game.stars, bestBefore, bestBefore > 0);

  const handleEnd = (result: GameResult) => {
    if (endedRef.current) return;
    endedRef.current = true;
    const score = Math.max(0, Math.round(result.score));
    const newBest = recordGameScore(game.id, score);
    let gemsPaid = 0;
    let gemsCapped = false;
    if (result.won) {
      const award = awardGems(gemsForWin(score, game.maxScore), "minigame", { gameId: game.id });
      gemsPaid = award.awarded;
      gemsCapped = award.capped;
    }
    setDone({
      score,
      won: result.won,
      stars: starsForScore(game.stars, score, result.won),
      gemsPaid,
      gemsCapped,
      newBest,
      best: Math.max(bestBefore, score),
    });
    setPhase("done");
  };

  const playAgain = () => {
    endedRef.current = false;
    setDone(null);
    setRunKey((k) => k + 1);
    setPhase("playing");
  };

  // Portal to <body>: inside AppLayout's <main> stacking context the fixed
  // overlay would sit UNDER the bottom nav (z-50), covering game controls.
  return createPortal(
    <div
      className="fixed inset-0 z-[70] mx-auto flex max-w-[480px] flex-col bg-[#0c0d12]"
      role="dialog"
      aria-label={game.title}
      data-game={game.id}
      data-phase={phase}
    >
      {/* Header */}
      <div
        className="flex items-center gap-3 px-4 pb-2"
        style={{ paddingTop: "calc(14px + env(safe-area-inset-top, 0px))" }}
      >
        <button
          onClick={onClose}
          aria-label="Close game"
          className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-lg font-black text-white ${PRESS}`}
        >
          ✕
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-black leading-tight text-white">
            {game.emoji} {game.title}
          </p>
          <p className="text-xs font-bold text-white/45">
            {hero.emoji} {hero.name}
            {bestBefore > 0 ? ` · Best ${bestBefore}` : ""}
          </p>
        </div>
        {bestStars > 0 && (
          <span className="flex-shrink-0 text-base" aria-label={`Best ${bestStars} stars`}>
            {"⭐".repeat(bestStars)}
            <span className="opacity-25">{"⭐".repeat(3 - bestStars)}</span>
          </span>
        )}
      </div>

      {phase === "intro" && (
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <div
            className="flex h-36 w-36 items-center justify-center rounded-[36px] text-[76px] shadow-[0_24px_50px_rgba(0,0,0,0.55)] ring-1 ring-white/20"
            style={{ background: hero.gradient }}
            aria-hidden
          >
            {game.emoji}
          </div>
          <h2 className="tb-title mt-6 text-3xl">{game.title}</h2>
          <p className="mt-3 max-w-[300px] text-[15px] font-bold leading-snug text-white/75">{game.story}</p>
          {bestBefore > 0 && (
            <p className="mt-4 rounded-full bg-white/10 px-3 py-1 text-xs font-black text-amber-200">
              Best {bestBefore} {"⭐".repeat(bestStars)}
            </p>
          )}
          <button
            onClick={() => setPhase("playing")}
            className={`tb-btn mt-8 px-12 py-4 text-lg ${PRESS}`}
            data-testid="game-start"
          >
            ▶ Start
          </button>
          <p className="mt-4 text-xs font-bold text-white/40">Win to earn 💎 · once a day per game</p>
        </div>
      )}

      {phase === "playing" && (
        <div key={runKey} className="flex min-h-0 flex-1 flex-col">
          {children(handleEnd)}
        </div>
      )}

      {phase === "done" && done && (
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center" data-testid="game-done">
          <div className="text-[72px] leading-none" aria-hidden>
            {done.won ? "🏆" : "💪"}
          </div>
          <h2 className="tb-title mt-4 text-3xl">{done.won ? "You did it!" : "So close!"}</h2>
          {done.won && (
            <div className="mt-3 text-4xl tracking-[6px]" aria-label={`${done.stars} of 3 stars`}>
              {"⭐".repeat(done.stars)}
              <span className="opacity-25">{"⭐".repeat(3 - done.stars)}</span>
            </div>
          )}
          <p className="mt-4 text-lg font-black text-white">
            Score {done.score}
            {done.newBest && <span className="ml-2 rounded-full bg-amber-400 px-2 py-0.5 text-xs text-amber-950">New best!</span>}
          </p>
          <p className="mt-1 text-sm font-bold text-white/50">Best {done.best}</p>
          {done.won && done.gemsPaid > 0 && (
            <p className="mt-4 rounded-full border border-cyan-300/40 bg-cyan-400/15 px-4 py-1.5 text-base font-black text-cyan-200">
              +{done.gemsPaid} 💎
            </p>
          )}
          {done.won && done.gemsPaid === 0 && (
            <p className="mt-4 max-w-[280px] text-sm font-bold text-white/55">
              Today's game gems are done — your best score still counts!
            </p>
          )}
          {done.won && done.gemsPaid > 0 && done.gemsCapped && (
            <p className="mt-2 text-xs font-bold text-white/45">Daily game gem cap reached</p>
          )}
          <div className="mt-8 flex gap-3">
            <button onClick={playAgain} className={`tb-btn px-8 py-3.5 text-base ${PRESS}`} data-testid="game-again">
              ↻ Play again
            </button>
            <button
              onClick={onClose}
              className={`rounded-full bg-white/10 px-8 py-3.5 text-base font-black text-white ${PRESS}`}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
