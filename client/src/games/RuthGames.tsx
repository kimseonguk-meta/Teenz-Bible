// Ruth's 3 mini-games (Slice 5a). Mechanics: trace / balance / counting.

import { useEffect, useRef, useState } from "react";
import { Hearts, PRESS, TimerBar, type GameResult } from "./GameShell";

type OnEnd = (result: GameResult) => void;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ─── 1. Glean the Field — trace ──────────────────────────────────────────────
// Drag a path through the field. Wheat on your path is gathered; stones
// cost a heart. Gather 15 sheaves before the sun sets.
interface Item { id: number; x: number; y: number; kind: "wheat" | "stone"; taken: boolean }

export function GleanGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<Item[]>(() => {
    const list: Item[] = [];
    let id = 0;
    for (let i = 0; i < 22; i++) list.push({ id: id++, x: 8 + Math.random() * 84, y: 8 + Math.random() * 84, kind: "wheat", taken: false });
    for (let i = 0; i < 6; i++) list.push({ id: id++, x: 10 + Math.random() * 80, y: 10 + Math.random() * 80, kind: "stone", taken: false });
    return list;
  });
  const [trail, setTrail] = useState<{ x: number; y: number }[]>([]);
  const [hearts, setHearts] = useState(3);
  const [gathered, setGathered] = useState(0);
  const [left, setLeft] = useState(30);
  const [msg, setMsg] = useState("Draw a path through the wheat!");
  const s = useRef({ gathered: 0, hearts: 3, t: 0, invuln: 0, over: false, down: false });
  const GOAL = 15;

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1; st.invuln = Math.max(0, st.invuln - 0.1);
      setLeft(Math.max(0, 30 - st.t));
      if (st.t >= 30) {
        st.over = true; setMsg("The sun has set…");
        setTimeout(() => onEnd({ score: st.gathered * 50, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const trace = (e: React.PointerEvent) => {
    const st = s.current; if (st.over || !st.down) return;
    const rect = fieldRef.current!.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setTrail((tr) => [...tr.slice(-40), { x, y }]);
    setItems((list) => {
      let changed = false;
      const next = list.map((it) => {
        if (it.taken || Math.hypot(it.x - x, (it.y - y) * 1.4) > 9) return it;
        changed = true;
        if (it.kind === "wheat") {
          st.gathered += 1; setGathered(st.gathered);
          if (st.gathered >= GOAL && !st.over) {
            st.over = true;
            const score = GOAL * 50 + Math.round(Math.max(0, 30 - st.t)) * 8 + st.hearts * 40;
            setMsg("A full basket for Naomi! 🧺");
            setTimeout(() => onEnd({ score, won: true }), 1000);
          } else setMsg(`${st.gathered} / ${GOAL} sheaves!`);
          return { ...it, taken: true };
        }
        if (st.invuln <= 0) {
          st.hearts -= 1; st.invuln = 1.2; setHearts(st.hearts);
          setMsg(st.hearts > 0 ? "Ouch — a stone! Go around!" : "Too many stones…");
          if (st.hearts <= 0 && !st.over) {
            st.over = true;
            setTimeout(() => onEnd({ score: st.gathered * 50, won: false }), 900);
          }
        }
        return { ...it, taken: true };
      });
      return changed ? next : list;
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / 30} />
        <span className="text-sm font-black text-white">🌾 {gathered}/{GOAL}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div ref={fieldRef} data-testid="glean-field"
        className="relative mx-3 mb-4 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#f59e0b]/40 via-[#d97706]/50 to-[#92400e]/70 ring-1 ring-white/15"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); s.current.down = true; trace(e); }}
        onPointerMove={trace}
        onPointerUp={() => { s.current.down = false; setTrail([]); }}
        onPointerLeave={() => { s.current.down = false; }}>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {trail.length > 1 && (
            <polyline points={trail.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#fde68a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
          )}
        </svg>
        {items.filter((it) => !it.taken).map((it) => (
          <span key={it.id} data-item={it.kind} data-x={it.x.toFixed(1)} data-y={it.y.toFixed(1)}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-[38px] leading-none"
            style={{ left: `${it.x}%`, top: `${it.y}%` }} aria-hidden>
            {it.kind === "wheat" ? "🌾" : "🪨"}
          </span>
        ))}
        <p className="absolute inset-x-0 bottom-3 text-center text-xs font-black text-white/75">👆 Drag to gather · avoid 🪨</p>
      </div>
    </div>
  );
}

// ─── 2. Stay Close — balance ─────────────────────────────────────────────────
// Follow Naomi while balancing a grain basket. The needle drifts; tap ◀ ▶
// to steady it. If it tips too far, grain spills and a heart is lost.
export function CloseGame({ onEnd }: { onEnd: OnEnd }) {
  const [tilt, setTilt] = useState(0); // -1 … 1
  const [hearts, setHearts] = useState(3);
  const [progress, setProgress] = useState(0);
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState("Keep the basket steady!");
  const s = useRef({ tilt: 0, vel: 0, hearts: 3, score: 0, t: 0, invuln: 0, over: false });
  const DURATION = 30;

  useEffect(() => {
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      const st = s.current;
      if (!st.over) {
        st.t += dt; st.invuln = Math.max(0, st.invuln - dt);
        // Drift grows over time; gentle at first so nobody loses a heart
        // in the opening seconds.
        const drift = Math.sin(st.t * 1.35) * (0.32 + st.t * 0.016) + Math.sin(st.t * 3.1) * 0.1;
        st.vel += (drift + st.tilt * 0.55) * dt;
        st.vel *= 0.985;
        st.tilt = clamp(st.tilt + st.vel * dt * 2.2, -1.15, 1.15);
        if (Math.abs(st.tilt) < 0.45) st.score += dt * 16;
        if (Math.abs(st.tilt) >= 1 && st.invuln <= 0) {
          st.hearts -= 1; st.invuln = 1.6; st.tilt = 0; st.vel = 0;
          setHearts(st.hearts);
          setMsg(st.hearts > 0 ? "Grain spilled! Steady…" : "The basket tumbles…");
          if (st.hearts <= 0) { st.over = true; setTimeout(() => onEnd({ score: Math.round(st.score), won: false }), 900); }
        }
        setTilt(st.tilt); setProgress(Math.min(1, st.t / DURATION)); setScore(Math.round(st.score));
        if (st.t >= DURATION && !st.over) {
          st.over = true; st.score += 220 + st.hearts * 60;
          setScore(Math.round(st.score));
          setMsg("Home with Naomi — basket full! 🏠");
          setTimeout(() => onEnd({ score: Math.round(st.score), won: true }), 1000);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nudge = (dir: number) => { s.current.vel += dir * 0.34; };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={progress} />
        <span className="text-sm font-black text-white">⭐ {score}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div data-testid="close-field" data-tilt={tilt.toFixed(2)}
        className="relative mx-3 min-h-0 flex-1 select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#fde68a] via-[#fcd34d] to-[#d97706] ring-1 ring-white/15">
        <div className="absolute inset-x-0 top-4 flex justify-around text-3xl opacity-80" aria-hidden>
          <span>🌾</span><span>☀️</span><span>🌾</span>
        </div>
        {/* Naomi ahead */}
        <div className="absolute left-1/2 top-[16%] -translate-x-1/2 text-center" aria-hidden>
          <div className="text-[52px] leading-none">👵</div>
          <div className="text-xs font-black text-amber-950/70">Naomi</div>
        </div>
        {/* Ruth + basket, tilting */}
        <div className="absolute bottom-[16%] left-1/2 text-center" style={{ transform: `translateX(calc(-50% + ${tilt * 52}px)) rotate(${tilt * 16}deg)` }} aria-hidden>
          <div className="text-[54px] leading-none">🧺</div>
          <div className="text-[62px] leading-none">👩</div>
        </div>
        {/* balance meter */}
        <div className="absolute inset-x-8 bottom-5" aria-hidden>
          <div className="relative h-4 rounded-full bg-gradient-to-r from-red-500 via-emerald-400 to-red-500 ring-1 ring-black/20">
            <span className="absolute top-1/2 h-7 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow ring-1 ring-black/30"
              style={{ left: `${50 + clamp(tilt, -1, 1) * 48}%` }} />
          </div>
        </div>
      </div>
      <div className="mx-3 mb-4 mt-3 grid grid-cols-2 gap-3">
        <button data-nudge="left" aria-label="Steady left" onClick={() => nudge(-1)}
          className={`tb-btn py-4 text-2xl ${PRESS}`}>◀</button>
        <button data-nudge="right" aria-label="Steady right" onClick={() => nudge(1)}
          className={`tb-btn py-4 text-2xl ${PRESS}`}>▶</button>
      </div>
    </div>
  );
}

// ─── 3. Count the Grain — counting ───────────────────────────────────────────
// Sheaves tumble down fast. Count them, then tap the right number.
// 5 rounds; a wrong count costs a heart and shows the real number.
export function CountGame({ onEnd }: { onEnd: OnEnd }) {
  const [round, setRound] = useState(1);
  const [falling, setFalling] = useState<{ id: number; x: number; delay: number }[]>([]);
  const [choices, setChoices] = useState<number[]>([]);
  const [phase, setPhase] = useState<"fall" | "choose" | "reveal">("fall");
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState("Count the falling sheaves!");
  const s = useRef({ round: 1, answer: 0, hearts: 3, score: 0, over: false, timer: 0 as unknown as ReturnType<typeof setTimeout> });

  const startRound = (r: number) => {
    const st = s.current;
    const answer = 5 + Math.floor(Math.random() * 8) + (r > 3 ? 2 : 0); // 5–14
    st.answer = answer; st.round = r;
    setRound(r); setPhase("fall"); setMsg("Count the falling sheaves! 🌾");
    setFalling(Array.from({ length: answer }, (_, i) => ({ id: i, x: 6 + Math.random() * 88, delay: i * 0.16 })));
    const opts = new Set<number>([answer]);
    while (opts.size < 4) {
      const v = answer + [-3, -2, -1, 1, 2, 3][Math.floor(Math.random() * 6)];
      if (v > 0) opts.add(v);
    }
    setChoices([...opts].sort(() => Math.random() - 0.5));
    st.timer = setTimeout(() => { setPhase("choose"); setMsg("How many fell?"); }, answer * 160 + 1400);
  };

  useEffect(() => {
    startRound(1);
    return () => clearTimeout(s.current.timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = (v: number) => {
    const st = s.current; if (st.over || phase !== "choose") return;
    setPhase("reveal");
    if (v === st.answer) {
      st.score += 150; setScore(st.score);
      setMsg(`Yes — ${st.answer}! 🎉`);
    } else {
      st.hearts -= 1; setHearts(st.hearts);
      setMsg(`It was ${st.answer}. ${st.hearts > 0 ? "Next round!" : ""}`);
      if (st.hearts <= 0) {
        st.over = true;
        setTimeout(() => onEnd({ score: st.score, won: false }), 1300);
        return;
      }
    }
    setTimeout(() => {
      if (st.round >= 5) {
        st.over = true;
        const won = st.hearts > 0;
        const final = st.score + (won ? st.hearts * 50 : 0);
        setScore(final);
        setTimeout(() => onEnd({ score: final, won }), 500);
      } else startRound(st.round + 1);
    }, 1300);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={round / 5} />
        <span className="text-sm font-black text-white">⭐ {score}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">
        Round {round} / 5 · {msg}
      </p>
      <div className="relative mx-3 min-h-0 flex-1 select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#fef3c7] to-[#f59e0b]/70 ring-1 ring-white/15">
        <style>{`@keyframes tb-fall { from { transform: translateY(-70px) rotate(-14deg); opacity: 0; } 12% { opacity: 1; } to { transform: translateY(430px) rotate(18deg); opacity: 1; } }`}</style>
        {phase === "fall" && falling.map((f) => (
          <span key={`${round}-${f.id}`} data-sheaf className="absolute top-0 text-[44px] leading-none"
            style={{ left: `${f.x}%`, animation: `tb-fall 1.5s ease-in ${f.delay}s both` }} aria-hidden>🌾</span>
        ))}
        {phase !== "fall" && (
          <div className="absolute inset-x-0 bottom-6 text-center text-4xl" aria-hidden>🧺🌾🧺</div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-14 bg-[#92400e]/60" aria-hidden />
      </div>
      <div className="mx-3 mb-4 mt-3 grid grid-cols-4 gap-2.5">
        {choices.map((v) => (
          <button key={v} data-choice={v} disabled={phase !== "choose"} onClick={() => choose(v)}
            className={`rounded-2xl py-4 text-2xl font-black ${PRESS} ${
              phase === "reveal" && v === s.current.answer
                ? "bg-emerald-400 text-emerald-950"
                : "bg-white/12 text-white ring-1 ring-white/25 disabled:opacity-40"
            }`}>
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
