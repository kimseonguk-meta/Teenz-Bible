// Mary's 3 mini-games (Slice 5b). Mechanics: path steering / find the door /
// connect the stars.

import { useEffect, useRef, useState } from "react";
import { Hearts, PRESS, TimerBar, type GameResult } from "./GameShell";

type OnEnd = (result: GameResult) => void;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ─── 4. Follow the Star — path steering ──────────────────────────────────────
// Drag the camel caravan along the glowing path to Bethlehem. Pass each
// waypoint in order; wandering off the path just pauses progress.
const WAYPOINTS = [
  { x: 14, y: 86 }, { x: 30, y: 78 }, { x: 22, y: 64 }, { x: 38, y: 56 },
  { x: 30, y: 42 }, { x: 48, y: 36 }, { x: 44, y: 24 }, { x: 62, y: 30 },
  { x: 72, y: 20 }, { x: 84, y: 16 },
];

export function StarGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [camel, setCamel] = useState({ x: 14, y: 92 });
  const [next, setNext] = useState(0);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Follow the star to Bethlehem!");
  const s = useRef({ next: 0, t: 0, over: false, down: false });

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1;
      setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) {
        st.over = true; setMsg("The night is almost over…");
        setTimeout(() => onEnd({ score: st.next * 40, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const steer = (e: React.PointerEvent) => {
    const st = s.current; if (st.over || !st.down) return;
    const rect = fieldRef.current!.getBoundingClientRect();
    const x = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96);
    const y = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96);
    setCamel({ x, y });
    while (st.next < WAYPOINTS.length) {
      const w = WAYPOINTS[st.next];
      if (Math.hypot(w.x - x, (w.y - y) * 1.3) > 11) break;
      st.next += 1; setNext(st.next);
      if (st.next >= WAYPOINTS.length) {
        st.over = true;
        const score = 500 + Math.round(Math.max(0, 35 - st.t)) * 12;
        setMsg("Bethlehem! The star stops here ⭐");
        setTimeout(() => onEnd({ score, won: true }), 1000);
      } else setMsg(`On the path… ${st.next} / ${WAYPOINTS.length}`);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <span className="text-sm font-black text-white">⭐ {next}/{WAYPOINTS.length}</span>
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">{Math.ceil(left)}s</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div ref={fieldRef} data-testid="star-field"
        data-camel-x={camel.x.toFixed(1)} data-camel-y={camel.y.toFixed(1)} data-next={next}
        className="relative mx-3 mb-4 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#0b1026] via-[#1e1b4b] to-[#312e81] ring-1 ring-white/15"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); s.current.down = true; steer(e); }}
        onPointerMove={steer}
        onPointerUp={() => { s.current.down = false; }}
        onPointerCancel={() => { s.current.down = false; }}>
        {/* glowing dotted path */}
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <polyline
            points={[{ x: 14, y: 92 }, ...WAYPOINTS].map((p) => `${p.x},${p.y}`).join(" ")}
            fill="none" stroke="#fde68a" strokeWidth="1.6" strokeLinecap="round"
            strokeDasharray="0.1 3.2" opacity="0.85" />
        </svg>
        <span className="absolute left-[6%] top-[5%] text-2xl opacity-70" aria-hidden>✨</span>
        <span className="absolute right-[16%] top-[38%] text-xl opacity-60" aria-hidden>✨</span>
        <span className="absolute left-[58%] top-[70%] text-xl opacity-50" aria-hidden>✨</span>
        {/* Bethlehem at the end of the path */}
        <span aria-hidden className="absolute -translate-x-1/2 -translate-y-1/2 text-[54px] leading-none"
          style={{ left: "90%", top: "10%" }}>🏠</span>
        <span aria-hidden className="absolute -translate-x-1/2 text-[34px] leading-none"
          style={{ left: "90%", top: "1%" }}>🌟</span>
        {WAYPOINTS.map((w, i) => (
          <span key={i} data-waypoint={i} data-x={w.x} data-y={w.y} aria-hidden
            className={`absolute -translate-x-1/2 -translate-y-1/2 leading-none ${
              i < next ? "text-[20px] opacity-40" : i === next ? "animate-pulse text-[34px]" : "text-[22px] opacity-80"
            }`}
            style={{ left: `${w.x}%`, top: `${w.y}%` }}>
            {i < next ? "✅" : i === next ? "🌟" : "⭐"}
          </span>
        ))}
        <span aria-hidden className="absolute -translate-x-1/2 -translate-y-1/2 text-[50px] leading-none"
          style={{ left: `${camel.x}%`, top: `${camel.y}%` }}>🐫</span>
        <p className="absolute inset-x-0 bottom-3 text-center text-xs font-black text-white/75">👆 Drag the camel along the ⭐ path</p>
      </div>
    </div>
  );
}

// ─── 5. No Room — find the stable door ───────────────────────────────────────
// 9 doors, one stable. Wrong doors say "No room!" and cost a heart.
// Find the stable on 3 streets to win.
const DOOR_TONES = [
  "from-slate-600 to-slate-800", "from-indigo-600 to-indigo-800", "from-stone-600 to-stone-800",
  "from-blue-700 to-blue-900", "from-purple-700 to-purple-900", "from-teal-700 to-teal-900",
  "from-slate-700 to-slate-900", "from-indigo-700 to-slate-900", "from-stone-700 to-stone-900",
];

export function RoomGame({ onEnd }: { onEnd: OnEnd }) {
  const [round, setRound] = useState(1);
  const [stable, setStable] = useState(() => Math.floor(Math.random() * 9));
  const [tried, setTried] = useState<boolean[]>(() => Array(9).fill(false));
  const [found, setFound] = useState(false);
  const [hearts, setHearts] = useState(3);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Knock on a door — find the stable!");
  const s = useRef({ round: 1, hearts: 3, t: 0, over: false, busy: false });

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1;
      setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) {
        st.over = true; setMsg("Night has fallen…");
        setTimeout(() => onEnd({ score: (st.round - 1) * 150, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tap = (i: number) => {
    const st = s.current;
    if (st.over || st.busy || tried[i]) return;
    if (i === stable) {
      st.busy = true; setFound(true);
      if (st.round >= 3) {
        st.over = true;
        const score = 450 + Math.round(Math.max(0, 35 - st.t)) * 10 + st.hearts * 60;
        setMsg("A stable — a place for the baby! 🌾");
        setTimeout(() => onEnd({ score, won: true }), 1100);
      } else {
        setMsg("The stable! Next street… 🌾");
        setTimeout(() => {
          if (st.over) return;
          st.round += 1; setRound(st.round);
          setStable(Math.floor(Math.random() * 9));
          setTried(Array(9).fill(false)); setFound(false);
          st.busy = false;
          setMsg("Knock on a door — find the stable!");
        }, 1000);
      }
    } else {
      const t = [...tried]; t[i] = true; setTried(t);
      st.hearts -= 1; setHearts(st.hearts);
      if (st.hearts <= 0) {
        st.over = true; setMsg("No room anywhere…");
        setTimeout(() => onEnd({ score: (st.round - 1) * 150, won: false }), 1000);
      } else setMsg("No room!");
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">🏘️ {round}/3</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div data-testid="room-field"
        className="mx-3 mb-4 grid min-h-0 flex-1 grid-cols-3 grid-rows-3 gap-2.5 rounded-[24px] bg-gradient-to-b from-[#111827] via-[#1f2937] to-[#374151] p-3 ring-1 ring-white/15">
        {Array.from({ length: 9 }).map((_, i) => {
          const isStable = i === stable;
          const open = isStable && found;
          return (
            <button key={i} data-door={i} data-stable={isStable ? "1" : "0"}
              aria-label={`Door ${i + 1}`} onClick={() => tap(i)}
              className={`relative flex flex-col items-center justify-center overflow-hidden rounded-t-[28px] rounded-b-xl bg-gradient-to-b ${DOOR_TONES[i]} ring-1 ring-white/20 ${PRESS} ${tried[i] ? "opacity-45" : ""}`}>
              {/* warm light under the stable door + a wisp of hay */}
              {isStable && (
                <>
                  <span aria-hidden className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-amber-300/95 via-amber-400/50 to-transparent" />
                  <span aria-hidden className="absolute bottom-1 right-2 text-[30px] leading-none">🌾</span>
                </>
              )}
              <span className="text-[52px] leading-none" aria-hidden>{open ? "🌟" : "🚪"}</span>
              {tried[i] && <span className="mt-1 text-xs font-black text-red-300">No room!</span>}
              {open && <span className="mt-1 text-xs font-black text-amber-200">The stable! 🌾</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── 6. Treasure These Things — connect the stars ────────────────────────────
// 13 stars in a heart shape. Tap them in number order; each one reveals a
// word of Luke 2:19.
const WORDS = "But Mary treasured up all these things and pondered them in her heart".split(" ");
const STARS = [
  { x: 50, y: 24 }, { x: 62, y: 13 }, { x: 76, y: 14 }, { x: 86, y: 26 },
  { x: 84, y: 42 }, { x: 74, y: 56 }, { x: 62, y: 68 }, { x: 50, y: 80 },
  { x: 38, y: 68 }, { x: 26, y: 56 }, { x: 16, y: 42 }, { x: 15, y: 27 },
  { x: 28, y: 13 },
];

export function TreasureGame({ onEnd }: { onEnd: OnEnd }) {
  const [doneCount, setDoneCount] = useState(0);
  const [shake, setShake] = useState(-1);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Connect the stars, 1 to 13!");
  const s = useRef({ done: 0, wrong: 0, t: 0, over: false });

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1;
      setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) {
        st.over = true; setMsg("The stars fade…");
        setTimeout(() => onEnd({ score: st.done * 40, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tap = (i: number) => {
    const st = s.current;
    if (st.over || i < st.done) return;
    if (i === st.done) {
      st.done += 1; setDoneCount(st.done);
      if (st.done >= 13) {
        st.over = true;
        const score = Math.max(400, 550 + Math.round(Math.max(0, 35 - st.t)) * 10 - st.wrong * 20);
        setMsg("…in her heart ❤️");
        setTimeout(() => onEnd({ score, won: true }), 1200);
      } else setMsg(`${st.done} / 13 stars`);
    } else {
      st.wrong += 1;
      setShake(i);
      setTimeout(() => setShake(-1), 450);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <span className="text-sm font-black text-white">⭐ {doneCount}/13</span>
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">{Math.ceil(left)}s</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div data-testid="treasure-field"
        className="relative mx-3 min-h-0 flex-1 select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#0b1026] via-[#1e1b4b] to-[#4c1d95]/70 ring-1 ring-white/15">
        <style>{`@keyframes tb-shake { 0%,100% { transform: translate(-50%,-50%); } 25% { transform: translate(calc(-50% - 5px),-50%); } 75% { transform: translate(calc(-50% + 5px),-50%); } }`}</style>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {doneCount > 1 && (
            <polyline
              points={STARS.slice(0, doneCount).map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none" stroke="#f9a8d4" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
          )}
        </svg>
        {STARS.map((p, i) => {
          const done = i < doneCount;
          return (
            <button key={i} data-star={i + 1} data-done={done ? "1" : "0"}
              aria-label={`Star ${i + 1}`} onClick={() => tap(i)}
              className={`absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center ${PRESS}`}
              style={{
                left: `${p.x}%`, top: `${p.y}%`,
                animation: shake === i ? "tb-shake 0.4s ease-in-out" : undefined,
              }}>
              <span className={`leading-none ${done ? "text-[38px]" : "text-[30px] opacity-85"}`} aria-hidden>
                {done ? "🌟" : "⭐"}
              </span>
              <span className={`absolute -bottom-1 rounded-full px-1.5 text-[11px] font-black leading-tight ${
                done ? "bg-pink-400 text-pink-950" : "bg-white/20 text-white"
              }`} aria-hidden>
                {i + 1}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mx-3 mb-4 mt-3 min-h-[44px] rounded-2xl bg-white/8 px-4 py-2.5 text-center text-[15px] font-black leading-snug text-amber-100 ring-1 ring-white/15">
        {doneCount > 0 ? WORDS.slice(0, doneCount).join(" ") : "✨"}
      </p>
    </div>
  );
}
