// Daniel's 3 mini-games, reimplemented for production (Slice 4).
// Mechanics (Dec 17 slate, all different): timing meter / catcher /
// sequence memory. Start screens live in GameShell (story line + Start).

import { useEffect, useRef, useState } from "react";
import { Hearts, PRESS, TimerBar, type GameResult } from "./GameShell";

type OnEnd = (result: GameResult) => void;

// ─── 1. Shut the Lions' Mouths — timing meter ────────────────────────────────
export function LionsGame({ onEnd }: { onEnd: OnEnd }) {
  const [lion, setLion] = useState(0); // 0..2, 3 = done
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [needle, setNeedle] = useState(0);
  const [zone, setZone] = useState({ center: 0.5, width: 0.22 });
  const [flash, setFlash] = useState<"" | "hit" | "roar">("");
  const stateRef = useRef({ pos: 0, dir: 1, lion: 0, hearts: 3, score: 0, zone: { center: 0.5, width: 0.22 }, over: false });

  const speeds = [0.85, 1.1, 1.35]; // needle units per second
  const widths = [0.22, 0.18, 0.14];

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;
      if (!s.over) {
        s.pos += s.dir * speeds[Math.min(2, s.lion)] * dt;
        if (s.pos > 1) { s.pos = 1; s.dir = -1; }
        if (s.pos < 0) { s.pos = 0; s.dir = 1; }
        setNeedle(s.pos);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tap = () => {
    const s = stateRef.current;
    if (s.over) return;
    const dist = Math.abs(s.pos - s.zone.center);
    if (dist <= s.zone.width / 2) {
      const gained = 200 + Math.round(100 * (1 - dist / (s.zone.width / 2)));
      s.score += gained;
      s.lion += 1;
      setScore(s.score);
      setFlash("hit");
      if (s.lion >= 3) {
        s.over = true;
        setLion(3);
        setTimeout(() => onEnd({ score: s.score, won: true }), 700);
        return;
      }
      s.zone = { center: 0.25 + Math.random() * 0.5, width: widths[s.lion] };
      setZone(s.zone);
      setLion(s.lion);
    } else {
      s.hearts -= 1;
      setHearts(s.hearts);
      setFlash("roar");
      if (s.hearts <= 0) {
        s.over = true;
        setTimeout(() => onEnd({ score: s.score, won: false }), 700);
      }
    }
    setTimeout(() => setFlash(""), 450);
  };

  const mouthOpen = 0.4 + needle * 0.6;
  return (
    <div className="flex flex-1 flex-col px-5 pb-8">
      <div className="flex items-center justify-between py-2">
        <Hearts n={hearts} />
        <span className="text-sm font-black text-white/70">
          Lion {Math.min(3, lion + 1)} of 3 · {score}
        </span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center">
        <div
          className={`text-[110px] leading-none transition-transform duration-150 ${flash === "roar" ? "scale-110 -rotate-3" : ""}`}
          style={{ transform: flash ? undefined : `scale(${0.92 + mouthOpen * 0.14})` }}
          aria-hidden
        >
          🦁
        </div>
        <p className="mt-2 h-7 text-xl font-black text-amber-300" aria-live="polite">
          {flash === "hit" ? "Shut! 🤫" : flash === "roar" ? "ROAR! 😱" : lion >= 3 ? "All quiet. God shut their mouths!" : ""}
        </p>
        <div className="mt-6 flex gap-2" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className={`text-3xl ${i < lion ? "" : "opacity-30 grayscale"}`}>🦁</span>
          ))}
        </div>
      </div>
      {/* Timing meter */}
      <div
        className="relative h-9 overflow-hidden rounded-full bg-white/10 ring-1 ring-white/15"
        data-testid="lions-meter"
        data-needle={needle.toFixed(3)}
        data-zone-center={zone.center.toFixed(3)}
        data-zone-width={zone.width.toFixed(3)}
      >
        <div
          className="absolute inset-y-0 rounded-full bg-gradient-to-b from-amber-200 to-amber-500"
          style={{ left: `${(zone.center - zone.width / 2) * 100}%`, width: `${zone.width * 100}%` }}
        />
        <div
          className="absolute inset-y-0 w-1.5 -translate-x-1/2 rounded bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]"
          style={{ left: `${needle * 100}%` }}
        />
      </div>
      <button
        onClick={tap}
        className={`tb-btn mt-5 w-full py-5 text-xl ${PRESS}`}
        data-testid="lions-tap"
      >
        🤐 SHUT IT!
      </button>
      <p className="mt-3 text-center text-xs font-bold text-white/40">Tap when the needle is in the gold</p>
    </div>
  );
}

// ─── 2. Catch the Veggies — catcher ──────────────────────────────────────────
interface FallingItem {
  id: number;
  x: number; // 0..1 across the field
  y: number; // px from top
  vy: number;
  emoji: string;
  good: boolean;
}
const VEGGIES = ["🥦", "🥕", "🍎", "🌽", "🍇", "🥒"];
const ROYAL_FOOD = ["🍖", "🍷", "🍗"];
const VEGGIE_TIME = 30;
const VEGGIE_TARGET = 500;

export function VeggiesGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<FallingItem[]>([]);
  const [basketX, setBasketX] = useState(0.5);
  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [timeLeft, setTimeLeft] = useState(VEGGIE_TIME);
  const [flash, setFlash] = useState("");
  const s = useRef({
    items: [] as FallingItem[],
    basketX: 0.5,
    score: 0,
    hearts: 3,
    elapsed: 0,
    spawnIn: 0.3,
    nextId: 1,
    over: false,
  });

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = s.current;
      const field = fieldRef.current;
      if (!st.over && field) {
        const height = field.clientHeight;
        st.elapsed += dt;
        st.spawnIn -= dt;
        if (st.spawnIn <= 0) {
          st.spawnIn = 0.65 + Math.random() * 0.25;
          const good = Math.random() < 0.72;
          st.items.push({
            id: st.nextId++,
            x: 0.08 + Math.random() * 0.84,
            y: -40,
            vy: 190 + Math.random() * 90 + st.elapsed * 2,
            emoji: good
              ? VEGGIES[Math.floor(Math.random() * VEGGIES.length)]
              : ROYAL_FOOD[Math.floor(Math.random() * ROYAL_FOOD.length)],
            good,
          });
        }
        const basketY = height - 74;
        const kept: FallingItem[] = [];
        for (const item of st.items) {
          item.y += item.vy * dt;
          const caught = item.y >= basketY && item.y <= basketY + 44 && Math.abs(item.x - st.basketX) < 0.13;
          if (caught) {
            if (item.good) {
              st.score += 50;
              setFlash("+50");
            } else {
              st.hearts -= 1;
              setHearts(st.hearts);
              setFlash("Not Daniel's food! 😖");
            }
            setScore(st.score);
            continue;
          }
          if (item.y > height + 20) continue;
          kept.push(item);
        }
        st.items = kept;
        setItems([...kept]);
        setTimeLeft(Math.max(0, VEGGIE_TIME - st.elapsed));
        if (st.score >= VEGGIE_TARGET) {
          st.over = true;
          onEnd({ score: st.score + Math.round((VEGGIE_TIME - st.elapsed) * 5), won: true });
        } else if (st.hearts <= 0) {
          st.over = true;
          onEnd({ score: st.score, won: false });
        } else if (st.elapsed >= VEGGIE_TIME) {
          st.over = true;
          onEnd({ score: st.score, won: false });
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const moveBasket = (clientX: number) => {
    const field = fieldRef.current;
    if (!field) return;
    const rect = field.getBoundingClientRect();
    const x = Math.max(0.07, Math.min(0.93, (clientX - rect.left) / rect.width));
    s.current.basketX = x;
    setBasketX(x);
  };

  return (
    <div className="flex flex-1 flex-col px-5 pb-6">
      <div className="flex items-center gap-3 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={timeLeft / VEGGIE_TIME} />
        <span className="text-sm font-black text-white/70">{score} / {VEGGIE_TARGET}</span>
      </div>
      <div
        ref={fieldRef}
        className="relative flex-1 touch-none overflow-hidden rounded-[24px] bg-gradient-to-b from-emerald-950/70 via-[#101820] to-[#0c1410] ring-1 ring-white/10"
        data-testid="veggies-field"
        onPointerDown={(e) => moveBasket(e.clientX)}
        onPointerMove={(e) => moveBasket(e.clientX)}
      >
        <p className="absolute left-0 right-0 top-2 text-center text-sm font-black text-amber-200" aria-live="polite">
          {flash}
        </p>
        {items.map((item) => (
          <span
            key={item.id}
            className="absolute -translate-x-1/2 text-4xl leading-none"
            style={{ left: `${item.x * 100}%`, top: item.y }}
            data-kind={item.good ? "veggie" : "royal"}
            data-x={item.x.toFixed(3)}
            aria-hidden
          >
            {item.emoji}
          </span>
        ))}
        <div
          className="absolute bottom-3 -translate-x-1/2 text-[54px] leading-none"
          style={{ left: `${basketX * 100}%` }}
          data-testid="veggies-basket"
          aria-hidden
        >
          🧺
        </div>
      </div>
      <p className="mt-3 text-center text-xs font-bold text-white/40">
        Drag the basket · catch veggies, skip the king's feast
      </p>
    </div>
  );
}

// ─── 3. Remember the Dream — sequence memory ─────────────────────────────────
const DREAM_SYMBOLS = [
  { id: "star", emoji: "⭐", label: "Star" },
  { id: "moon", emoji: "🌙", label: "Moon" },
  { id: "lion", emoji: "🦁", label: "Lion" },
  { id: "tree", emoji: "🌳", label: "Tree" },
  { id: "crown", emoji: "👑", label: "Crown" },
  { id: "fire", emoji: "🔥", label: "Fire" },
];
const DREAM_ROUNDS = [3, 4, 5, 6, 7];

export function DreamGame({ onEnd }: { onEnd: OnEnd }) {
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<"watch" | "repeat">("watch");
  const [active, setActive] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState("Watch the dream…");
  const s = useRef({ sequence: [] as string[], round: 0, input: 0, hearts: 3, score: 0, over: false, timers: [] as number[] });

  const showSequence = (sequence: string[]) => {
    const st = s.current;
    st.timers.forEach((t) => window.clearTimeout(t));
    st.timers = [];
    setPhase("watch");
    setProgress(0);
    setMessage("Watch the dream…");
    sequence.forEach((id, i) => {
      st.timers.push(window.setTimeout(() => setActive(id), 500 + i * 700));
      st.timers.push(window.setTimeout(() => setActive(null), 500 + i * 700 + 480));
    });
    st.timers.push(
      window.setTimeout(() => {
        setPhase("repeat");
        setMessage("Your turn — tap them in order");
      }, 500 + sequence.length * 700 + 150),
    );
  };

  const startRound = (roundIndex: number) => {
    const st = s.current;
    st.round = roundIndex;
    st.input = 0;
    st.sequence = Array.from({ length: DREAM_ROUNDS[roundIndex] }, () =>
      DREAM_SYMBOLS[Math.floor(Math.random() * DREAM_SYMBOLS.length)].id,
    );
    setRound(roundIndex);
    showSequence(st.sequence);
  };

  useEffect(() => {
    startRound(0);
    const st = s.current;
    return () => st.timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tap = (id: string) => {
    const st = s.current;
    if (st.over || phase !== "repeat") return;
    setActive(id);
    window.setTimeout(() => setActive(null), 220);
    if (id === st.sequence[st.input]) {
      st.input += 1;
      st.score += 20;
      setScore(st.score);
      setProgress(st.input);
      if (st.input >= st.sequence.length) {
        st.score += 50;
        setScore(st.score);
        if (st.round >= DREAM_ROUNDS.length - 1) {
          st.over = true;
          setMessage("You remembered the whole dream! 🌟");
          window.setTimeout(() => onEnd({ score: st.score, won: true }), 800);
        } else {
          setMessage("Got it! Next dream…");
          window.setTimeout(() => startRound(st.round + 1), 900);
        }
      }
    } else {
      st.hearts -= 1;
      setHearts(st.hearts);
      if (st.hearts <= 0) {
        st.over = true;
        setMessage("The dream faded away…");
        window.setTimeout(() => onEnd({ score: st.score, won: false }), 800);
      } else {
        st.input = 0;
        setMessage("Not quite — watch again");
        window.setTimeout(() => showSequence(st.sequence), 800);
      }
    }
  };

  return (
    <div className="flex flex-1 flex-col px-5 pb-8">
      <div className="flex items-center justify-between py-2">
        <Hearts n={hearts} />
        <span className="text-sm font-black text-white/70">
          Dream {round + 1} of {DREAM_ROUNDS.length} · {score}
        </span>
      </div>
      <p className="py-3 text-center text-lg font-black text-indigo-200" aria-live="polite" data-testid="dream-message">
        {message}
      </p>
      <div className="flex justify-center gap-1.5 pb-4" aria-hidden>
        {Array.from({ length: DREAM_ROUNDS[round] }).map((_, i) => (
          <span key={i} className={`h-2 w-6 rounded-full ${i < progress ? "bg-indigo-300" : "bg-white/15"}`} />
        ))}
      </div>
      <div className="grid flex-1 grid-cols-3 content-center gap-3">
        {DREAM_SYMBOLS.map((symbol) => {
          const isActive = active === symbol.id;
          return (
            <button
              key={symbol.id}
              onClick={() => tap(symbol.id)}
              aria-label={symbol.label}
              data-symbol={symbol.id}
              data-active={isActive ? "1" : "0"}
              className={`flex aspect-square items-center justify-center rounded-[24px] text-6xl ring-1 transition-all duration-150 ${
                isActive
                  ? "scale-105 bg-indigo-400/50 ring-indigo-200 shadow-[0_0_36px_rgba(129,140,248,0.75)]"
                  : "bg-white/[0.07] ring-white/10"
              } ${phase === "repeat" ? PRESS : ""}`}
            >
              {symbol.emoji}
            </button>
          );
        })}
      </div>
    </div>
  );
}
