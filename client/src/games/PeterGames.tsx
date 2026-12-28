// Peter's 3 mini-games (Slice 5b). Mechanics: net-dragging / falling-flame
// steering / rotate-to-match.

import { useEffect, useRef, useState } from "react";
import { Hearts, PRESS, TimerBar, type GameResult } from "./GameShell";

type OnEnd = (result: GameResult) => void;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ─── 4. Full Nets — drag the net ─────────────────────────────────────────────
// Drag the net through the water to scoop fish (max 6 — a 7th tears the net
// and costs a heart). Haul the net up to the boat to land the catch.
// Jellyfish sting. Land 12 fish to win.
interface Fish { id: number; x: number; y: number; baseY: number; dir: number; speed: number; inNet: boolean }
interface Jelly { id: number; x: number; y: number; baseY: number; dir: number }

const makeFish = (id: number): Fish => {
  const baseY = 34 + Math.random() * 54;
  return {
    id,
    x: 8 + Math.random() * 84,
    y: baseY,
    baseY,
    dir: Math.random() < 0.5 ? -1 : 1,
    speed: 2.4 + Math.random() * 2.2,
    inNet: false,
  };
};

export function NetsGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const fishesRef = useRef<Fish[]>(Array.from({ length: 14 }, (_, i) => makeFish(i)));
  const jelliesRef = useRef<Jelly[]>([
    { id: 0, x: 20, y: 55, baseY: 55, dir: 1 },
    { id: 1, x: 78, y: 70, baseY: 70, dir: -1 },
    { id: 2, x: 50, y: 84, baseY: 84, dir: 1 },
  ]);
  const [, setTick] = useState(0);
  const [net, setNet] = useState({ x: 50, y: 42 });
  const [load, setLoad] = useState(0);
  const [landed, setLanded] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Drag the net to scoop fish!");
  const s = useRef({
    t: 0, over: false, hearts: 3, load: 0, landed: 0, invuln: 0, cooldown: 0,
    dragging: false, offX: 0, offY: 0, netX: 50, netY: 42,
  });
  const GOAL = 12;
  const BOAT_Y = 20;

  const endLose = (text: string) => {
    const st = s.current; if (st.over) return;
    st.over = true; setMsg(text);
    setTimeout(() => onEnd({ score: st.landed * 35, won: false }), 900);
  };

  const collisions = () => {
    const st = s.current; if (st.over) return;
    // Haul up to the boat first, so a full net can always unload safely.
    if (st.netY <= BOAT_Y && st.load > 0) {
      st.landed += st.load;
      for (const f of fishesRef.current) {
        if (f.inNet) Object.assign(f, makeFish(f.id), { baseY: 55 + Math.random() * 35 });
        f.y = f.baseY;
      }
      st.load = 0; setLoad(0); setLanded(st.landed);
      if (st.landed >= GOAL) {
        st.over = true;
        const score = 450 + st.landed * 25 + Math.round(Math.max(0, 35 - st.t)) * 6 + st.hearts * 40;
        setMsg("Nets bursting with fish! 🎉");
        setTimeout(() => onEnd({ score, won: true }), 1000);
        return;
      }
      setMsg(`${st.landed} / ${GOAL} landed!`);
    }
    // Jellyfish sting (only while dragging — idling is always safe).
    if (st.invuln <= 0) {
      for (const j of jelliesRef.current) {
        if (Math.hypot(j.x - st.netX, (j.y - st.netY) * 1.3) < 8.5) {
          st.hearts -= 1; st.invuln = 1.2; setHearts(st.hearts);
          j.x = st.netX < 50 ? 85 : 15; // drift away so it can't sting twice
          if (st.hearts <= 0) { endLose("Too many stings…"); return; }
          setMsg("Ouch — jellyfish! 🪼");
          break;
        }
      }
    }
    // Scoop fish.
    if (st.cooldown > 0) return;
    for (const f of fishesRef.current) {
      if (f.inNet) continue;
      if (Math.hypot(f.x - st.netX, (f.y - st.netY) * 1.3) >= 9.5) continue;
      if (st.load >= 6) {
        // The 7th fish tears the net: heart lost, whole catch released.
        st.hearts -= 1; setHearts(st.hearts);
        st.cooldown = 1.2;
        let k = 0;
        for (const g of fishesRef.current) {
          if (!g.inNet) continue;
          g.inNet = false;
          g.x = clamp(st.netX + (k - 2.5) * 7, 6, 94);
          g.baseY = clamp(st.netY + 16, 34, 90);
          g.y = g.baseY;
          g.dir = g.x < st.netX ? -1 : 1;
          k += 1;
        }
        st.load = 0; setLoad(0);
        if (st.hearts <= 0) { endLose("The net is in pieces…"); return; }
        setMsg("The net tore! Unload before 7! 🕸️");
        return;
      }
      f.inNet = true;
      st.load += 1; setLoad(st.load);
      setMsg(st.load > 4 ? `Net straining… ${st.load}/6!` : `${st.load} in the net!`);
    }
  };

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1;
      st.invuln = Math.max(0, st.invuln - 0.1);
      st.cooldown = Math.max(0, st.cooldown - 0.1);
      setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) { endLose("The tide goes out…"); return; }
      for (const f of fishesRef.current) {
        if (f.inNet) continue;
        f.x += f.dir * f.speed * 0.1;
        if (f.x < 5) { f.x = 5; f.dir = 1; }
        if (f.x > 95) { f.x = 95; f.dir = -1; }
        f.y = f.baseY + Math.sin(st.t * 2 + f.id * 1.7) * 1.6;
      }
      for (const j of jelliesRef.current) {
        j.x += j.dir * 2.2 * 0.1;
        if (j.x < 6) { j.x = 6; j.dir = 1; }
        if (j.x > 94) { j.x = 94; j.dir = -1; }
        j.y = j.baseY + Math.sin(st.t * 1.4 + j.id * 2.3) * 2.4;
      }
      if (st.dragging) collisions();
      setTick((n) => n + 1);
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toPct = (e: React.PointerEvent) => {
    const rect = fieldRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    };
  };

  const grab = (e: React.PointerEvent) => {
    const st = s.current; if (st.over) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toPct(e);
    st.dragging = true; st.offX = p.x - st.netX; st.offY = p.y - st.netY;
  };

  const drag = (e: React.PointerEvent) => {
    const st = s.current; if (st.over || !st.dragging) return;
    const p = toPct(e);
    st.netX = clamp(p.x - st.offX, 7, 93);
    st.netY = clamp(p.y - st.offY, 9, 92);
    setNet({ x: st.netX, y: st.netY });
    collisions();
  };

  const drop = () => {
    const st = s.current; if (!st.dragging) return;
    collisions();
    st.dragging = false;
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">🐟 {landed}/{GOAL}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div ref={fieldRef} data-testid="nets-field"
        data-net-x={net.x.toFixed(1)} data-net-y={net.y.toFixed(1)} data-load={load} data-landed={landed}
        className="relative mx-3 mb-4 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] ring-1 ring-white/15"
        style={{ background: "linear-gradient(to bottom, #7dd3fc 0%, #38bdf8 20%, #0369a1 45%, #0c2d4d 100%)" }}>
        <div data-testid="nets-boat" className="absolute inset-x-0 top-0 flex items-start justify-center pt-1"
          style={{ height: `${BOAT_Y}%` }} aria-hidden>
          <span className="text-[52px] leading-none">🚢</span>
        </div>
        <div className="absolute inset-x-0 text-center text-lg opacity-60" style={{ top: "21%" }} aria-hidden>
          🌊 🌊 🌊 🌊
        </div>
        {fishesRef.current.filter((f) => !f.inNet).map((f) => (
          <span key={f.id} data-fish data-x={f.x.toFixed(1)} data-y={f.y.toFixed(1)}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-[34px] leading-none"
            style={{ left: `${f.x}%`, top: `${f.y}%`, transform: `translate(-50%,-50%) scaleX(${f.dir})` }} aria-hidden>
            🐟
          </span>
        ))}
        {jelliesRef.current.map((j) => (
          <span key={j.id} data-jelly data-x={j.x.toFixed(1)} data-y={j.y.toFixed(1)}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-[38px] leading-none"
            style={{ left: `${j.x}%`, top: `${j.y}%` }} aria-hidden>
            🪼
          </span>
        ))}
        {/* the net */}
        <div className="absolute flex -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none flex-col items-center"
          style={{ left: `${net.x}%`, top: `${net.y}%`, zIndex: 10, opacity: s.current.invuln > 0 ? 0.55 : 1 }}
          onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} aria-hidden>
          {load > 4 && (
            <div className="mb-0.5 h-2.5 w-16 overflow-hidden rounded-full bg-black/40 ring-1 ring-white/40">
              <div className="h-full bg-red-400" style={{ width: `${(load / 6) * 100}%` }} />
            </div>
          )}
          <span className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-white/15 text-[46px] leading-none ring-2 ring-white/60">
            🕸️
          </span>
          {load > 0 && (
            <span className="-mt-3 rounded-full bg-cyan-300 px-2 py-0.5 text-xs font-black text-cyan-950">
              🐟×{load}
            </span>
          )}
        </div>
        <p className="absolute inset-x-0 bottom-3 text-center text-xs font-black text-white/75">
          👆 Scoop 🐟 · haul to 🚢 · avoid 🪼
        </p>
      </div>
    </div>
  );
}

// ─── 5. Tongues of Fire — steer the falling flame ────────────────────────────
// A flame drifts down with the wind. Steer it with ◀ ▶ or by dragging so it
// lands on each disciple's head. Ground = lost heart; an already-lit head
// just puts the flame out. Light all 6 to win.
const HEAD_X = [10, 26, 42, 58, 74, 90];

export function FireGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [flame, setFlame] = useState({ x: HEAD_X[2], y: 8 });
  const [wind, setWind] = useState(0);
  const [lit, setLit] = useState<boolean[]>(Array(6).fill(false));
  const [hearts, setHearts] = useState(3);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Steer the flame to a head!");
  const s = useRef({
    t: 0, over: false, hearts: 3, litCount: 0,
    flameX: HEAD_X[2], flameY: 8, wind: 0, steer: 0, dragX: -1,
    lit: Array(6).fill(false) as boolean[],
  });

  const respawn = () => {
    const st = s.current;
    st.flameX = 12 + Math.random() * 76;
    st.flameY = 8;
    st.wind = [-1, 0, 1][Math.floor(Math.random() * 3)];
    st.dragX = -1;
    setWind(st.wind);
    setFlame({ x: st.flameX, y: st.flameY });
  };

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      const dt = 0.05;
      st.t += dt;
      setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) {
        st.over = true; setMsg("The wind dies down…");
        setTimeout(() => onEnd({ score: st.litCount * 90, won: false }), 900);
        return;
      }
      st.flameY += (23 + st.litCount * 1.5) * dt;
      st.flameX = clamp(st.flameX + (st.wind * 5 + st.steer * 30) * dt, 4, 96);
      if (st.dragX >= 0) st.flameX = clamp(st.dragX, 4, 96);
      setFlame({ x: st.flameX, y: st.flameY });

      if (st.flameY >= 72) {
        let best = -1; let bestDist = Infinity;
        HEAD_X.forEach((hx, i) => {
          const d = Math.abs(hx - st.flameX);
          if (d < bestDist) { bestDist = d; best = i; }
        });
        if (bestDist <= 7.5) {
          if (!st.lit[best]) {
            st.lit[best] = true; st.litCount += 1;
            setLit([...st.lit]);
            if (st.litCount >= 6) {
              st.over = true;
              const score = 500 + Math.round(Math.max(0, 35 - st.t)) * 8 + st.hearts * 50;
              setMsg("All six are burning bright! 🔥");
              setTimeout(() => onEnd({ score, won: true }), 1000);
              return;
            }
            setMsg(`${st.litCount} / 6 lit!`);
          } else {
            setMsg("Already lit — next flame!");
          }
          respawn();
          return;
        }
      }
      if (st.flameY >= 90) {
        st.hearts -= 1; setHearts(st.hearts);
        if (st.hearts <= 0) {
          st.over = true; setMsg("The flames go out…");
          setTimeout(() => onEnd({ score: st.litCount * 90, won: false }), 900);
          return;
        }
        setMsg("It hit the ground!");
        respawn();
      }
    }, 50);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const steerDown = (dir: number) => {
    const st = s.current; if (st.over) return;
    st.steer = dir;
    st.flameX = clamp(st.flameX + dir * 4, 4, 96);
    setFlame({ x: st.flameX, y: st.flameY });
  };
  const steerUp = () => { s.current.steer = 0; };

  const fieldDrag = (e: React.PointerEvent) => {
    const st = s.current; if (st.over) return;
    const rect = fieldRef.current!.getBoundingClientRect();
    st.dragX = ((e.clientX - rect.left) / rect.width) * 100;
    st.flameX = clamp(st.dragX, 4, 96);
    setFlame({ x: st.flameX, y: st.flameY });
  };

  const litCount = lit.filter(Boolean).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">🔥 {litCount}/6</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div ref={fieldRef} data-testid="fire-field"
        data-flame-x={flame.x.toFixed(1)} data-flame-y={flame.y.toFixed(1)} data-wind={wind}
        className="relative mx-3 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#1e1b4b] via-[#7c2d12] to-[#431407] ring-1 ring-white/15"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fieldDrag(e); }}
        onPointerMove={(e) => { if (s.current.dragX >= 0) fieldDrag(e); }}
        onPointerUp={() => { s.current.dragX = -1; }}
        onPointerCancel={() => { s.current.dragX = -1; }}>
        <div className="absolute inset-x-0 top-3 text-center text-xl font-black text-sky-200" aria-hidden>
          {wind < 0 ? "🌬️ ◀◀" : wind > 0 ? "🌬️ ▶▶" : "🌬️ ·"}
        </div>
        <div className="absolute text-[46px] leading-none"
          style={{ left: `${flame.x}%`, top: `${flame.y}%`, transform: "translate(-50%,-50%)" }} aria-hidden>
          🔥
        </div>
        {HEAD_X.map((hx, i) => (
          <div key={i} data-head={i} data-x={hx} data-lit={lit[i] ? "1" : "0"}
            className="absolute -translate-x-1/2 text-center" style={{ left: `${hx}%`, bottom: "5%" }} aria-hidden>
            <div className="h-[30px] text-[30px] leading-none">{lit[i] ? "🔥" : ""}</div>
            <div className="text-[44px] leading-none">🧑</div>
          </div>
        ))}
        <div className="absolute inset-x-0 bottom-0 h-[4%] bg-[#292524]" aria-hidden />
      </div>
      <div className="mx-3 mb-4 mt-3 grid grid-cols-2 gap-3">
        <button data-steer="left" aria-label="Steer left"
          onPointerDown={() => steerDown(-1)} onPointerUp={steerUp} onPointerLeave={steerUp} onPointerCancel={steerUp}
          className={`tb-btn touch-none py-4 text-2xl ${PRESS}`}>◀</button>
        <button data-steer="right" aria-label="Steer right"
          onPointerDown={() => steerDown(1)} onPointerUp={steerUp} onPointerLeave={steerUp} onPointerCancel={steerUp}
          className={`tb-btn touch-none py-4 text-2xl ${PRESS}`}>▶</button>
      </div>
    </div>
  );
}

// ─── 6. Keys of the Kingdom — rotate to match ────────────────────────────────
// The dark silhouette shows the angle the key must reach. Tap ROTATE to turn
// the golden key 45° at a time; when it matches, the lock springs open.
// Open 5 locks to win. No penalties — just the clock.
const makeLock = () => {
  const target = 45 * Math.floor(Math.random() * 8);
  const start = (target + 45 * (1 + Math.floor(Math.random() * 7))) % 360;
  return { target, start };
};

export function KeysGame({ onEnd }: { onEnd: OnEnd }) {
  const [lock, setLock] = useState(makeLock);
  const [angle, setAngle] = useState(lock.start);
  const [opened, setOpened] = useState(0);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Match the dark key!");
  const s = useRef({ t: 0, over: false, opened: 0, angle: lock.start, target: lock.target });
  const GOAL = 5;

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1;
      setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) {
        st.over = true; setMsg("The gate stays shut…");
        setTimeout(() => onEnd({ score: st.opened * 90, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rotate = () => {
    const st = s.current; if (st.over) return;
    st.angle = (st.angle + 45) % 360;
    if (st.angle !== st.target) { setAngle(st.angle); return; }
    st.opened += 1; setOpened(st.opened);
    if (st.opened >= GOAL) {
      st.over = true; setAngle(st.angle);
      const score = 500 + Math.round(Math.max(0, 35 - st.t)) * 12;
      setMsg("Every lock is open! 🎉");
      setTimeout(() => onEnd({ score, won: true }), 1000);
      return;
    }
    const next = makeLock();
    st.target = next.target; st.angle = next.start;
    setLock(next); setAngle(next.start);
    setMsg("Open! 🔓 Next lock!");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">🔓 {opened}/{GOAL}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div data-testid="keys-field" data-key-angle={angle} data-target-angle={lock.target} data-opened={opened}
        className="relative mx-3 min-h-0 flex-1 select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#312e81] via-[#1e293b] to-[#0f172a] ring-1 ring-white/15">
        <div className="absolute inset-x-0 top-4 flex justify-center gap-2 text-2xl" aria-hidden>
          {Array.from({ length: GOAL }).map((_, i) => (
            <span key={i} className={i < opened ? "" : "opacity-35 grayscale"}>{i < opened ? "🔓" : "🔒"}</span>
          ))}
        </div>
        {/* dark silhouette = the angle to match */}
        <div className="absolute left-1/2 top-[44%] text-[150px] leading-none opacity-60"
          style={{ transform: `translate(-50%,-50%) rotate(${lock.target}deg)`, filter: "brightness(0)" }} aria-hidden>
          🔑
        </div>
        {/* the golden key you turn */}
        <div className="absolute left-1/2 top-[44%] text-[104px] leading-none"
          style={{
            transform: `translate(-50%,-50%) rotate(${angle}deg)`,
            filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.6))",
            transition: "transform 0.15s ease-out",
          }} aria-hidden>
          🔑
        </div>
        <div className="absolute inset-x-0 bottom-5 text-center text-[54px] leading-none" aria-hidden>🔒</div>
      </div>
      <div className="mx-3 mb-4 mt-3">
        <button data-testid="keys-rotate" aria-label="Rotate key" onClick={rotate}
          className={`tb-btn w-full py-5 text-xl ${PRESS}`}>↻ ROTATE</button>
      </div>
    </div>
  );
}
