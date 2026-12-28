// Jonah's 3 mini-games (Slice 5a). Mechanics: dodge / flick-toss / buoyancy.

import { useEffect, useRef, useState } from "react";
import { Hearts, PRESS, TimerBar, type GameResult } from "./GameShell";

type OnEnd = (result: GameResult) => void;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function Hud({ hearts, score, frac, label }: { hearts: number; score: number; frac: number; label: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2">
      <Hearts n={hearts} />
      <TimerBar fraction={frac} />
      <span className="text-sm font-black text-white">{label} {score}</span>
    </div>
  );
}

// ─── 1. Storm at Sea — dodge ─────────────────────────────────────────────────
interface Obstacle { id: number; x: number; y: number; vy: number; emoji: string; passed: boolean }

export function StormGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [ship, setShip] = useState({ x: 175, y: 430 });
  const [obs, setObs] = useState<Obstacle[]>([]);
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Drag the ship — dodge the waves!");
  const s = useRef({ ship: { x: 175, y: 430 }, obs: [] as Obstacle[], hearts: 3, score: 0, t: 0, spawn: 1.2, invuln: 0, over: false, nextId: 1 });

  useEffect(() => {
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      const st = s.current;
      if (!st.over) {
        st.t += dt; st.invuln = Math.max(0, st.invuln - dt);
        const W = fieldRef.current?.clientWidth || 350;
        const H = fieldRef.current?.clientHeight || 520;
        st.spawn -= dt;
        if (st.spawn <= 0 && st.t > 1) {
          st.spawn = Math.max(0.72, 1.2 - st.t * 0.013);
          st.obs.push({ id: st.nextId++, x: 30 + Math.random() * (W - 60), y: -40, vy: 132 + st.t * 3.4 + Math.random() * 44, emoji: ["🌊", "📦", "🛢️", "🌊"][st.nextId % 4], passed: false });
        }
        for (const o of st.obs) {
          o.y += o.vy * dt;
          if (!o.passed && o.y > st.ship.y + 30) {
            o.passed = true;
            const near = Math.abs(o.x - st.ship.x) < 85;
            st.score += near ? 35 : 15;
            if (near) setMsg("Close one! +35");
          }
          if (st.invuln <= 0 && Math.hypot(o.x - st.ship.x, o.y - st.ship.y) < 40) {
            st.hearts -= 1; st.invuln = 1.4; o.y = H + 80;
            setHearts(st.hearts); setMsg(st.hearts > 0 ? "Crash! Keep going!" : "The ship is breaking up…");
            if (st.hearts <= 0) { st.over = true; setTimeout(() => onEnd({ score: st.score, won: false }), 800); }
          }
        }
        st.obs = st.obs.filter((o) => o.y < H + 60);
        st.score += dt * 6;
        setObs([...st.obs]); setScore(Math.round(st.score)); setLeft(Math.max(0, 35 - st.t));
        if (st.t >= 35 && !st.over) {
          st.over = true; st.score += st.hearts * 60;
          setScore(Math.round(st.score)); setMsg("You survived the storm! 🌤️");
          setTimeout(() => onEnd({ score: Math.round(st.score), won: true }), 900);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const move = (e: React.PointerEvent) => {
    const rect = fieldRef.current!.getBoundingClientRect();
    const x = clamp(e.clientX - rect.left, 34, rect.width - 34);
    const y = clamp(e.clientY - rect.top, rect.height * 0.45, rect.height - 44);
    s.current.ship = { x, y }; setShip({ x, y });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Hud hearts={hearts} score={score} frac={left / 35} label="⭐" />
      <p className="px-4 pb-1 text-center text-sm font-black text-cyan-200">{msg}</p>
      <div ref={fieldRef} data-testid="storm-field" data-ship-x={Math.round(ship.x)} data-ship-y={Math.round(ship.y)}
        className="relative mx-3 mb-4 min-h-0 flex-1 touch-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#082f49] via-[#075985] to-[#0c4a6e] ring-1 ring-white/15"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={(e) => { if (e.buttons) move(e); }}>
        <div className="absolute inset-x-0 top-3 text-center text-2xl opacity-70" aria-hidden>⛈️ 🌧️ ⛈️</div>
        {obs.map((o) => (
          <span key={o.id} data-obstacle data-x={Math.round(o.x)} data-y={Math.round(o.y)} className="absolute -translate-x-1/2 -translate-y-1/2 text-[44px] leading-none" style={{ left: o.x, top: o.y }} aria-hidden>{o.emoji}</span>
        ))}
        <span className="absolute -translate-x-1/2 -translate-y-1/2 text-[58px] leading-none drop-shadow-[0_10px_16px_rgba(0,0,0,0.5)]" style={{ left: ship.x, top: ship.y }} aria-hidden>⛵</span>
      </div>
    </div>
  );
}

// ─── 2. Cargo Overboard — flick-toss ─────────────────────────────────────────
interface Crate { id: number; x: number; y: number; emoji: string; gone: boolean; fly?: { dx: number; dy: number } }

export function CargoGame({ onEnd }: { onEnd: OnEnd }) {
  const [crates, setCrates] = useState<Crate[]>(() => {
    const emojis = ["📦", "🛢️", "🧺", "🏺", "📦", "🪵", "🧺", "📦", "🛢️", "🏺", "📦", "🧺"];
    return emojis.map((emoji, i) => ({ id: i, x: 12 + (i % 4) * 24, y: 16 + Math.floor(i / 4) * 24, emoji, gone: false }));
  });
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(35);
  const [water, setWater] = useState(12);
  const [msg, setMsg] = useState("Flick the cargo overboard!");
  const [jonahFly, setJonahFly] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const s = useRef({ thrown: 0, hearts: 3, score: 0, t: 0, water: 12, over: false });

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1; st.water = Math.min(92, st.water + 0.22);
      setLeft(Math.max(0, 35 - st.t)); setWater(st.water);
      if (st.t >= 35 || st.water >= 92) {
        st.over = true; setMsg("The ship is sinking…");
        setTimeout(() => onEnd({ score: st.score, won: false }), 800);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flick = (id: number, dx: number, dy: number) => {
    const st = s.current; if (st.over) return;
    if (Math.hypot(dx, dy) < 36) { setMsg("Flick it further! 👉"); return; }
    setCrates((cs) => cs.map((c) => (c.id === id ? { ...c, fly: { dx: dx * 3, dy: dy * 3 - 60 } } : c)));
    setTimeout(() => setCrates((cs) => cs.map((c) => (c.id === id ? { ...c, gone: true } : c))), 260);
    st.thrown += 1; st.score += 60; st.water = Math.max(6, st.water - 5);
    setScore(st.score); setWater(st.water);
    setMsg(st.thrown >= 12 ? "The ship is light again! 🌤️" : `${st.thrown} / 12 overboard!`);
    if (st.thrown >= 12) {
      st.over = true; st.score += Math.round(Math.max(0, 35 - st.t)) * 8 + st.hearts * 40;
      setScore(st.score);
      setTimeout(() => onEnd({ score: st.score, won: true }), 900);
    }
  };

  const flickJonah = (dx: number, dy: number) => {
    const st = s.current; if (st.over || Math.hypot(dx, dy) < 36) return;
    st.hearts -= 1; st.water = Math.min(90, st.water + 22);
    setHearts(st.hearts); setWater(st.water); setJonahFly(true);
    setMsg("Not Jonah! The waves get bigger! 🌊");
    setTimeout(() => setJonahFly(false), 700);
    if (st.hearts <= 0) { st.over = true; setTimeout(() => onEnd({ score: st.score, won: false }), 800); }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Hud hearts={hearts} score={score} frac={left / 35} label="📦" />
      <p className="px-4 pb-1 text-center text-sm font-black text-cyan-200">{msg}</p>
      <div className="relative mx-3 mb-4 min-h-0 flex-1 touch-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#334155] via-[#7c4a21] to-[#5b3413] ring-1 ring-white/15">
        <div className="absolute inset-x-0 top-2 text-center text-xl opacity-80" aria-hidden>⛈️ ⚓ ⛈️</div>
        {crates.filter((c) => !c.gone).map((c) => (
          <button key={c.id} data-crate={c.id} aria-label="Cargo — flick it overboard"
            className="absolute flex h-[68px] w-[68px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl bg-white/10 text-[46px] ring-1 ring-white/20 transition-transform duration-300"
            style={{ left: `${c.x}%`, top: `${c.y}%`, transform: c.fly ? `translate(calc(-50% + ${c.fly.dx}px), calc(-50% + ${c.fly.dy}px)) rotate(50deg)` : undefined, opacity: c.fly ? 0 : 1 }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { id: c.id, x: e.clientX, y: e.clientY }; }}
            onPointerUp={(e) => { if (drag.current?.id === c.id) flick(c.id, e.clientX - drag.current.x, e.clientY - drag.current.y); drag.current = null; }}>
            {c.emoji}
          </button>
        ))}
        <button data-jonah aria-label="Jonah sleeping — do not throw him"
          className="absolute flex h-[68px] w-[68px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl bg-indigo-400/20 text-[42px] ring-1 ring-indigo-300/40 transition-transform duration-500"
          style={{ left: "50%", top: "86%", transform: jonahFly ? "translate(-50%,-160%) rotate(-30deg)" : undefined }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { id: -1, x: e.clientX, y: e.clientY }; }}
          onPointerUp={(e) => { if (drag.current?.id === -1) flickJonah(e.clientX - drag.current.x, e.clientY - drag.current.y); drag.current = null; }}>
          😴
        </button>
        <div className="absolute inset-x-0 bottom-0 bg-cyan-500/45 transition-[height] duration-200" style={{ height: `${water}%` }} aria-hidden>
          <div className="text-center text-lg leading-none">🌊🌊🌊🌊🌊</div>
        </div>
      </div>
    </div>
  );
}

// ─── 3. Down to the Deep — buoyancy ──────────────────────────────────────────
interface Gate { id: number; x: number; gapY: number; passed: boolean }

export function DeepGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [y, setY] = useState(260);
  const [gates, setGates] = useState<Gate[]>([]);
  const [hearts, setHearts] = useState(3);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState("Hold to float up, let go to sink!");
  const s = useRef({ y: 260, vy: 0, gates: [] as Gate[], hearts: 3, score: 0, t: 0, spawn: 1.6, invuln: 0, holding: false, over: false, nextId: 1 });
  const DURATION = 32;

  useEffect(() => {
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      const st = s.current;
      if (!st.over) {
        const W = fieldRef.current?.clientWidth || 350;
        const H = fieldRef.current?.clientHeight || 520;
        st.t += dt; st.invuln = Math.max(0, st.invuln - dt);
        st.vy += (st.holding ? -620 : 520) * dt;
        st.vy = clamp(st.vy, -240, 240);
        st.y = clamp(st.y + st.vy * dt, 36, H - 36);
        st.spawn -= dt;
        if (st.spawn <= 0 && st.t < DURATION - 3) {
          st.spawn = 2.1;
          st.gates.push({ id: st.nextId++, x: W + 40, gapY: 110 + Math.random() * (H - 220), passed: false });
        }
        for (const g of st.gates) {
          g.x -= 128 * dt;
          if (!g.passed && g.x < 78) {
            g.passed = true; st.score += 70; setMsg("Through! 🫧");
          }
          if (st.invuln <= 0 && Math.abs(g.x - 78) < 34 && Math.abs(st.y - g.gapY) > 86) {
            st.hearts -= 1; st.invuln = 1.5;
            setHearts(st.hearts); setMsg(st.hearts > 0 ? "Bump! Watch the rocks!" : "Too deep…");
            if (st.hearts <= 0) { st.over = true; setTimeout(() => onEnd({ score: Math.round(st.score + st.t * 4), won: false }), 800); }
          }
        }
        st.gates = st.gates.filter((g) => g.x > -60);
        setY(st.y); setGates([...st.gates]); setProgress(Math.min(1, st.t / DURATION));
        if (st.t >= DURATION && !st.over) {
          st.over = true; st.score += 200 + st.hearts * 60;
          setMsg("The great fish opens its mouth! 🐋");
          setTimeout(() => onEnd({ score: Math.round(st.score), won: true }), 1000);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nextGate = gates.find((g) => g.x > 60);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={progress} />
        <span className="text-lg" aria-hidden>🐋</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-cyan-200">{msg}</p>
      <div ref={fieldRef} data-testid="deep-field" data-y={Math.round(y)} data-gap={nextGate ? Math.round(nextGate.gapY) : -1} data-gate-x={nextGate ? Math.round(nextGate.x) : -1}
        className="relative mx-3 mb-4 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#0e7490] via-[#155e75] to-[#082f49] ring-1 ring-white/15"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); s.current.holding = true; }}
        onPointerUp={() => { s.current.holding = false; }}
        onPointerLeave={() => { s.current.holding = false; }}
        onPointerCancel={() => { s.current.holding = false; }}>
        <div className="absolute left-3 top-3 text-sm opacity-70" aria-hidden>🫧 🫧 🫧</div>
        {gates.map((g) => (
          <div key={g.id} aria-hidden>
            <div className="absolute w-[52px] rounded-b-3xl bg-[#1e293b]/90 text-center text-3xl ring-1 ring-white/10" style={{ left: g.x - 26, top: 0, height: Math.max(0, g.gapY - 86) }}>🪨</div>
            <div className="absolute w-[52px] rounded-t-3xl bg-[#14532d]/90 text-center text-3xl ring-1 ring-white/10" style={{ left: g.x - 26, top: g.gapY + 86, bottom: 0 }}>🌿</div>
          </div>
        ))}
        {progress > 0.92 && <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[84px]" aria-hidden>🐋</span>}
        <span className="absolute -translate-x-1/2 -translate-y-1/2 text-[52px] leading-none" style={{ left: 78, top: y }} aria-hidden>🧔</span>
        <p className="absolute inset-x-0 bottom-3 text-center text-xs font-black text-white/60">👆 HOLD = up · let go = down</p>
      </div>
    </div>
  );
}
