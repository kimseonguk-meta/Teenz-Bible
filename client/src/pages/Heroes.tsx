// ─── Heroes tab (Slice 4, Dec 28 2026) ───────────────────────────────────────
// 12 heroes. Read a hero's key chapters to unlock them, take one with you
// as your companion (Home card + daily challenge), and play their
// mini-games. All 36 games are open (12 heroes x 3, Slice 5b).
// English only, picture-first, no text walls, no quiz cards.

import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { HEROES, unlockLabel, type Hero, type HeroGameDef } from "@/data/heroes";
import {
  chooseMyHero,
  getBestScore,
  getHeroState,
  getUnlockProgress,
  starsForScore,
} from "@/lib/heroState";
import GameShell, { PRESS } from "@/games/GameShell";
import { DreamGame, LionsGame, VeggiesGame } from "@/games/DanielGames";
import { CalmGame, SheepGame, SlingGame } from "@/games/DavidGames";
import { CargoGame, DeepGame, StormGame } from "@/games/JonahGames";
import { DoorGame, SeaGame, TabletsGame } from "@/games/MosesGames";
import { HorseGame, NightGame, ThroneGame } from "@/games/EstherGames";
import { CloseGame, CountGame, GleanGame } from "@/games/RuthGames";
import { ArkGame, DoveGame, TwoGame } from "@/games/NoahGames";
import { RoomGame, StarGame, TreasureGame } from "@/games/MaryGames";
import { LetterGame, StackGame, TentGame } from "@/games/PaulGames";
import { StonesGame, SunGame, TrumpetsGame } from "@/games/JoshuaGames";
import { ChariotsGame, MarchGame, PalmGame } from "@/games/DeborahGames";
import { FireGame, KeysGame, NetsGame } from "@/games/PeterGames";
import { queuedToast } from "@/lib/toastQueue";

function bookSlug(book: string) {
  return book.toLowerCase().replace(/\s+/g, "-");
}

function Medallion({ hero, size = 76 }: { hero: Hero; size?: number }) {
  return (
    <div
      className="flex flex-shrink-0 items-center justify-center rounded-full ring-2 ring-amber-300/70 shadow-[inset_0_0_0_3px_rgba(255,238,166,0.35),0_10px_24px_rgba(0,0,0,0.5)]"
      style={{ width: size, height: size, background: hero.gradient, fontSize: size * 0.52 }}
      aria-hidden
    >
      {hero.emoji}
    </div>
  );
}

function HeroCard({
  hero,
  isMyHero,
  onOpen,
}: {
  hero: Hero;
  isMyHero: boolean;
  onOpen: () => void;
}) {
  const progress = getUnlockProgress(hero);
  const playable = hero.games.filter((g) => g.playable);
  const totalStars = playable.reduce(
    (sum, g) => sum + starsForScore(g.stars, getBestScore(g.id), getBestScore(g.id) > 0),
    0,
  );
  return (
    <button
      onClick={onOpen}
      className={`tb-panel tb-panel-glow relative overflow-hidden p-4 text-left ${PRESS}`}
      aria-label={
        progress.unlocked
          ? `${hero.name}, unlocked${isMyHero ? ", your hero" : ""}`
          : `${hero.name}, locked. Read ${unlockLabel(hero)} to unlock, ${progress.done} of ${progress.total} read`
      }
      data-hero-card={hero.id}
      data-unlocked={progress.unlocked ? "1" : "0"}
    >
      <div className={`flex flex-col items-center text-center ${progress.unlocked ? "" : "opacity-90"}`}>
        <div className="relative">
          <div className={progress.unlocked ? "" : "grayscale-[0.55]"}>
            <Medallion hero={hero} />
          </div>
          {!progress.unlocked && (
            <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#1c1d24] text-sm ring-1 ring-white/25">
              🔒
            </span>
          )}
          {isMyHero && (
            <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-amber-950">
              MY HERO
            </span>
          )}
        </div>
        <p className="mt-2.5 text-lg font-black leading-tight text-white">{hero.name}</p>
        <p className="text-[11px] font-bold uppercase tracking-wide text-white/40">{hero.bookLabel}</p>
        {progress.unlocked ? (
          <p className="mt-2 text-xs font-black text-amber-200">
            {playable.length > 0 ? (
              <>
                🎮 {playable.length} games{totalStars > 0 ? ` · ${"⭐".repeat(Math.min(3, totalStars))}` : ""}
              </>
            ) : (
              "🎮 Games coming soon"
            )}
          </p>
        ) : (
          <>
            <p className="mt-2 text-xs font-bold leading-snug text-white/65">
              Read {unlockLabel(hero)} to unlock
            </p>
            <div className="mt-2 flex gap-1" aria-hidden>
              {progress.readFlags.map((read, i) => (
                <span key={i} className={`h-1.5 w-6 rounded-full ${read ? "bg-emerald-400" : "bg-white/15"}`} />
              ))}
            </div>
            <p className="mt-1 text-[11px] font-black text-white/45">
              {progress.done}/{progress.total} read
            </p>
          </>
        )}
      </div>
    </button>
  );
}

function GameRow({
  game,
  unlocked,
  onPlay,
}: {
  game: HeroGameDef;
  unlocked: boolean;
  onPlay: () => void;
}) {
  const best = getBestScore(game.id);
  const stars = starsForScore(game.stars, best, best > 0);
  if (!game.playable) {
    return (
      <div className="tb-panel flex items-center gap-3.5 p-4" data-game-row={game.id}>
        <span className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-white/[0.08] text-3xl ring-1 ring-white/10" aria-hidden>
          {game.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-black text-white">{game.title}</p>
          <p className="text-xs font-bold text-white/45">A new game is on its way</p>
        </div>
        <span className="flex-shrink-0 rounded-full bg-indigo-400/20 px-3 py-1 text-[11px] font-black text-indigo-200 ring-1 ring-indigo-300/40">
          Coming soon
        </span>
      </div>
    );
  }
  return (
    <div className="tb-panel tb-panel-glow flex items-center gap-3.5 p-4" data-game-row={game.id}>
      <span className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-amber-400/15 text-3xl ring-1 ring-amber-300/30" aria-hidden>
        {game.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-black text-white">{game.title}</p>
        <p className="text-xs font-bold text-white/50">
          {best > 0 ? (
            <>
              Best {best} {"⭐".repeat(stars)}
              <span className="opacity-30">{"⭐".repeat(3 - stars)}</span>
            </>
          ) : (
            "Win 💎 once a day"
          )}
        </p>
      </div>
      {unlocked ? (
        <button onClick={onPlay} className={`tb-btn flex-shrink-0 px-5 py-2.5 text-sm ${PRESS}`} data-play={game.id}>
          ▶ Play
        </button>
      ) : (
        <span className="flex-shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-black text-white/55">
          🔒 Read first
        </span>
      )}
    </div>
  );
}

function renderGame(gameId: string, onEnd: (r: { score: number; won: boolean }) => void) {
  switch (gameId) {
    case "daniel-lions":
      return <LionsGame onEnd={onEnd} />;
    case "daniel-veggies":
      return <VeggiesGame onEnd={onEnd} />;
    case "daniel-dream":
      return <DreamGame onEnd={onEnd} />;
    case "david-sling":
      return <SlingGame onEnd={onEnd} />;
    case "david-calm":
      return <CalmGame onEnd={onEnd} />;
    case "david-sheep":
      return <SheepGame onEnd={onEnd} />;
    case "jonah-storm":
      return <StormGame onEnd={onEnd} />;
    case "jonah-cargo":
      return <CargoGame onEnd={onEnd} />;
    case "jonah-deep":
      return <DeepGame onEnd={onEnd} />;
    case "moses-sea":
      return <SeaGame onEnd={onEnd} />;
    case "moses-door":
      return <DoorGame onEnd={onEnd} />;
    case "moses-tablets":
      return <TabletsGame onEnd={onEnd} />;
    case "esther-throne":
      return <ThroneGame onEnd={onEnd} />;
    case "esther-night":
      return <NightGame onEnd={onEnd} />;
    case "esther-horse":
      return <HorseGame onEnd={onEnd} />;
    case "ruth-glean":
      return <GleanGame onEnd={onEnd} />;
    case "ruth-close":
      return <CloseGame onEnd={onEnd} />;
    case "ruth-count":
      return <CountGame onEnd={onEnd} />;
    case "noah-two":
      return <TwoGame onEnd={onEnd} />;
    case "noah-ark":
      return <ArkGame onEnd={onEnd} />;
    case "noah-dove":
      return <DoveGame onEnd={onEnd} />;
    case "mary-star":
      return <StarGame onEnd={onEnd} />;
    case "mary-room":
      return <RoomGame onEnd={onEnd} />;
    case "mary-treasure":
      return <TreasureGame onEnd={onEnd} />;
    case "paul-cargo":
      return <StackGame onEnd={onEnd} />;
    case "paul-tent":
      return <TentGame onEnd={onEnd} />;
    case "paul-letter":
      return <LetterGame onEnd={onEnd} />;
    case "joshua-trumpets":
      return <TrumpetsGame onEnd={onEnd} />;
    case "joshua-stones":
      return <StonesGame onEnd={onEnd} />;
    case "joshua-sun":
      return <SunGame onEnd={onEnd} />;
    case "deborah-chariots":
      return <ChariotsGame onEnd={onEnd} />;
    case "deborah-palm":
      return <PalmGame onEnd={onEnd} />;
    case "deborah-march":
      return <MarchGame onEnd={onEnd} />;
    case "peter-nets":
      return <NetsGame onEnd={onEnd} />;
    case "peter-fire":
      return <FireGame onEnd={onEnd} />;
    case "peter-keys":
      return <KeysGame onEnd={onEnd} />;
    default:
      return null;
  }
}

function HeroDetail({
  hero,
  isMyHero,
  onBack,
  onHeroChosen,
}: {
  hero: Hero;
  isMyHero: boolean;
  onBack: () => void;
  onHeroChosen: () => void;
}) {
  const [, setLocation] = useLocation();
  const [playing, setPlaying] = useState<HeroGameDef | null>(null);
  const [, setRefresh] = useState(0);
  const progress = getUnlockProgress(hero);

  return (
    <div className="teenz-page space-y-4">
      <button
        onClick={onBack}
        className={`flex items-center gap-1 text-sm font-black text-amber-200 ${PRESS}`}
        aria-label="Back to all heroes"
      >
        ← Heroes
      </button>

      <section
        className="relative overflow-hidden rounded-[28px] p-5 text-center ring-1 ring-white/15"
        style={{ background: hero.gradient }}
      >
        <div className="absolute -right-4 -top-6 text-[110px] leading-none opacity-20 select-none" aria-hidden>
          {hero.emoji}
        </div>
        <div className="relative flex flex-col items-center">
          <div className={progress.unlocked ? "" : "grayscale-[0.55]"}>
            <Medallion hero={hero} size={96} />
          </div>
          <h1 className="tb-title mt-3 text-4xl">{hero.name}</h1>
          <p className="mt-2 max-w-[300px] text-[15px] font-bold leading-snug text-white/90">“{hero.verse}”</p>
          <p className="mt-1 text-xs font-black uppercase tracking-widest text-white/60">{hero.verseRef}</p>
          {progress.unlocked ? (
            isMyHero ? (
              <span className="mt-4 rounded-full bg-amber-400 px-4 py-2 text-sm font-black text-amber-950">
                ⭐ {hero.name} is walking with you
              </span>
            ) : (
              <button
                onClick={() => {
                  if (chooseMyHero(hero.id)) {
                    queuedToast.success(`${hero.emoji} ${hero.name} is with you today!`);
                    onHeroChosen();
                  }
                }}
                className={`tb-btn mt-4 px-6 py-3 text-[15px] ${PRESS}`}
                data-testid="take-hero"
              >
                Take {hero.name} with you
              </button>
            )
          ) : (
            <span className="mt-4 rounded-full bg-black/35 px-4 py-2 text-sm font-black text-white">
              🔒 Read {unlockLabel(hero)} to unlock ({progress.done}/{progress.total})
            </span>
          )}
        </div>
      </section>

      {/* Key chapters */}
      <section aria-label="Key chapters">
        <h2 className="tb-title mb-2 text-xl">📖 {hero.name}'s story</h2>
        <div className="space-y-2">
          {hero.unlockChapters.map((c, i) => {
            const read = progress.readFlags[i];
            return (
              <button
                key={`${c.book}-${c.chapter}`}
                onClick={() => setLocation(`/bible/${bookSlug(c.book)}/${c.chapter}`)}
                className={`tb-panel flex w-full items-center gap-3 p-3.5 text-left ${PRESS}`}
                aria-label={`Read ${c.book} ${c.chapter}${read ? ", done" : ""}`}
              >
                <span
                  className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-base font-black ${
                    read ? "bg-emerald-400 text-emerald-950" : "bg-white/10 text-white/70"
                  }`}
                  aria-hidden
                >
                  {read ? "✓" : c.chapter}
                </span>
                <span className="flex-1 text-[15px] font-black text-white">
                  {c.book === "Psalms" ? "Psalm" : c.book} {c.chapter}
                </span>
                <span className="text-sm font-black text-amber-200">{read ? "Read again" : "Read ▶"}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mini-games */}
      <section aria-label="Mini-games" className="pb-24">
        <h2 className="tb-title mb-2 text-xl">🎮 {hero.name}'s games</h2>
        <div className="space-y-2.5">
          {hero.games.map((game) => (
            <GameRow
              key={game.id}
              game={game}
              unlocked={progress.unlocked}
              onPlay={() => setPlaying(game)}
            />
          ))}
        </div>
        {!progress.unlocked && (
          <p className="mt-3 text-center text-xs font-bold text-white/45">
            Finish {hero.name}'s story chapters and the games open up.
          </p>
        )}
      </section>

      {playing && (
        <GameShell
          hero={hero}
          game={playing}
          onClose={() => {
            setPlaying(null);
            setRefresh((n) => n + 1);
          }}
        >
          {(onEnd) => renderGame(playing.id, onEnd)}
        </GameShell>
      )}
    </div>
  );
}

export default function Heroes() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [, setRefresh] = useState(0);
  const myHeroId = getHeroState().myHeroId;
  const unlockedCount = HEROES.filter((h) => getUnlockProgress(h).unlocked).length;

  // Reading a chapter in another tab, then coming back, must re-derive
  // unlocks from the fresh records.
  useEffect(() => {
    const onFocus = () => setRefresh((n) => n + 1);
    window.addEventListener("focus", onFocus);
    window.addEventListener("sync-restored", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("sync-restored", onFocus);
    };
  }, []);

  const selected = HEROES.find((h) => h.id === selectedId);
  if (selected) {
    return (
      <HeroDetail
        hero={selected}
        isMyHero={myHeroId === selected.id}
        onBack={() => {
          setSelectedId(null);
          setRefresh((n) => n + 1);
        }}
        onHeroChosen={() => setRefresh((n) => n + 1)}
      />
    );
  }

  return (
    <div className="teenz-page space-y-4">
      <div className="pt-1">
        <h1 className="tb-title text-[28px] leading-tight">⚔️ Heroes</h1>
        <p className="mt-1 text-sm font-bold text-white/55">
          Read their story, unlock them, play their games. {unlockedCount} of 12 unlocked.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 pb-24">
        {HEROES.map((hero) => (
          <HeroCard
            key={hero.id}
            hero={hero}
            isMyHero={myHeroId === hero.id}
            onOpen={() => setSelectedId(hero.id)}
          />
        ))}
      </div>
    </div>
  );
}
