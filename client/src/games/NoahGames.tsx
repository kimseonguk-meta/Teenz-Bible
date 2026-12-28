// Noah's 3 mini-games (Slice 5b). Mechanics: memory match / rotate-to-fit /
// drag steering.

import { useEffect, useRef, useState } from "react";
import { Hearts, PRESS, TimerBar, type GameResult } from "./GameShell";

type OnEnd = (result: GameResult) => void;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ─── 1. Two by Two — memory match ────────────────────────────────────────────
// 12 cards, 6 animal pairs. Tap to flip; a match stays, a miss flips back.
const ANIMALS = ["🦒", "🦁", "🐘", "🦓", "🐵", "🦉"];

export function TwoGame({ onEnd }: { onEnd: OnEnd }) {
  const [cards] = useState<string[]>(() =>
    [...ANIMALS, ...ANIMALS].sort(() => Math.random() - 0.5),
  );
  const [matched, setMatched] = useState<boolean[]>(() => Array(12).fill(false));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [pairs, setPairs] = useState(0);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Find the pairs — two by two!");
  const s = useRef({ pairs: 0, wrong: 0, t: 0, over: false, lock: false });

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1;
      setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) {
        st.over = true; setMsg("The rain is coming…");
        setTimeout(() => onEnd({ score: st.pairs * 80, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tap = (i: number) => {
    const st = s.current;
    if (st.over || st.lock || matched[i] || flipped.includes(i)) return;
    const next = [...flipped, i];
    setFlipped(next);
    if (next.length < 2) return;
    const [a, b] = next;
    if (cards[a] === cards[b]) {
      const m = [...matched]; m[a] = true; m[b] = true;
      setMatched(m); setFlipped([]);
      st.pairs += 1; setPairs(st.pairs);
      if (st.pairs >= 6) {
        st.over = true;
        const score = Math.max(400, 600 + Math.round(Math.max(0, 35 - st.t)) * 8 - st.wrong * 15);
        setMsg("All aboard, two by two! 🚢");
        setTimeout(() => onEnd({ score, won: true }), 1000);
      } else setMsg(`A pair! ${st.pairs} / 6`);
    } else {
      st.wrong += 1; st.lock = true;
      setMsg("Not a pair — try again!");
      setTimeout(() => { setFlipped([]); st.lock = false; }, 700);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <span className="text-sm font-black text-white">🐾 {pairs}/6</span>
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">{Math.ceil(left)}s</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div data-testid="two-field"
        className="mx-3 mb-4 grid min-h-0 flex-1 grid-cols-3 grid-rows-4 gap-2.5 rounded-[24px] bg-gradient-to-b from-sky-400/30 via-teal-500/30 to-blue-700/50 p-3 ring-1 ring-white/15">
        {cards.map((animal, i) => {
          const faceUp = matched[i] || flipped.includes(i);
          return (
            <button key={i} data-card={i} data-animal={animal} data-matched={matched[i] ? "1" : "0"}
              aria-label={faceUp ? animal : "Hidden card"} onClick={() => tap(i)}
              className={`flex items-center justify-center rounded-2xl text-[44px] leading-none ${PRESS} ${
                matched[i]
                  ? "bg-emerald-400/85 ring-2 ring-emerald-200"
                  : faceUp
                    ? "bg-amber-100 ring-2 ring-amber-300"
                    : "bg-gradient-to-br from-amber-700 to-amber-900 ring-1 ring-white/25"
              }`}>
              {faceUp ? animal : "🌊"}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── 2. Build the Ark — rotate to fit ────────────────────────────────────────
// 8 beams. Tap a beam to rotate it 45°; line it up with its glowing slot.
interface Beam { angle: number; target: number; done: boolean }

export function ArkGame({ onEnd }: { onEnd: OnEnd }) {
  const [beams, setBeams] = useState<Beam[]>(() => {
    const targets = [0, 45, 90, 135, 0, 90, 45, 135].sort(() => Math.random() - 0.5);
    return targets.map((target) => {
      let angle = target;
      while (angle === target) angle = [0, 45, 90, 135][Math.floor(Math.random() * 4)];
      return { angle, target, done: false };
    });
  });
  const [fitted, setFitted] = useState(0);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Tap each beam to turn it into place!");
  const s = useRef({ fitted: 0, t: 0, over: false });

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1;
      setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) {
        st.over = true; setMsg("The rain is coming…");
        setTimeout(() => onEnd({ score: st.fitted * 60, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tap = (i: number) => {
    const st = s.current;
    if (st.over || beams[i].done) return;
    const angle = (beams[i].angle + 45) % 180;
    const done = angle === beams[i].target;
    setBeams(beams.map((b, j) => (j === i ? { ...b, angle, done } : b)));
    if (done) {
      st.fitted += 1; setFitted(st.fitted);
      if (st.fitted >= 8) {
        st.over = true;
        const score = 500 + Math.round(Math.max(0, 35 - st.t)) * 12;
        setMsg("The ark is ready! 🛳️");
        setTimeout(() => onEnd({ score, won: true }), 1000);
      } else setMsg(`Snap! ${st.fitted} / 8 beams`);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <span className="text-sm font-black text-white">🪵 {fitted}/8</span>
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">{Math.ceil(left)}s</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div data-testid="ark-field"
        className="relative mx-3 mb-4 min-h-0 flex-1 select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#b45309]/60 via-[#92400e]/70 to-[#451a03]/90 ring-1 ring-white/15">
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[190px] leading-none opacity-15" aria-hidden>🛳️</div>
        <div className="relative grid h-full grid-cols-2 grid-rows-4 gap-2 p-3">
          {beams.map((b, i) => (
            <button key={i} data-beam={i} data-angle={b.angle} data-target={b.target} data-done={b.done ? "1" : "0"}
              aria-label={`Beam ${i + 1}`} onClick={() => tap(i)}
              className={`relative flex items-center justify-center rounded-2xl bg-black/25 ring-1 ring-white/10 ${PRESS}`}>
              {/* glowing slot silhouette at the target angle */}
              <span aria-hidden className="absolute h-[22px] w-[62%] rounded-full border-[3px] border-dashed border-amber-200/80 bg-amber-200/10 shadow-[0_0_14px_rgba(253,230,138,0.45)]"
                style={{ transform: `rotate(${b.target}deg)` }} />
              {/* the beam itself */}
              <span aria-hidden
                className={`absolute flex h-[22px] w-[62%] items-center justify-center rounded-full text-[15px] leading-none shadow-lg transition-transform duration-200 ${
                  b.done ? "bg-emerald-500 ring-2 ring-emerald-200" : "bg-gradient-to-r from-[#a16207] via-[#ca8a04] to-[#854d0e] ring-1 ring-black/40"
                }`}
                style={{ transform: `rotate(${b.angle}deg)` }}>
                🪵
              </span>
              {b.done && <span className="absolute right-2 top-1 text-sm" aria-hidden>✅</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── 3. Dove Flight — drag steering ──────────────────────────────────────────
// Drag the dove to the olive branch, then back to the ark. Dodge storm clouds.
interface Cloud { x: number; y: number; vx: number; vy: number }
const BRANCH = { x: 84, y: 16 };
const ARK = { x: 14, y: 80 };

export function DoveGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [dove, setDove] = useState({ x: 14, y: 68 });
  const [clouds, setClouds] = useState<Cloud[]>([
    { x: 42, y: 24, vx: 3.2, vy: 1.6 },
    { x: 66, y: 44, vx: -2.6, vy: 2.0 },
    { x: 36, y: 52, vx: 2.4, vy: -1.8 },
    { x: 80, y: 58, vx: -3.0, vy: -1.4 },
  ]);
  const [hearts, setHearts] = useState(3);
  const [hasBranch, setHasBranch] = useState(false);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Get the olive branch!");
  const s = useRef({
    dove: { x: 14, y: 68 }, hearts: 3, hasBranch: false,
    t: 0, invuln: 0, over: false, down: false,
    clouds: [
      { x: 42, y: 24, vx: 3.2, vy: 1.6 },
      { x: 66, y: 44, vx: -2.6, vy: 2.0 },
      { x: 36, y: 52, vx: 2.4, vy: -1.8 },
      { x: 80, y: 58, vx: -3.0, vy: -1.4 },
    ] as Cloud[],
  });

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      const dt = 0.05;
      st.t += dt; st.invuln = Math.max(0, st.invuln - dt);
      setLeft(Math.max(0, 35 - st.t));
      // Clouds drift slowly inside the upper/middle field, away from the
      // dove's start corner, so standing still costs nothing early on.
      st.clouds = st.clouds.map((c) => {
        let { x, y, vx, vy } = c;
        x += vx * dt; y += vy * dt;
        if (x < 26 || x > 92) vx = -vx;
        if (y < 10 || y > 62) vy = -vy;
        return { x: clamp(x, 26, 92), y: clamp(y, 10, 62), vx, vy };
      });
      setClouds(st.clouds);
      // Storm hit?
      if (st.invuln <= 0 && st.clouds.some((c) => Math.hypot(c.x - st.dove.x, (c.y - st.dove.y) * 1.3) < 10)) {
        st.hearts -= 1; st.invuln = 1.2; setHearts(st.hearts);
        if (st.hearts <= 0) {
          st.over = true; setMsg("The storm is too strong…");
          setTimeout(() => onEnd({ score: st.hasBranch ? 250 : 80, won: false }), 900);
          return;
        }
        setMsg("Ouch — a storm cloud! ⛈️");
      }
      if (st.t >= 35 && !st.over) {
        st.over = true; setMsg("The rain is coming…");
        setTimeout(() => onEnd({ score: st.hasBranch ? 300 : 80, won: false }), 900);
      }
    }, 50);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const steer = (e: React.PointerEvent) => {
    const st = s.current; if (st.over || !st.down) return;
    const rect = fieldRef.current!.getBoundingClientRect();
    const x = clamp(((e.clientX - rect.left) / rect.width) * 100, 5, 95);
    const y = clamp(((e.clientY - rect.top) / rect.height) * 100, 5, 95);
    st.dove = { x, y }; setDove({ x, y });
    if (!st.hasBranch && Math.hypot(BRANCH.x - x, (BRANCH.y - y) * 1.3) < 11) {
      st.hasBranch = true; setHasBranch(true);
      setMsg("Fly back to the ark!");
    } else if (st.hasBranch && Math.hypot(ARK.x - x, (ARK.y - y) * 1.3) < 12) {
      st.over = true;
      const score = 550 + Math.round(Math.max(0, 35 - st.t)) * 10 + st.hearts * 50;
      setMsg("Dry land is near! 🌿");
      setTimeout(() => onEnd({ score, won: true }), 1000);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">{hasBranch ? "🌿" : "🕊️"}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div ref={fieldRef} data-testid="dove-field"
        data-dove-x={dove.x.toFixed(1)} data-dove-y={dove.y.toFixed(1)}
        className="relative mx-3 mb-4 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-sky-300/50 via-sky-500/40 to-blue-700/60 ring-1 ring-white/15"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); s.current.down = true; steer(e); }}
        onPointerMove={steer}
        onPointerUp={() => { s.current.down = false; }}
        onPointerCancel={() => { s.current.down = false; }}>
        <span data-ark data-x={ARK.x} data-y={ARK.y} aria-hidden
          className="absolute -translate-x-1/2 -translate-y-1/2 text-[56px] leading-none"
          style={{ left: `${ARK.x}%`, top: `${ARK.y}%` }}>🚢</span>
        {!hasBranch && (
          <span data-branch data-x={BRANCH.x} data-y={BRANCH.y} aria-hidden
            className="absolute -translate-x-1/2 -translate-y-1/2 animate-pulse text-[46px] leading-none"
            style={{ left: `${BRANCH.x}%`, top: `${BRANCH.y}%` }}>🌿</span>
        )}
        {clouds.map((c, i) => (
          <span key={i} data-cloud={i} data-x={c.x.toFixed(1)} data-y={c.y.toFixed(1)} aria-hidden
            className="absolute -translate-x-1/2 -translate-y-1/2 text-[48px] leading-none"
            style={{ left: `${c.x}%`, top: `${c.y}%` }}>⛈️</span>
        ))}
        <span aria-hidden
          className={`absolute -translate-x-1/2 -translate-y-1/2 text-[50px] leading-none ${s.current.invuln > 0 ? "opacity-40" : ""}`}
          style={{ left: `${dove.x}%`, top: `${dove.y}%` }}>
          🕊️{hasBranch && <span className="text-[26px]">🌿</span>}
        </span>
        <p className="absolute inset-x-0 bottom-3 text-center text-xs font-black text-white/75">👆 Drag the dove · avoid ⛈️</p>
      </div>
    </div>
  );
}
