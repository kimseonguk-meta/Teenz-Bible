// David's 3 mini-games, reimplemented for production (Slice 4).
// Mechanics (Dec 17 slate, all different): aim-and-release / rhythm /
// herd-and-protect. Start screens live in GameShell (story line + Start).

import { useEffect, useRef, useState } from "react";
import { Hearts, PRESS, TimerBar, type GameResult } from "./GameShell";

type OnEnd = (result: GameResult) => void;

// ─── 1. Sling Shot — aim and release ─────────────────────────────────────────
const SLING_GRAVITY = 950;

export function SlingGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [stones, setStones] = useState(5);
  const [hits, setHits] = useState(0);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState("Pull back and let go!");
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const [stone, setStone] = useState<{ x: number; y: number } | null>(null);
  const [goliathDown, setGoliathDown] = useState(false);
  const [bob, setBob] = useState(0);
  const s = useRef({
    stones: 5,
    hits: 0,
    score: 0,
    flying: null as null | { x: number; y: number; vx: number; vy: number },
    over: false,
    t: 0,
  });

  const geometry = () => {
    const field = fieldRef.current;
    const width = field?.clientWidth || 350;
    const height = field?.clientHeight || 440;
    return {
      width,
      height,
      origin: { x: 64, y: height - 96 },
      head: { x: width - 72, y: 88 + Math.sin(s.current.t * 1.6) * 12 },
      body: { x: width - 72, y: 184 },
    };
  };

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const st = s.current;
      st.t += dt;
      setBob(Math.sin(st.t * 1.6) * 12);
      if (st.flying && !st.over) {
        const g = geometry();
        const f = st.flying;
        f.vy += SLING_GRAVITY * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        setStone({ x: f.x, y: f.y });
        const headDist = Math.hypot(f.x - g.head.x, f.y - g.head.y);
        const bodyDist = Math.hypot(f.x - g.body.x, f.y - g.body.y);
        const finishThrow = (hitKind: "head" | "body" | "miss") => {
          st.flying = null;
          setStone(null);
          if (hitKind !== "miss") {
            st.hits += 1;
            st.score += hitKind === "head" ? 300 : 150;
            setHits(st.hits);
            setScore(st.score);
            setMessage(hitKind === "head" ? "Right on the forehead! 🎯" : "Hit! Goliath staggers!");
          } else {
            setMessage(st.stones > 0 ? "Missed — pull again!" : "Out of stones…");
          }
          if (st.hits >= 3) {
            st.over = true;
            st.score += st.stones * 50;
            setScore(st.score);
            setGoliathDown(true);
            setMessage("Goliath is down! 🏆");
            window.setTimeout(() => onEnd({ score: st.score, won: true }), 1100);
          } else if (st.stones <= 0) {
            st.over = true;
            window.setTimeout(() => onEnd({ score: st.score, won: false }), 900);
          }
        };
        if (headDist < 42) finishThrow("head");
        else if (bodyDist < 64) finishThrow("body");
        else if (f.x > g.width + 30 || f.y > g.height + 30 || f.x < -30) finishThrow("miss");
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pointerPos = (e: React.PointerEvent) => {
    const rect = fieldRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const release = () => {
    const st = s.current;
    if (!drag || st.flying || st.over || st.stones <= 0) {
      setDrag(null);
      return;
    }
    const g = geometry();
    let vx = (g.origin.x - drag.x) * 4.4;
    let vy = (g.origin.y - drag.y) * 4.4;
    const speed = Math.hypot(vx, vy);
    if (speed < 220) {
      setDrag(null);
      setMessage("Pull back further!");
      return;
    }
    if (speed > 980) {
      vx = (vx / speed) * 980;
      vy = (vy / speed) * 980;
    }
    st.stones -= 1;
    setStones(st.stones);
    st.flying = { x: g.origin.x, y: g.origin.y, vx, vy };
    setStone({ x: g.origin.x, y: g.origin.y });
    dragStartRef.current = null;
    setDrag(null);
    setMessage("Stone away! 🪨");
  };

  const g = geometry();
  const trajectory: { x: number; y: number }[] = [];
  if (drag && !s.current.flying) {
    let vx = (g.origin.x - drag.x) * 4.4;
    let vy = (g.origin.y - drag.y) * 4.4;
    const speed = Math.hypot(vx, vy);
    if (speed > 980) {
      vx = (vx / speed) * 980;
      vy = (vy / speed) * 980;
    }
    for (let i = 1; i <= 14; i++) {
      const t = i * 0.09;
      trajectory.push({
        x: g.origin.x + vx * t,
        y: g.origin.y + vy * t + 0.5 * SLING_GRAVITY * t * t,
      });
    }
  }

  return (
    <div className="flex flex-1 flex-col px-5 pb-6">
      <div className="flex items-center justify-between py-2">
        <span className="text-base" aria-label={`${stones} stones left`}>
          {"🪨".repeat(stones)}
          <span className="opacity-25">{"🪨".repeat(5 - stones)}</span>
        </span>
        <span className="text-sm font-black text-white/70">
          Hits {hits} of 3 · {score}
        </span>
      </div>
      <div
        ref={fieldRef}
        className="relative mx-auto h-[min(500px,100%)] w-full touch-none overflow-hidden rounded-[24px] bg-gradient-to-b from-sky-950 via-[#16213a] to-[#2a1f14] ring-1 ring-white/10"
        data-testid="sling-field"
        onPointerDown={(e) => {
          // Grab anywhere, pull back: the stone follows your pull vector
          // from the sling, so you never have to drag off-screen.
          if (!s.current.flying && !s.current.over) {
            dragStartRef.current = pointerPos(e);
            setDrag({ ...geometry().origin });
          }
        }}
        onPointerMove={(e) => {
          if (drag && dragStartRef.current) {
            const pos = pointerPos(e);
            const g = geometry();
            setDrag({
              x: g.origin.x + (pos.x - dragStartRef.current.x),
              y: g.origin.y + (pos.y - dragStartRef.current.y),
            });
          }
        }}
        onPointerUp={release}
        onPointerCancel={() => { dragStartRef.current = null; setDrag(null); }}
      >
        <p className="absolute left-0 right-0 top-2 z-10 text-center text-sm font-black text-amber-200" aria-live="polite">
          {message}
        </p>
        {/* Goliath */}
        <div
          className={`absolute text-center transition-transform duration-700 ${goliathDown ? "rotate-[82deg] translate-y-16 opacity-80" : ""}`}
          style={{ right: 18, top: 44 + bob, width: 108 }}
          aria-hidden
        >
          <div className="text-[64px] leading-none" data-testid="goliath-head">😤</div>
          <div className="text-[92px] leading-[0.9]">🛡️</div>
        </div>
        {/* David */}
        <div className="absolute text-center" style={{ left: 18, bottom: 34, width: 92 }} aria-hidden>
          <div className="text-[58px] leading-none" data-testid="sling-origin">🧒</div>
          <div className="text-2xl leading-none">🪃</div>
        </div>
        {/* Trajectory preview */}
        {trajectory.map((p, i) => (
          <span
            key={i}
            className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-200"
            style={{ left: p.x, top: p.y, opacity: 0.9 - i * 0.055 }}
            aria-hidden
          />
        ))}
        {drag && (
          <span
            className="absolute -translate-x-1/2 -translate-y-1/2 text-3xl"
            style={{ left: drag.x, top: drag.y }}
            aria-hidden
          >
            🪨
          </span>
        )}
        {stone && (
          <span
            className="absolute -translate-x-1/2 -translate-y-1/2 text-3xl"
            style={{ left: stone.x, top: stone.y }}
            aria-hidden
          >
            🪨
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#3a2a16] to-transparent" aria-hidden />
      </div>
      <p className="mt-3 text-center text-xs font-bold text-white/40">
        Drag back anywhere, aim with the dots, let go
      </p>
    </div>
  );
}

// ─── 2. Calm the King — rhythm ───────────────────────────────────────────────
interface Note {
  id: number;
  x: number;
  y: number;
  hit: boolean;
  missed: boolean;
}
const CALM_TIME = 35;

export function CalmGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [calm, setCalm] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(CALM_TIME);
  const [message, setMessage] = useState("Tap when a note crosses the line");
  const [kingCalm, setKingCalm] = useState(false);
  const s = useRef({
    notes: [] as Note[],
    calm: 0,
    score: 0,
    elapsed: 0,
    spawnIn: 0.4,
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
        const lineY = height - 92;
        const fallSpeed = (lineY + 40) / 2.1;
        st.elapsed += dt;
        st.spawnIn -= dt;
        if (st.spawnIn <= 0 && st.elapsed < CALM_TIME - 2.4) {
          st.spawnIn = 0.85;
          st.notes.push({
            id: st.nextId++,
            x: 0.22 + Math.random() * 0.56,
            y: -36,
            hit: false,
            missed: false,
          });
        }
        for (const note of st.notes) {
          if (note.hit || note.missed) continue;
          note.y += fallSpeed * dt;
          if (note.y > lineY + 46) {
            note.missed = true;
            st.calm = Math.max(0, st.calm - 12);
            setCalm(st.calm);
            setMessage("Missed — the king frowns 😖");
          }
        }
        st.notes = st.notes.filter((n) => !n.hit && n.y < height + 40);
        setNotes([...st.notes]);
        setTimeLeft(Math.max(0, CALM_TIME - st.elapsed));
        if (st.calm >= 100) {
          st.over = true;
          setKingCalm(true);
          setMessage("The king is at peace 😌");
          window.setTimeout(
            () => onEnd({ score: st.score + Math.round((CALM_TIME - st.elapsed) * 5), won: true }),
            900,
          );
        } else if (st.elapsed >= CALM_TIME) {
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

  const tap = () => {
    const st = s.current;
    const field = fieldRef.current;
    if (st.over || !field) return;
    const lineY = field.clientHeight - 92;
    let best: Note | null = null;
    let bestDist = Infinity;
    for (const note of st.notes) {
      if (note.hit || note.missed) continue;
      const dist = Math.abs(note.y - lineY);
      if (dist < bestDist) {
        bestDist = dist;
        best = note;
      }
    }
    if (best && bestDist <= 46) {
      best.hit = true;
      const perfect = bestDist <= 18;
      st.calm = Math.min(100, st.calm + (perfect ? 13 : 10));
      st.score += perfect ? 40 : 25;
      setCalm(st.calm);
      setScore(st.score);
      setMessage(perfect ? "Perfect note! 🎶" : "Sweet music 🎵");
      setNotes([...st.notes.filter((n) => !n.hit)]);
    } else {
      setMessage("Wait for the note…");
    }
  };

  return (
    <div className="flex flex-1 flex-col px-5 pb-6">
      <div className="flex items-center gap-3 py-2">
        <span className="text-2xl" aria-hidden>{kingCalm || calm >= 60 ? "😌" : calm >= 30 ? "😐" : "😤"}</span>
        <div className="h-3.5 flex-1 overflow-hidden rounded-full bg-white/15" aria-label={`Calm ${calm} percent`}>
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-300 to-emerald-300 transition-[width] duration-200"
            style={{ width: `${calm}%` }}
          />
        </div>
        <span className="text-sm font-black text-white/70">{calm}%</span>
      </div>
      <div className="flex items-center gap-3 pb-2">
        <TimerBar fraction={timeLeft / CALM_TIME} />
        <span className="text-sm font-black text-white/70">{score}</span>
      </div>
      <div
        ref={fieldRef}
        className="relative flex-1 touch-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#1b1440] via-[#141126] to-[#0d0b1c] ring-1 ring-white/10"
        data-testid="calm-field"
        onPointerDown={tap}
      >
        <p className="absolute left-0 right-0 top-2 z-10 text-center text-sm font-black text-indigo-200" aria-live="polite">
          {message}
        </p>
        <div className="absolute bottom-16 left-3 text-[54px] leading-none" aria-hidden>🎻</div>
        <div className="absolute bottom-16 right-3 text-[54px] leading-none" aria-hidden>
          {kingCalm || calm >= 60 ? "😌" : "👑"}
        </div>
        {notes.map((note) => (
          <span
            key={note.id}
            className={`absolute -translate-x-1/2 text-4xl leading-none ${note.missed ? "opacity-30 grayscale" : ""}`}
            style={{ left: `${note.x * 100}%`, top: note.y }}
            data-note-y={Math.round(note.y)}
            aria-hidden
          >
            🎵
          </span>
        ))}
        <div
          className="absolute inset-x-4 h-1.5 rounded-full bg-amber-300 shadow-[0_0_16px_rgba(252,211,77,0.8)]"
          style={{ bottom: 92 }}
          data-testid="calm-line"
          aria-hidden
        />
      </div>
      <button onClick={tap} className={`tb-btn mt-4 w-full py-4 text-lg ${PRESS}`} data-testid="calm-tap">
        🎵 Play note
      </button>
    </div>
  );
}

// ─── 3. Sheep Rescue — herd and protect ──────────────────────────────────────
interface Sheep {
  id: number;
  x: number; // 0..1
  y: number; // 0..1
  wander: number;
}
interface Predator {
  kind: "🦁" | "🐻";
  x: number;
  y: number;
  leaving: boolean;
}
const SHEEP_TIME = 35;
const SHEEP_TARGET = 10;
const PEN_X = 0.8;

export function SheepGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [sheep, setSheep] = useState<Sheep[]>([]);
  const [david, setDavid] = useState({ x: 0.18, y: 0.5 });
  const [predator, setPredator] = useState<Predator | null>(null);
  const [rescued, setRescued] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SHEEP_TIME);
  const [message, setMessage] = useState("Push the sheep into the pen →");
  const s = useRef({
    sheep: [] as Sheep[],
    david: { x: 0.18, y: 0.5 },
    predator: null as Predator | null,
    rescued: 0,
    spawned: 0,
    hearts: 3,
    score: 0,
    elapsed: 0,
    predatorIn: 7,
    predatorCount: 0,
    nextId: 1,
    over: false,
  });

  const spawnSheep = (st: typeof s.current) => {
    if (st.spawned >= SHEEP_TARGET + 4) return;
    st.spawned += 1;
    st.sheep.push({
      id: st.nextId++,
      x: 0.14 + Math.random() * 0.3,
      y: 0.16 + Math.random() * 0.68,
      wander: Math.random() * Math.PI * 2,
    });
  };

  useEffect(() => {
    const st = s.current;
    for (let i = 0; i < 5; i++) spawnSheep(st);
    setSheep([...st.sheep]);
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!st.over) {
        st.elapsed += dt;
        // Sheep: wander slowly, flee David fast.
        const kept: Sheep[] = [];
        for (const sh of st.sheep) {
          const dx = sh.x - st.david.x;
          const dy = (sh.y - st.david.y) * 1.25;
          const dist = Math.hypot(dx, dy);
          if (dist < 0.24 && dist > 0.001) {
            const speed = 0.42 * dt;
            sh.x += (dx / dist) * speed;
            sh.y += (dy / 1.25 / dist) * speed;
          } else {
            sh.wander += (Math.random() - 0.5) * 2.4 * dt;
            sh.x += Math.cos(sh.wander) * 0.025 * dt;
            sh.y += Math.sin(sh.wander) * 0.025 * dt;
          }
          sh.x = Math.max(0.05, Math.min(0.97, sh.x));
          sh.y = Math.max(0.07, Math.min(0.93, sh.y));
          if (sh.x >= PEN_X + 0.04) {
            st.rescued += 1;
            st.score += 80;
            setRescued(st.rescued);
            setScore(st.score);
            setMessage(`Safe! ${st.rescued} of ${SHEEP_TARGET} 🐑`);
            spawnSheep(st);
            continue;
          }
          kept.push(sh);
        }
        st.sheep = kept;
        // Predator visits.
        st.predatorIn -= dt;
        if (!st.predator && st.predatorIn <= 0 && st.sheep.length > 0) {
          st.predatorCount += 1;
          st.predator = {
            kind: st.predatorCount % 2 === 1 ? "🦁" : "🐻",
            x: 0.45 + Math.random() * 0.3,
            y: 0.04,
            leaving: false,
          };
          setMessage(st.predator.kind === "🦁" ? "A lion! Chase it off!" : "A bear! Chase it off!");
        }
        if (st.predator) {
          const p = st.predator;
          const davidDist = Math.hypot(p.x - st.david.x, (p.y - st.david.y) * 1.25);
          if (!p.leaving && davidDist < 0.15) {
            p.leaving = true;
            st.score += 50;
            setScore(st.score);
            setMessage("Chased it away! 💪 +50");
          }
          if (p.leaving) {
            p.y -= 0.5 * dt;
            if (p.y < -0.08) {
              st.predator = null;
              st.predatorIn = 8;
            }
          } else if (st.sheep.length > 0) {
            let target = st.sheep[0];
            let bestDist = Infinity;
            for (const sh of st.sheep) {
              const d = Math.hypot(sh.x - p.x, (sh.y - p.y) * 1.25);
              if (d < bestDist) {
                bestDist = d;
                target = sh;
              }
            }
            const dx = target.x - p.x;
            const dy = target.y - p.y;
            const dist = Math.hypot(dx, dy) || 1;
            p.x += (dx / dist) * 0.13 * dt;
            p.y += (dy / dist) * 0.13 * dt;
            if (bestDist < 0.07) {
              st.hearts -= 1;
              setHearts(st.hearts);
              target.x = 0.1 + Math.random() * 0.15;
              target.y = 0.2 + Math.random() * 0.6;
              p.leaving = true;
              setMessage("It scared a sheep! 😱");
            }
          }
          setPredator(st.predator ? { ...st.predator } : null);
        }
        setSheep([...st.sheep]);
        setTimeLeft(Math.max(0, SHEEP_TIME - st.elapsed));
        if (st.rescued >= SHEEP_TARGET) {
          st.over = true;
          onEnd({ score: st.score + Math.round((SHEEP_TIME - st.elapsed) * 5), won: true });
        } else if (st.hearts <= 0) {
          st.over = true;
          onEnd({ score: st.score, won: false });
        } else if (st.elapsed >= SHEEP_TIME) {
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

  const moveDavid = (clientX: number, clientY: number) => {
    const field = fieldRef.current;
    if (!field) return;
    const rect = field.getBoundingClientRect();
    const pos = {
      x: Math.max(0.04, Math.min(0.96, (clientX - rect.left) / rect.width)),
      y: Math.max(0.05, Math.min(0.95, (clientY - rect.top) / rect.height)),
    };
    s.current.david = pos;
    setDavid(pos);
  };

  return (
    <div className="flex flex-1 flex-col px-5 pb-6">
      <div className="flex items-center gap-3 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={timeLeft / SHEEP_TIME} />
        <span className="text-sm font-black text-white/70">
          🐑 {rescued}/{SHEEP_TARGET} · {score}
        </span>
      </div>
      <div
        ref={fieldRef}
        className="relative flex-1 touch-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#12351f] via-[#0f2a1a] to-[#0a1f12] ring-1 ring-white/10"
        data-testid="sheep-field"
        onPointerDown={(e) => moveDavid(e.clientX, e.clientY)}
        onPointerMove={(e) => moveDavid(e.clientX, e.clientY)}
      >
        <p className="absolute left-0 right-0 top-2 z-10 text-center text-sm font-black text-emerald-200" aria-live="polite">
          {message}
        </p>
        {/* Pen */}
        <div
          className="absolute inset-y-0 right-0 border-l-4 border-dashed border-amber-300/70 bg-amber-300/10"
          style={{ width: `${(1 - PEN_X) * 100}%` }}
          aria-hidden
        >
          <span className="absolute inset-x-0 top-10 text-center text-3xl">🏠</span>
          <span className="absolute inset-x-0 bottom-3 text-center text-[10px] font-black uppercase tracking-widest text-amber-200">
            Pen
          </span>
        </div>
        {sheep.map((sh) => (
          <span
            key={sh.id}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-[40px] leading-none"
            style={{ left: `${sh.x * 100}%`, top: `${sh.y * 100}%` }}
            data-sheep-x={sh.x.toFixed(3)}
            data-sheep-y={sh.y.toFixed(3)}
            aria-hidden
          >
            🐑
          </span>
        ))}
        {predator && (
          <span
            className="absolute -translate-x-1/2 -translate-y-1/2 text-[48px] leading-none"
            style={{ left: `${predator.x * 100}%`, top: `${predator.y * 100}%` }}
            data-testid="sheep-predator"
            aria-hidden
          >
            {predator.kind}
          </span>
        )}
        <span
          className="absolute -translate-x-1/2 -translate-y-1/2 text-[46px] leading-none drop-shadow-[0_0_12px_rgba(251,191,36,0.65)]"
          style={{ left: `${david.x * 100}%`, top: `${david.y * 100}%` }}
          data-testid="sheep-david"
          aria-hidden
        >
          🧒
        </span>
      </div>
      <p className="mt-3 text-center text-xs font-bold text-white/40">
        Drag David behind the sheep to push them right
      </p>
    </div>
  );
}
