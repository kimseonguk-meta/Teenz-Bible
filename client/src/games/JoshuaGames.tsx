// Joshua's 3 mini-games (Slice 5b). Mechanics: hold-release / ring timing /
// stop-in-the-zone.

import { useEffect, useRef, useState } from "react";
import { Hearts, PRESS, TimerBar, type GameResult } from "./GameShell";

type OnEnd = (result: GameResult) => void;

// ─── 1. Jericho Trumpets — hold & release ────────────────────────────────────
// Hold to fill the breath meter, release inside the green zone to blast the
// trumpet and crack the wall. Too weak = nothing; overblown = heart lost.
// 5 blasts bring the wall down.
export function TrumpetsGame({ onEnd }: { onEnd: OnEnd }) {
  const [meter, setMeter] = useState(0);
  const [zone, setZone] = useState({ lo: 56, hi: 78 });
  const [blasts, setBlasts] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [left, setLeft] = useState(35);
  const [holding, setHolding] = useState(false);
  const [msg, setMsg] = useState("Hold… then release in the green! 🎺");
  const s = useRef({
    meter: 0, lo: 56, hi: 78, blasts: 0, hearts: 3, t: 0,
    holding: false, over: false,
  });
  const GOAL = 5;
  const DURATION = 35;

  const newZone = () => {
    const st = s.current;
    st.lo = 52 + Math.round(Math.random() * 12); // 52–64
    st.hi = st.lo + 22; // 74–86
    setZone({ lo: st.lo, hi: st.hi });
  };

  const burst = () => {
    const st = s.current;
    st.holding = false; setHolding(false);
    st.meter = 0; setMeter(0);
    st.hearts -= 1; setHearts(st.hearts);
    setMsg(st.hearts > 0 ? "💥 Too much breath! The trumpet bursts!" : "The trumpet is done…");
    if (st.hearts <= 0 && !st.over) {
      st.over = true;
      setTimeout(() => onEnd({ score: st.blasts * 90, won: false }), 900);
    }
  };

  useEffect(() => {
    newZone();
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      const st = s.current;
      if (!st.over) {
        st.t += dt;
        setLeft(Math.max(0, DURATION - st.t));
        if (st.holding) {
          st.meter += (46 + st.blasts * 7) * dt; // faster each blast
          if (st.meter >= 100) {
            st.meter = 100; setMeter(100);
            burst();
          } else {
            setMeter(st.meter);
          }
        }
        if (st.t >= DURATION && !st.over) {
          st.over = true;
          setMsg("The trumpets fall silent…");
          setTimeout(() => onEnd({ score: st.blasts * 90, won: false }), 900);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const press = (e: React.PointerEvent) => {
    const st = s.current; if (st.over || st.holding) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    st.holding = true; setHolding(true);
    st.meter = 0; setMeter(0);
    setMsg("Breathe in… 🎺");
  };

  const release = () => {
    const st = s.current; if (st.over || !st.holding) return;
    const m = st.meter;
    if (m >= st.lo && m <= st.hi) {
      st.holding = false; setHolding(false);
      st.meter = 0; setMeter(0);
      st.blasts += 1; setBlasts(st.blasts);
      if (st.blasts >= GOAL) {
        st.over = true;
        const score = 500 + Math.round(Math.max(0, DURATION - st.t)) * 8 + st.hearts * 50;
        setMsg("The walls come tumbling down! 🧱🎉");
        setTimeout(() => onEnd({ score, won: true }), 1100);
      } else {
        setMsg(`BLAST! The wall cracks… ${st.blasts}/${GOAL} 🎺`);
        newZone();
      }
    } else if (m < st.lo) {
      st.holding = false; setHolding(false);
      st.meter = 0; setMeter(0);
      setMsg("Too soft… hold a little longer 🎺");
    } else {
      burst(); // released past the green — overblown
    }
  };

  const collapsed = blasts >= GOAL;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / DURATION} />
        <span className="text-sm font-black text-white">🎺 {blasts}/{GOAL}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div data-testid="trumpet-hold"
        data-meter={Math.round(meter)} data-zone-lo={zone.lo} data-zone-hi={zone.hi} data-blasts={blasts}
        className="relative mx-3 mb-4 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#fde68a] via-[#f59e0b]/70 to-[#92400e]/80 ring-1 ring-white/15"
        onPointerDown={press}
        onPointerUp={release}
        onPointerCancel={release}
        onContextMenu={(e) => e.preventDefault()}>
        <style>{`
          @keyframes tb-shake { 0%,100% { transform: translateX(0) rotate(0deg); } 25% { transform: translateX(-2px) rotate(-0.6deg); } 75% { transform: translateX(2px) rotate(0.6deg); } }
        `}</style>
        <div className="absolute left-4 top-3 text-3xl" aria-hidden>☀️</div>
        {/* the wall — cracks and shakes more with every blast, then falls */}
        <div className="absolute inset-x-6 top-[13%]" aria-hidden
          style={{
            animation: blasts > 0 && !collapsed ? `tb-shake ${Math.max(0.16, 0.5 - blasts * 0.08)}s ease-in-out infinite` : undefined,
            transform: collapsed ? "translateY(46px)" : undefined,
            opacity: collapsed ? 0.55 : 1,
            transition: "transform 0.7s ease-in, opacity 0.7s ease-in",
          }}>
          <div className="grid grid-cols-5 gap-1">
            {Array.from({ length: 15 }).map((_, i) => (
              <span key={i} className="flex h-11 items-center justify-center rounded-md bg-[#b45309]/85 text-[30px] leading-none ring-1 ring-black/25"
                style={{
                  transform: collapsed
                    ? `translateY(${14 + ((i * 37) % 40)}px) rotate(${((i * 53) % 70) - 35}deg)`
                    : blasts >= 3 && i % 4 === 0 ? "rotate(-3deg)" : undefined,
                  transition: "transform 0.7s ease-in",
                }}>
                🧱
              </span>
            ))}
          </div>
          {blasts > 0 && !collapsed && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-4xl tracking-[10px]">
              {"💥".repeat(Math.min(blasts, 3))}
            </div>
          )}
          {collapsed && <div className="mt-3 text-center text-4xl">💨🧱💨</div>}
        </div>
        {/* trumpet grows as the breath fills */}
        <div className="absolute inset-x-0 bottom-[24%] text-center" aria-hidden>
          <span className="inline-block leading-none transition-transform duration-75"
            style={{ fontSize: 64, transform: `scale(${1 + meter / 160}) rotate(${holding ? -6 : 0}deg)` }}>
            🎺
          </span>
        </div>
        {/* breath meter with green zone */}
        <div className="absolute inset-x-6 bottom-12" aria-hidden>
          <div className="relative h-7 overflow-hidden rounded-full bg-black/35 ring-1 ring-white/30">
            <div className="absolute inset-y-0 bg-emerald-400/70"
              style={{ left: `${zone.lo}%`, width: `${zone.hi - zone.lo}%` }} />
            <div className={`absolute inset-y-0 left-0 rounded-full ${
              meter >= zone.lo && meter <= zone.hi ? "bg-emerald-300" : meter > zone.hi ? "bg-red-400" : "bg-amber-300"
            }`} style={{ width: `${meter}%` }} />
          </div>
          <p className="mt-2 text-center text-xs font-black text-white/90">
            {holding ? "Release in the green!" : "👆 Hold here to breathe in"}
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── 2. Jordan Stones — ring timing ──────────────────────────────────────────
// A ring shrinks onto the next stone. JUMP while the ring is in the green
// band (30–55) to land dry; too early or late and you splash. Letting the
// ring close costs nothing — it just starts again.
const STONE_POS = Array.from({ length: 10 }, (_, i) => ({
  x: 9 + i * 9.1,
  y: i % 2 === 0 ? 63 : 40,
}));

export function StonesGame({ onEnd }: { onEnd: OnEnd }) {
  const [ring, setRing] = useState(100);
  const [stone, setStone] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [left, setLeft] = useState(35);
  const [splash, setSplash] = useState(0);
  const [msg, setMsg] = useState("Jump when the ring turns green! 🪨");
  const s = useRef({ ring: 100, stone: 0, hearts: 3, t: 0, lock: 0, over: false });
  const GOAL = 10;
  const DURATION = 35;
  const ZONE_LO = 30;
  const ZONE_HI = 55;

  useEffect(() => {
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      const st = s.current;
      if (!st.over) {
        st.t += dt;
        st.lock = Math.max(0, st.lock - dt);
        setLeft(Math.max(0, DURATION - st.t));
        if (st.lock <= 0) {
          const duration = 2.6 - st.stone * 0.12; // gentle first, quicker later
          st.ring -= (100 / duration) * dt;
          if (st.ring <= 0) st.ring = 100; // missed chance — no penalty, ring restarts
          setRing(st.ring);
        }
        if (st.t >= DURATION) {
          st.over = true;
          setMsg("The river is wide…");
          setTimeout(() => onEnd({ score: st.stone * 70, won: false }), 900);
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
    if (st.over || st.lock > 0) return;
    if (st.ring >= ZONE_LO && st.ring <= ZONE_HI) {
      st.stone += 1; setStone(st.stone);
      st.ring = 100; setRing(100);
      st.lock = 0.35;
      if (st.stone >= GOAL) {
        st.over = true;
        const score = 500 + Math.round(Math.max(0, DURATION - st.t)) * 8 + st.hearts * 50;
        setMsg("Across the Jordan — dry feet! 🎉");
        setTimeout(() => onEnd({ score, won: true }), 1000);
      } else {
        setMsg(`Landed! ${st.stone}/${GOAL} 🪨`);
      }
    } else {
      st.hearts -= 1; setHearts(st.hearts);
      setSplash(Date.now());
      st.ring = 100; setRing(100);
      st.lock = 0.45;
      setMsg(st.hearts > 0 ? "Splash! Wait for green… 💦" : "Soaked through…");
      if (st.hearts <= 0) {
        st.over = true;
        setTimeout(() => onEnd({ score: st.stone * 70, won: false }), 900);
      }
    }
  };

  const playerPos = stone === 0 ? { x: 3, y: 52 } : STONE_POS[stone - 1];
  const target = STONE_POS[Math.min(stone, GOAL - 1)];
  const inZone = ring >= ZONE_LO && ring <= ZONE_HI;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / DURATION} />
        <span className="text-sm font-black text-white">🪨 {stone}/{GOAL}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div data-testid="stones-field" data-ring={Math.round(ring)} data-stone={stone}
        className="relative mx-3 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#7dd3fc] via-[#38bdf8] to-[#0369a1] ring-1 ring-white/15"
        onPointerDown={jump}>
        <div className="absolute left-4 top-3 text-3xl" aria-hidden>☀️</div>
        <div className="absolute right-4 top-4 text-2xl opacity-80" aria-hidden>🌴</div>
        {/* far bank */}
        <div className="absolute inset-y-0 right-0 w-[7%] bg-[#65a30d]/80" aria-hidden>
          <span className="absolute right-1 top-1/2 -translate-y-1/2 text-2xl">🏁</span>
        </div>
        <div className="absolute inset-x-0 bottom-3 flex justify-around text-xl opacity-70" aria-hidden>
          <span>🌊</span><span>🌊</span><span>🌊</span><span>🌊</span>
        </div>
        {/* stones */}
        {STONE_POS.map((p, i) => (
          <span key={i} aria-hidden
            className={`absolute -translate-x-1/2 -translate-y-1/2 text-[40px] leading-none ${i < stone ? "" : i === stone ? "" : "opacity-75"}`}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            🪨
          </span>
        ))}
        {/* shrinking ring on the next stone */}
        {stone < GOAL && (
          <span aria-hidden
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-4 ${
              inZone ? "border-emerald-300 bg-emerald-300/25" : "border-white/85 bg-white/10"
            }`}
            style={{
              left: `${target.x}%`, top: `${target.y}%`,
              width: 34 + ring * 0.85, height: 34 + ring * 0.85,
            }} />
        )}
        {splash > 0 && (
          <span key={splash} aria-hidden className="absolute -translate-x-1/2 -translate-y-1/2 text-4xl"
            style={{ left: `${target.x}%`, top: `${target.y - 9}%` }}>💦</span>
        )}
        {/* Joshua */}
        <span aria-hidden className="absolute -translate-x-1/2 -translate-y-full text-[44px] leading-none transition-all duration-300"
          style={{ left: `${playerPos.x}%`, top: `${playerPos.y - 2}%` }}>
          🧍
        </span>
        <p className="absolute inset-x-0 bottom-10 text-center text-xs font-black text-white/85">👆 Tap to jump</p>
      </div>
      <div className="mx-3 mb-4 mt-3">
        <button data-testid="stones-jump" onClick={jump} className={`tb-btn w-full py-4 text-lg ${PRESS}`}>
          🦘 JUMP
        </button>
      </div>
    </div>
  );
}

// ─── 3. Sun Stand Still — stop in the zone ───────────────────────────────────
// The sun races back and forth across the sky. STOP it inside the golden
// band to hold it still. 6 catches win; each catch makes it faster.
export function SunGame({ onEnd }: { onEnd: OnEnd }) {
  const [sunX, setSunX] = useState(10);
  const [caught, setCaught] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [left, setLeft] = useState(35);
  const [flash, setFlash] = useState<"good" | "bad" | null>(null);
  const [msg, setMsg] = useState("Stop the sun in the gold! ☀️");
  const s = useRef({ x: 10, dir: 1, caught: 0, hearts: 3, t: 0, freeze: 0, over: false });
  const GOAL = 6;
  const DURATION = 35;
  const ZONE_LO = 42;
  const ZONE_HI = 58;

  useEffect(() => {
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      const st = s.current;
      if (!st.over) {
        st.t += dt;
        setLeft(Math.max(0, DURATION - st.t));
        if (st.freeze > 0) {
          st.freeze -= dt;
          if (st.freeze <= 0) setFlash(null);
        } else {
          const speed = 34 + st.caught * 7; // % of sky per second
          st.x += st.dir * speed * dt;
          if (st.x >= 94) { st.x = 94; st.dir = -1; }
          if (st.x <= 6) { st.x = 6; st.dir = 1; }
          setSunX(st.x);
        }
        if (st.t >= DURATION) {
          st.over = true;
          setMsg("The sun moves on… 🌇");
          setTimeout(() => onEnd({ score: st.caught * 90, won: false }), 900);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stop = () => {
    const st = s.current;
    if (st.over || st.freeze > 0) return;
    st.freeze = 0.45;
    if (st.x >= ZONE_LO && st.x <= ZONE_HI) {
      st.caught += 1; setCaught(st.caught);
      setFlash("good");
      if (st.caught >= GOAL) {
        st.over = true;
        const score = 500 + Math.round(Math.max(0, DURATION - st.t)) * 8 + st.hearts * 50;
        setMsg("The sun stood still! ☀️🎉");
        setTimeout(() => onEnd({ score, won: true }), 1000);
      } else {
        setMsg(`Held still! ${st.caught}/${GOAL} ☀️`);
      }
    } else {
      st.hearts -= 1; setHearts(st.hearts);
      setFlash("bad");
      setMsg(st.hearts > 0 ? "Missed the gold! 🌤️" : "The day is over…");
      if (st.hearts <= 0) {
        st.over = true;
        setTimeout(() => onEnd({ score: st.caught * 90, won: false }), 900);
      }
    }
  };

  const sunY = 62 - Math.sin((sunX / 100) * Math.PI) * 34; // arc across the sky
  const inZone = sunX >= ZONE_LO && sunX <= ZONE_HI;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / DURATION} />
        <span className="text-sm font-black text-white">☀️ {caught}/{GOAL}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div data-testid="sun-field"
        data-sun-x={sunX.toFixed(1)} data-zone-lo={ZONE_LO} data-zone-hi={ZONE_HI} data-caught={caught}
        className="relative mx-3 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#1e3a8a] via-[#38bdf8] to-[#fde68a] ring-1 ring-white/15"
        onPointerDown={stop}>
        {/* golden band */}
        <div aria-hidden className={`absolute inset-y-0 border-x-2 border-dashed ${
          flash === "good" ? "bg-amber-200/60 border-amber-100" : "bg-amber-300/35 border-amber-200/80"
        }`} style={{ left: `${ZONE_LO}%`, width: `${ZONE_HI - ZONE_LO}%` }} />
        <div className="absolute left-4 top-4 text-2xl opacity-90" aria-hidden>☁️</div>
        <div className="absolute right-5 top-8 text-2xl opacity-90" aria-hidden>☁️</div>
        {/* the sun */}
        <span aria-hidden
          className={`absolute -translate-x-1/2 -translate-y-1/2 leading-none ${flash === "bad" ? "opacity-50 grayscale" : ""}`}
          style={{
            left: `${sunX}%`, top: `${sunY}%`,
            fontSize: inZone || flash === "good" ? 76 : 64,
            filter: inZone ? "drop-shadow(0 0 18px rgba(251,191,36,0.95))" : undefined,
            transition: "font-size 0.12s ease-out",
          }}>
          ☀️
        </span>
        {/* hills */}
        <div className="absolute inset-x-0 bottom-0 h-[18%] bg-[#65a30d]/85" aria-hidden
          style={{ clipPath: "polygon(0 55%, 22% 20%, 45% 45%, 68% 15%, 88% 40%, 100% 25%, 100% 100%, 0 100%)" }} />
        <div className="absolute bottom-3 left-5 text-3xl" aria-hidden>🌴</div>
        <div className="absolute bottom-3 right-6 text-3xl" aria-hidden>⛺</div>
        <p className="absolute inset-x-0 bottom-[20%] text-center text-xs font-black text-white/90">
          👆 Tap in the gold
        </p>
      </div>
      <div className="mx-3 mb-4 mt-3">
        <button data-testid="sun-stop" onClick={stop} className={`tb-btn w-full py-4 text-lg ${PRESS}`}>
          ✋ STOP
        </button>
      </div>
    </div>
  );
}
