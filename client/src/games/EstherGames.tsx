// Esther's 3 mini-games (Slice 5a). Mechanics: sneak / scroll-find / runner jump.

import { useEffect, useRef, useState } from "react";
import { Hearts, PRESS, TimerBar, type GameResult } from "./GameShell";

type OnEnd = (result: GameResult) => void;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ─── 1. Walk to the Throne — sneak ───────────────────────────────────────────
// Hold to walk. Guards watch, warn, then turn away. Walking while watched
// costs a heart and sends Esther back a few steps.
export function ThroneGame({ onEnd }: { onEnd: OnEnd }) {
  const [progress, setProgress] = useState(0);
  const [guard, setGuard] = useState<"watch" | "warn" | "away">("away");
  const [hearts, setHearts] = useState(3);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Hold to walk — freeze when guards look!");
  const s = useRef({ progress: 0, hearts: 3, t: 0, holding: false, caughtCooldown: 0, watchHold: 0, over: false });

  // Guard cycle: away 2.4s → warn 0.8s → watch 1.7s, speeding up a little.
  const guardAt = (t: number) => {
    const cycle = Math.max(3.6, 4.9 - t * 0.03);
    const p = t % cycle;
    if (p < cycle * 0.49) return "away" as const;
    if (p < cycle * 0.65) return "warn" as const;
    return "watch" as const;
  };

  useEffect(() => {
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      const st = s.current;
      if (!st.over) {
        st.t += dt; st.caughtCooldown = Math.max(0, st.caughtCooldown - dt);
        const g = guardAt(st.t); setGuard(g);
        if (st.holding) {
          // 0.4s grace after guards turn: freezing is a reaction, not a reflex test.
          st.watchHold = g === "watch" ? st.watchHold + dt : 0;
          if (g === "watch" && st.watchHold > 0.4 && st.caughtCooldown <= 0) {
            st.hearts -= 1; st.caughtCooldown = 1.6;
            st.progress = Math.max(0, st.progress - 14);
            setHearts(st.hearts);
            setMsg(st.hearts > 0 ? "Spotted! Back a few steps!" : "The guards stop you…");
            if (st.hearts <= 0) { st.over = true; setTimeout(() => onEnd({ score: Math.round(st.progress * 6), won: false }), 900); }
          } else if (g !== "watch") {
            st.progress = clamp(st.progress + dt * 8.6, 0, 100);
          }
        }
        setProgress(st.progress); setLeft(Math.max(0, 35 - st.t));
        if (st.progress >= 100 && !st.over) {
          st.over = true;
          const score = 600 + Math.round(Math.max(0, 35 - st.t)) * 7 + st.hearts * 40;
          setMsg("The king holds out his golden scepter! 👑");
          setTimeout(() => onEnd({ score, won: true }), 1100);
        } else if (st.t >= 35 && !st.over) {
          st.over = true; setMsg("The court day is over…");
          setTimeout(() => onEnd({ score: Math.round(st.progress * 6), won: false }), 900);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">👑 {Math.round(progress)}%</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-pink-200">{msg}</p>
      <div data-testid="throne-field" data-guard={guard} data-progress={Math.round(progress)}
        className="relative mx-3 mb-4 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#500724] via-[#831843] to-[#9d174d] ring-1 ring-white/15"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); s.current.holding = true; }}
        onPointerUp={() => { s.current.holding = false; }}
        onPointerLeave={() => { s.current.holding = false; }}
        onPointerCancel={() => { s.current.holding = false; }}>
        <div className="absolute inset-x-0 top-3 text-center" aria-hidden>
          <div className="text-[46px] leading-none">👑</div>
          <div className="text-3xl">🤴 ✨</div>
        </div>
        {/* guards */}
        <div className="absolute inset-x-0 top-[30%] flex justify-around" aria-hidden>
          {[0, 1].map((i) => (
            <div key={i} className="text-center">
              <div className="text-[52px] leading-none">💂</div>
              <div className={`text-2xl ${guard === "watch" ? "" : "opacity-40"}`}>
                {guard === "watch" ? "👀" : guard === "warn" ? "⚠️" : "🙈"}
              </div>
            </div>
          ))}
        </div>
        {/* carpet */}
        <div className="absolute bottom-0 left-1/2 top-[24%] w-[92px] -translate-x-1/2 bg-red-700/70 ring-1 ring-amber-300/40" aria-hidden />
        <span className="absolute left-1/2 -translate-x-1/2 text-[56px] leading-none transition-[bottom] duration-100"
          style={{ bottom: `${7 + progress * 0.56}%` }} aria-hidden>👸</span>
        <p className="absolute inset-x-0 bottom-3 text-center text-xs font-black text-white/70">
          {guard === "watch" ? "🧊 FREEZE!" : guard === "warn" ? "⚠️ Guards are turning…" : "👆 HOLD to walk"}
        </p>
      </div>
    </div>
  );
}

// ─── 2. The King's Sleepless Night — scroll-find ─────────────────────────────
const NAMES = [
  "Haman", "Vashti", "Memucan", "Carshena", "Shethar", "Admatha", "Tarshish",
  "Meres", "Marsena", "Hegai", "Shaashgaz", "Hathach", "Zeresh", "Harbonah",
  "Bigthan", "Teresh", "Jair", "Shimei", "Kish", "Abihail", "Hadasa",
  "Parmashta", "Arisai", "Aridai", "Vaizatha", "Dalphon", "Aspatha",
  "Poratha", "Adalia", "Aridatha", "Parmashta", "Biztha", "Harbona",
  "Abagtha", "Zethar", "Carcas", "Mehuman", "Biztha", "Hegai",
];

export function NightGame({ onEnd }: { onEnd: OnEnd }) {
  const [entries] = useState(() => {
    const list = [...NAMES].sort(() => Math.random() - 0.5);
    const at = 14 + Math.floor(Math.random() * 16);
    list.splice(at, 0, "Mordecai");
    return list;
  });
  const [left, setLeft] = useState(35);
  const [hearts, setHearts] = useState(3);
  const [msg, setMsg] = useState("Scroll the chronicles — tap Mordecai's name!");
  const [found, setFound] = useState(false);
  const s = useRef({ t: 0, hearts: 3, over: false });

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1; setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) {
        st.over = true; setMsg("Dawn breaks…");
        setTimeout(() => onEnd({ score: 100, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tap = (name: string) => {
    const st = s.current; if (st.over) return;
    if (name === "Mordecai") {
      st.over = true; setFound(true);
      const score = 500 + Math.round(Math.max(0, 35 - st.t)) * 10 + st.hearts * 40;
      setMsg("Found it! Mordecai saved the king! 📜✨");
      setTimeout(() => onEnd({ score, won: true }), 1100);
    } else {
      st.hearts -= 1; setHearts(st.hearts);
      setMsg(st.hearts > 0 ? `That's ${name}. Keep looking!` : "The king falls asleep…");
      if (st.hearts <= 0) { st.over = true; setTimeout(() => onEnd({ score: 100, won: false }), 900); }
    }
  };

  const dawn = 1 - left / 35;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / 35} />
        <span className="text-lg" aria-hidden>{dawn > 0.8 ? "🌅" : "🌙"}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-pink-200">{msg}</p>
      <div className="mx-3 mb-4 min-h-0 flex-1 overflow-y-auto rounded-[24px] bg-[#fef3c7] p-3 ring-1 ring-amber-300/60" data-testid="chronicle">
        <p className="pb-2 text-center text-sm font-black uppercase tracking-widest text-amber-900/60">📜 The Chronicles</p>
        <div className="space-y-2">
          {entries.map((name, i) => (
            <button key={i} data-entry={name} onClick={() => tap(name)}
              className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-[17px] font-black ${PRESS} ${
                found && name === "Mordecai" ? "bg-emerald-400 text-emerald-950" : "bg-white/70 text-amber-950 ring-1 ring-amber-900/10"
              }`}>
              <span aria-hidden>{["👤", "✒️", "🏺", "🪔"][i % 4]}</span>
              <span className="flex-1">{name}</span>
              <span className="text-xs font-bold text-amber-900/45">did a deed</span>
            </button>
          ))}
        </div>
        <p className="pt-3 text-center text-xs font-black text-amber-900/50">— end of the scroll —</p>
      </div>
    </div>
  );
}

// ─── 3. Horse Parade — runner jump ───────────────────────────────────────────
interface Block { id: number; x: number; emoji: string; passed: boolean }

export function HorseGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [horseY, setHorseY] = useState(0);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [hearts, setHearts] = useState(3);
  const [progress, setProgress] = useState(0);
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState("Tap to jump over everything!");
  const s = useRef({ y: 0, vy: 0, blocks: [] as Block[], hearts: 3, score: 0, t: 0, spawn: 1.4, invuln: 0, over: false, nextId: 1 });
  const DURATION = 32;
  const GROUND = 64;

  useEffect(() => {
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      const st = s.current;
      if (!st.over) {
        const W = fieldRef.current?.clientWidth || 350;
        st.t += dt; st.invuln = Math.max(0, st.invuln - dt);
        if (st.y > 0 || st.vy > 0) {
          st.vy -= 1500 * dt;
          st.y = Math.max(0, st.y + st.vy * dt);
          if (st.y === 0) st.vy = 0;
        }
        st.spawn -= dt;
        if (st.spawn <= 0 && st.t < DURATION - 2.5) {
          st.spawn = 1.5 + Math.random() * 0.9;
          st.blocks.push({ id: st.nextId++, x: W + 40, emoji: ["🛒", "🧺", "🪵", "🏺"][st.nextId % 4], passed: false });
        }
        const speed = 215 + st.t * 3;
        for (const b of st.blocks) {
          b.x -= speed * dt;
          if (!b.passed && b.x < 62) { b.passed = true; st.score += 45; }
          if (st.invuln <= 0 && Math.abs(b.x - 84) < 36 && st.y < 46) {
            st.hearts -= 1; st.invuln = 1.4; b.x = -80;
            setHearts(st.hearts);
            setMsg(st.hearts > 0 ? "Ouch! Jump earlier!" : "The parade stops…");
            if (st.hearts <= 0) { st.over = true; setTimeout(() => onEnd({ score: Math.round(st.score + st.t * 5), won: false }), 900); }
          }
        }
        st.blocks = st.blocks.filter((b) => b.x > -60);
        st.score += dt * 7;
        setHorseY(st.y); setBlocks([...st.blocks]);
        setProgress(Math.min(1, st.t / DURATION)); setScore(Math.round(st.score));
        if (st.t >= DURATION && !st.over) {
          st.over = true; st.score += 180 + st.hearts * 50;
          setScore(Math.round(st.score));
          setMsg("Through the city gate! 🎉🐴");
          setTimeout(() => onEnd({ score: Math.round(st.score), won: true }), 1000);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const jump = () => {
    const st = s.current;
    if (!st.over && st.y === 0) st.vy = 640;
  };

  const next = blocks.find((b) => b.x > 60);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={progress} />
        <span className="text-sm font-black text-white">⭐ {score}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-pink-200">{msg}</p>
      <div ref={fieldRef} data-testid="horse-field" data-next-x={next ? Math.round(next.x) : -1} data-horse-y={Math.round(horseY)}
        className="relative mx-3 mb-4 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#fda4af] via-[#fbcfe8] to-[#fef3c7] ring-1 ring-white/15"
        onPointerDown={jump}>
        <div className="absolute inset-x-0 top-3 flex justify-around text-3xl" aria-hidden>
          <span>🏛️</span><span>🎉</span><span>🏛️</span><span>🎊</span>
        </div>
        <div className="absolute inset-x-0 top-[26%] flex justify-around text-2xl opacity-80" aria-hidden>
          <span>🙌</span><span>👏</span><span>🙌</span><span>👏</span><span>🙌</span>
        </div>
        {progress > 0.9 && <span className="absolute bottom-16 right-1 text-[72px]" aria-hidden>⛩️</span>}
        {blocks.map((b) => (
          <span key={b.id} className="absolute -translate-x-1/2 text-[46px] leading-none" style={{ left: b.x, bottom: GROUND - 6 }} aria-hidden>{b.emoji}</span>
        ))}
        <span className="absolute -translate-x-1/2 text-[62px] leading-none" style={{ left: 84, bottom: GROUND + horseY }} aria-hidden>🐴</span>
        <div className="absolute inset-x-0 bottom-0 bg-[#b45309]/85" style={{ height: GROUND }} aria-hidden>
          <div className="flex justify-around pt-2 text-lg">🪨 🪨 🪨 🪨 🪨</div>
        </div>
        <p className="absolute inset-x-0 bottom-2 text-center text-xs font-black text-white/85">👆 TAP = jump</p>
      </div>
    </div>
  );
}
