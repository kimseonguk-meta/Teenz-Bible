// Paul's 3 mini-games (Slice 5b). Mechanics: stack / sliding puzzle / route.

import { useEffect, useRef, useState } from "react";
import { Hearts, PRESS, TimerBar, type GameResult } from "./GameShell";

type OnEnd = (result: GameResult) => void;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ─── 1. Stack the Cargo — timing stack ───────────────────────────────────────
// A crate swings from the crane. DROP it onto the stack: land within ±34px
// of the stack centre and it piles on (the centre shifts by your error);
// miss and it splashes into the sea. Stack 6 to sail.
export function StackGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);
  const [craneX, setCraneX] = useState(90);
  const [stackX, setStackX] = useState(180);
  const [boxes, setBoxes] = useState<number[]>([]);
  const [falling, setFalling] = useState<{ x: number; ok: boolean; key: number } | null>(null);
  const [hearts, setHearts] = useState(3);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Drop the cargo on the stack! 📦");
  const s = useRef({
    craneX: 90, dir: 1, stackX: 180, stacked: 0, hearts: 3, t: 0,
    totalErr: 0, busy: false, over: false, measured: false, width: 360,
  });
  const GOAL = 6;
  const DURATION = 35;

  useEffect(() => {
    const measure = () => {
      const w = fieldRef.current?.clientWidth;
      if (!w) return;
      const st = s.current;
      st.width = w; setWidth(w);
      if (!st.measured) {
        st.measured = true;
        st.stackX = w / 2; setStackX(w / 2);
        st.craneX = 56; setCraneX(56);
      }
    };
    measure();
    window.addEventListener("resize", measure);
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      const st = s.current;
      if (!st.over) {
        st.t += dt;
        setLeft(Math.max(0, DURATION - st.t));
        const speed = 108 + st.stacked * 13;
        st.craneX += st.dir * speed * dt;
        const lo = 42, hi = Math.max(lo + 10, st.width - 42);
        if (st.craneX >= hi) { st.craneX = hi; st.dir = -1; }
        if (st.craneX <= lo) { st.craneX = lo; st.dir = 1; }
        setCraneX(st.craneX);
        if (st.t >= DURATION) {
          st.over = true;
          setMsg("The ship must sail… ⛵");
          setTimeout(() => onEnd({ score: st.stacked * 80, won: false }), 900);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", measure); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drop = () => {
    const st = s.current;
    if (st.over || st.busy) return;
    st.busy = true;
    const err = st.craneX - st.stackX;
    const ok = Math.abs(err) <= 34;
    setFalling({ x: st.craneX, ok, key: Date.now() });
    setTimeout(() => {
      setFalling(null);
      st.busy = false;
      if (st.over) return;
      if (ok) {
        st.totalErr += Math.abs(err);
        st.stacked += 1;
        st.stackX = clamp(st.stackX + err, 48, st.width - 48);
        setStackX(st.stackX);
        setBoxes((b) => [...b, st.stackX]);
        if (st.stacked >= GOAL) {
          st.over = true;
          const score = Math.max(400, 500 + Math.round(Math.max(0, DURATION - st.t)) * 8 + st.hearts * 50 - Math.round(st.totalErr));
          setMsg("Cargo loaded — set sail! ⛵");
          setTimeout(() => onEnd({ score, won: true }), 1000);
        } else {
          setMsg(Math.abs(err) <= 10 ? `Perfect! ${st.stacked}/${GOAL} 🎯` : `Stacked! ${st.stacked}/${GOAL}`);
        }
      } else {
        st.hearts -= 1; setHearts(st.hearts);
        setMsg(st.hearts > 0 ? "Splash! Into the sea… 🌊" : "Too much cargo lost…");
        if (st.hearts <= 0) {
          st.over = true;
          setTimeout(() => onEnd({ score: st.stacked * 80, won: false }), 900);
        }
      }
    }, 480);
  };

  const sway = Math.sin(left * 1.6) * 1.1; // visual only — never affects judging

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / DURATION} />
        <span className="text-sm font-black text-white">📦 {boxes.length}/{GOAL}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div ref={fieldRef} data-testid="stack-field"
        data-crane-x={Math.round(craneX)} data-stack-x={Math.round(stackX)}
        className="relative mx-3 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#7dd3fc] via-[#38bdf8] to-[#0369a1] ring-1 ring-white/15"
        onPointerDown={drop}>
        <style>{`
          @keyframes tb-drop-ok { from { bottom: 76%; } to { bottom: 27%; } }
          @keyframes tb-drop-sea { from { bottom: 76%; } to { bottom: 4%; opacity: 0.35; } }
        `}</style>
        <div className="absolute left-4 top-3 text-3xl" aria-hidden>☀️</div>
        <div className="absolute right-5 top-5 text-2xl opacity-80" aria-hidden>☁️</div>
        {/* crane beam + cable */}
        <div className="absolute inset-x-3 top-8 h-2 rounded-full bg-amber-900/80" aria-hidden />
        <div className="absolute top-8 w-0.5 bg-amber-950/70" style={{ left: craneX, height: 44 }} aria-hidden />
        {!falling && (
          <span className="absolute -translate-x-1/2 text-[42px] leading-none" style={{ left: craneX, top: 66 }} aria-hidden>📦</span>
        )}
        {falling && (
          <span key={falling.key} className="absolute -translate-x-1/2 text-[42px] leading-none"
            style={{ left: falling.x, animation: `${falling.ok ? "tb-drop-ok" : "tb-drop-sea"} 0.46s ease-in both` }} aria-hidden>📦</span>
        )}
        {/* ship + stack (gentle visual sway only) */}
        <div className="absolute inset-x-0 bottom-0" style={{ transform: `rotate(${sway}deg)`, transformOrigin: "50% 100%" }} aria-hidden>
          {boxes.map((x, i) => (
            <span key={i} className="absolute -translate-x-1/2 text-[38px] leading-none"
              style={{ left: x, bottom: 96 + i * 34 }}>📦</span>
          ))}
          <div className="absolute bottom-[58px] left-1/2 h-10 w-[72%] -translate-x-1/2 bg-amber-900"
            style={{ clipPath: "polygon(0 0, 100% 0, 88% 100%, 12% 100%)" }} />
          <div className="absolute bottom-[92px] left-1/2 h-2 w-[76%] -translate-x-1/2 rounded-full bg-amber-700" />
        </div>
        {/* sea */}
        <div className="absolute inset-x-0 bottom-0 h-14 bg-[#075985]/85" aria-hidden>
          <div className="flex justify-around pt-1 text-xl opacity-80"><span>🌊</span><span>🌊</span><span>🌊</span><span>🌊</span></div>
        </div>
        <p className="absolute inset-x-0 bottom-[62px] text-center text-xs font-black text-white/85">👆 Tap to drop</p>
        <span className="sr-only">{width}</span>
      </div>
      <div className="mx-3 mb-4 mt-3">
        <button data-testid="stack-drop" onClick={drop} className={`tb-btn w-full py-4 text-lg ${PRESS}`}>
          ⬇️ DROP
        </button>
      </div>
    </div>
  );
}

// ─── 2. Tentmaker — sliding puzzle ───────────────────────────────────────────
// 3×3 picture of Paul's tent. Shuffled by 14 random slides from the solved
// board, so it is always solvable. Slide tiles into the gap to rebuild it.
const TENT_TILES = [
  { emoji: "☀️", bg: "linear-gradient(135deg,#fde68a,#38bdf8)" },
  { emoji: "☁️", bg: "linear-gradient(135deg,#bae6fd,#60a5fa)" },
  { emoji: "🌴", bg: "linear-gradient(135deg,#7dd3fc,#34d399)" },
  { emoji: "🐪", bg: "linear-gradient(135deg,#fcd34d,#f59e0b)" },
  { emoji: "⛺", bg: "linear-gradient(135deg,#fbbf24,#d97706)" },
  { emoji: "🌴", bg: "linear-gradient(135deg,#a7f3d0,#f59e0b)" },
  { emoji: "🪨", bg: "linear-gradient(135deg,#fde68a,#b45309)" },
  { emoji: "🔥", bg: "linear-gradient(135deg,#fed7aa,#ea580c)" },
];
const BLANK = 8;

function shuffledTent(): number[] {
  for (let attempt = 0; attempt < 60; attempt++) {
    const board = [0, 1, 2, 3, 4, 5, 6, 7, BLANK];
    let blank = BLANK;
    let prev = -1;
    for (let i = 0; i < 14; i++) {
      const r = Math.floor(blank / 3), c = blank % 3;
      const options = [
        r > 0 ? blank - 3 : -1, r < 2 ? blank + 3 : -1,
        c > 0 ? blank - 1 : -1, c < 2 ? blank + 1 : -1,
      ].filter((p) => p >= 0 && p !== prev);
      const pick = options[Math.floor(Math.random() * options.length)];
      prev = blank;
      [board[blank], board[pick]] = [board[pick], board[blank]];
      blank = pick;
    }
    const misplaced = board.filter((tile, pos) => tile !== pos).length;
    if (misplaced >= 5) return board;
  }
  return [1, 0, 2, 3, 4, 5, 6, BLANK, 7];
}

export function TentGame({ onEnd }: { onEnd: OnEnd }) {
  const [board, setBoard] = useState<number[]>(shuffledTent);
  const [moves, setMoves] = useState(0);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Slide the tiles — build the tent! ⛺");
  const s = useRef({ moves: 0, t: 0, over: false, board: [] as number[] });
  if (s.current.board.length === 0) s.current.board = board;
  const DURATION = 35;

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1;
      setLeft(Math.max(0, DURATION - st.t));
      if (st.t >= DURATION) {
        st.over = true;
        const correct = st.board.filter((tile, pos) => tile === pos && tile !== BLANK).length;
        setMsg("Time's up…");
        setTimeout(() => onEnd({ score: correct * 50, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const slide = (pos: number) => {
    const st = s.current; if (st.over) return;
    const blank = st.board.indexOf(BLANK);
    const adjacent =
      (Math.floor(pos / 3) === Math.floor(blank / 3) && Math.abs(pos - blank) === 1) ||
      Math.abs(pos - blank) === 3;
    if (!adjacent) return;
    const next = [...st.board];
    [next[blank], next[pos]] = [next[pos], next[blank]];
    st.board = next; setBoard(next);
    st.moves += 1; setMoves(st.moves);
    if (next.every((tile, i) => tile === i)) {
      st.over = true;
      const score = Math.max(400, 450 + Math.round(Math.max(0, DURATION - st.t)) * 10 - st.moves * 3);
      setMsg("Tent finished — home sweet home! ⛺🎉");
      setTimeout(() => onEnd({ score, won: true }), 1000);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <span className="text-lg leading-none" aria-hidden>⛺</span>
        <TimerBar fraction={left / DURATION} />
        <span className="text-sm font-black text-white">👆 {moves}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      {/* finished-picture preview */}
      <div className="mb-2 flex items-center justify-center gap-2" aria-hidden>
        <span className="text-[11px] font-black text-white/55">GOAL</span>
        <div className="grid grid-cols-3 gap-0.5 rounded-lg bg-white/10 p-1 ring-1 ring-white/20">
          {[...TENT_TILES.map((t) => t.emoji), "🏜️"].map((e, i) => (
            <span key={i} className="flex h-5 w-5 items-center justify-center rounded bg-white/15 text-[13px] leading-none">{e}</span>
          ))}
        </div>
      </div>
      <div data-testid="tent-field" className="mx-auto mb-4 grid aspect-square w-[min(92vw,380px)] select-none grid-cols-3 gap-2 px-1">
        {board.map((tile, pos) =>
          tile === BLANK ? (
            <div key="blank" data-blank data-pos={pos}
              className="rounded-2xl border-2 border-dashed border-white/25 bg-white/5" aria-hidden>
            </div>
          ) : (
            <button key={tile} data-tile={tile} data-pos={pos} onClick={() => slide(pos)}
              aria-label={`Tile ${tile + 1}`}
              className={`flex items-center justify-center rounded-2xl text-[46px] leading-none shadow-lg ring-1 ring-black/20 ${PRESS}`}
              style={{ background: TENT_TILES[tile].bg }}>
              {TENT_TILES[tile].emoji}
            </button>
          ),
        )}
      </div>
    </div>
  );
}

// ─── 3. Letter Run — route order ─────────────────────────────────────────────
// Paul's letters must reach 7 cities in the order shown at the top. The map
// never changes; only the delivery order is shuffled each run.
const CITIES: { name: string; x: number; y: number }[] = [
  { name: "Jerusalem", x: 82, y: 76 },
  { name: "Antioch", x: 85, y: 46 },
  { name: "Ephesus", x: 69, y: 40 },
  { name: "Corinth", x: 43, y: 54 },
  { name: "Philippi", x: 57, y: 27 },
  { name: "Athens", x: 47, y: 41 },
  { name: "Rome", x: 17, y: 21 },
];

export function LetterGame({ onEnd }: { onEnd: OnEnd }) {
  const [order] = useState<string[]>(() => {
    const names = CITIES.map((c) => c.name);
    for (let i = names.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [names[i], names[j]] = [names[j], names[i]];
    }
    return names;
  });
  const [delivered, setDelivered] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Deliver Paul's letters in order! ✉️");
  const [wrongCity, setWrongCity] = useState<string | null>(null);
  const s = useRef({ delivered: 0, hearts: 3, t: 0, over: false });
  const DURATION = 35;

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1;
      setLeft(Math.max(0, DURATION - st.t));
      if (st.t >= DURATION) {
        st.over = true;
        setMsg("The road is long…");
        setTimeout(() => onEnd({ score: st.delivered * 70, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visit = (name: string) => {
    const st = s.current; if (st.over) return;
    if (name === order[st.delivered]) {
      st.delivered += 1; setDelivered(st.delivered);
      setWrongCity(null);
      if (st.delivered >= order.length) {
        st.over = true;
        const score = 500 + Math.round(Math.max(0, DURATION - st.t)) * 8 + st.hearts * 50;
        setMsg("Every letter delivered! ✉️🎉");
        setTimeout(() => onEnd({ score, won: true }), 1000);
      } else {
        setMsg(`Delivered to ${name}! ✉️ ${st.delivered}/${order.length}`);
      }
    } else if (!order.slice(0, st.delivered).includes(name)) {
      st.hearts -= 1; setHearts(st.hearts);
      setWrongCity(name);
      setMsg(st.hearts > 0 ? "Wrong city! Check the list 📜" : "Lost on the road…");
      if (st.hearts <= 0) {
        st.over = true;
        setTimeout(() => onEnd({ score: st.delivered * 70, won: false }), 900);
      }
    }
  };

  const routePoints = order
    .slice(0, delivered)
    .map((name) => CITIES.find((c) => c.name === name)!)
    .map((c) => `${c.x},${c.y}`)
    .join(" ");

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / DURATION} />
        <span className="text-sm font-black text-white">✉️ {delivered}/{order.length}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      {/* delivery order — the task list */}
      <div data-letter-order={order.join(",")} data-delivered={delivered}
        className="mx-3 mb-2 flex flex-wrap items-center justify-center gap-1.5">
        {order.map((name, i) => (
          <span key={name}
            className={`rounded-full px-2.5 py-1 text-xs font-black ring-1 ${
              i < delivered
                ? "bg-emerald-400/25 text-emerald-200 ring-emerald-300/40 line-through"
                : i === delivered
                  ? "bg-amber-300 text-amber-950 ring-amber-200"
                  : "bg-white/10 text-white/75 ring-white/20"
            }`}>
            {i + 1}. {name}{i < delivered ? " ✓" : ""}
          </span>
        ))}
      </div>
      <div data-testid="letter-field" data-letter-order={order.join(",")} data-delivered={delivered}
        className="relative mx-3 mb-4 min-h-0 flex-1 select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#fde68a] via-[#fcd34d] to-[#d97706] ring-1 ring-white/15">
        {/* sea */}
        <div className="absolute left-[4%] top-[52%] h-[42%] w-[58%] rounded-[45%] bg-[#38bdf8]/80" aria-hidden>
          <span className="absolute left-4 top-4 text-2xl">🌊</span>
          <span className="absolute bottom-4 right-6 text-2xl">⛵</span>
        </div>
        <div className="absolute right-3 top-3 text-2xl opacity-80" aria-hidden>☀️</div>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {delivered > 1 && (
            <polyline points={routePoints} fill="none" stroke="#b45309" strokeWidth="1.6"
              strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3 2" opacity="0.9" />
          )}
        </svg>
        {CITIES.map((city) => {
          const done = order.slice(0, delivered).includes(city.name);
          return (
            <button key={city.name} data-city={city.name} onClick={() => visit(city.name)}
              aria-label={city.name}
              className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center ${PRESS}`}
              style={{ left: `${city.x}%`, top: `${city.y}%` }}>
              <span className={`flex h-11 w-11 items-center justify-center rounded-full text-[22px] leading-none shadow-lg ring-2 ${
                done
                  ? "bg-emerald-400 ring-emerald-100"
                  : wrongCity === city.name
                    ? "bg-red-400 ring-red-100"
                    : "bg-white ring-amber-700/50"
              }`}>
                {done ? "✉️" : "🏛️"}
              </span>
              <span className="mt-0.5 rounded-full bg-amber-950/70 px-1.5 py-px text-[11px] font-black text-amber-50">
                {city.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
