// Moses' 3 mini-games (Slice 5a). Mechanics: hold / paint-coverage / puzzle assembly.

import { useEffect, useRef, useState } from "react";
import { Hearts, PRESS, TimerBar, type GameResult } from "./GameShell";

type OnEnd = (result: GameResult) => void;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ─── 1. Part the Sea — hold ──────────────────────────────────────────────────
export function SeaGame({ onEnd }: { onEnd: OnEnd }) {
  const [crossed, setCrossed] = useState(0);
  const [open, setOpen] = useState(0); // 0 closed … 1 fully parted
  const [stamina, setStamina] = useState(1);
  const [hearts, setHearts] = useState(3);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Hold to part the sea!");
  const s = useRef({ crossed: 0, walk: 0, open: 0, stamina: 1, hearts: 3, t: 0, holding: false, warned: false, over: false });
  const GOAL = 20;

  useEffect(() => {
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      const st = s.current;
      if (!st.over) {
        st.t += dt;
        if (st.holding && st.stamina > 0) {
          st.open = clamp(st.open + dt * 1.6, 0, 1);
          st.stamina = clamp(st.stamina - dt * 0.24, 0, 1);
          if (st.stamina <= 0) setMsg("Moses is tired — let go to rest!");
        } else {
          st.open = clamp(st.open - dt * 0.55, 0, 1);
          st.stamina = clamp(st.stamina + dt * 0.34, 0, 1);
        }
        if (st.open > 0.72) {
          st.walk += dt * 2.1;
          while (st.walk >= 1 && st.crossed < GOAL) {
            st.walk -= 1; st.crossed += 1; setCrossed(st.crossed);
            if (st.crossed % 5 === 0 && st.crossed < GOAL) setMsg(`${st.crossed} across — keep holding!`);
          }
          st.warned = false;
        } else if (st.open < 0.25 && st.crossed > 0 && st.crossed < GOAL && !st.warned && st.t > 4) {
          // Water closing on the path: people hurry back, no heart loss for
          // simply resting — hearts only drop if you let it fully close
          // after a warning.
          st.warned = true; setMsg("The water is closing — hold again!");
        }
        setOpen(st.open); setStamina(st.stamina); setLeft(Math.max(0, 35 - st.t));
        if (st.crossed >= GOAL) {
          st.over = true;
          const score = GOAL * 35 + Math.round(Math.max(0, 35 - st.t)) * 8 + st.hearts * 40;
          setMsg("Everyone crossed on dry ground! 🎉");
          setTimeout(() => onEnd({ score, won: true }), 1000);
        } else if (st.t >= 35) {
          st.over = true; setMsg("Pharaoh's army is coming…");
          setTimeout(() => onEnd({ score: st.crossed * 35, won: false }), 900);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const wall = 50 - open * 38; // % width of each water wall
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">🚶 {crossed}/{GOAL}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div data-testid="sea-field" data-open={open.toFixed(2)} data-stamina={stamina.toFixed(2)} data-crossed={crossed}
        className="relative mx-3 mb-3 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#f59e0b]/25 via-[#d6a756] to-[#b45309]/40 ring-1 ring-white/15"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); s.current.holding = true; }}
        onPointerUp={() => { s.current.holding = false; }}
        onPointerLeave={() => { s.current.holding = false; }}
        onPointerCancel={() => { s.current.holding = false; }}>
        <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#075985] to-[#0ea5e9]/85 transition-[width] duration-100" style={{ width: `${wall}%` }} aria-hidden>
          <div className="flex h-full flex-col items-center justify-around text-3xl">🌊<span>🐟</span>🌊<span>🐠</span>🌊</div>
        </div>
        <div className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#075985] to-[#0ea5e9]/85 transition-[width] duration-100" style={{ width: `${wall}%` }} aria-hidden>
          <div className="flex h-full flex-col items-center justify-around text-3xl">🌊<span>🐠</span>🌊<span>🐟</span>🌊</div>
        </div>
        <div className="absolute inset-x-0 top-3 text-center text-4xl" aria-hidden>🧔‍♂️🪄</div>
        <div className="absolute inset-x-0 bottom-14 flex flex-wrap justify-center gap-1 px-16 text-2xl" aria-hidden>
          {Array.from({ length: Math.min(GOAL - crossed, 10) }).map((_, i) => <span key={i}>🚶</span>)}
        </div>
        <div className="absolute inset-x-0 bottom-4 text-center text-sm font-black text-amber-950/80">
          {crossed >= GOAL ? "🎉 Safe on the other side!" : "👆 HOLD anywhere"}
        </div>
      </div>
      <div className="mx-3 mb-4 flex items-center gap-2">
        <span className="text-xs font-black text-white/60">💪 Moses</span>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/15">
          <div className={`h-full rounded-full ${stamina < 0.25 ? "bg-red-400" : "bg-emerald-400"}`} style={{ width: `${stamina * 100}%` }} />
        </div>
      </div>
    </div>
  );
}

// ─── 2. Paint the Doorframes — paint coverage ────────────────────────────────
// 6 houses × 3 frame bars (left / right / top). Swipe over a bar with a big
// brush to paint it red before midnight.
const HOUSES = 6;

export function DoorGame({ onEnd }: { onEnd: OnEnd }) {
  const [painted, setPainted] = useState<boolean[]>(Array(HOUSES * 3).fill(false));
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Swipe the brush over every doorframe!");
  const s = useRef({ painted: Array(HOUSES * 3).fill(false) as boolean[], t: 0, over: false, down: false });
  const doneHouses = Array.from({ length: HOUSES }, (_, h) => [0, 1, 2].every((k) => painted[h * 3 + k])).filter(Boolean).length;

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1; setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) {
        st.over = true; setMsg("Midnight is here…");
        const houses = Array.from({ length: HOUSES }, (_, h) => [0, 1, 2].every((k) => st.painted[h * 3 + k])).filter(Boolean).length;
        setTimeout(() => onEnd({ score: houses * 120 + st.painted.filter(Boolean).length * 10, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const paint = (idx: number) => {
    const st = s.current; if (st.over || st.painted[idx]) return;
    st.painted[idx] = true; setPainted([...st.painted]);
    const houses = Array.from({ length: HOUSES }, (_, h) => [0, 1, 2].every((k) => st.painted[h * 3 + k])).filter(Boolean).length;
    if (houses >= HOUSES) {
      st.over = true;
      const score = HOUSES * 120 + Math.round(Math.max(0, 35 - st.t)) * 6;
      setMsg("Every door is marked. The families are safe! 🏠");
      setTimeout(() => onEnd({ score, won: true }), 1000);
    } else {
      setMsg(`${houses} / ${HOUSES} houses done!`);
    }
  };

  const barCls = (on: boolean) =>
    `absolute rounded-full transition-colors duration-150 ${on ? "bg-red-500 shadow-[0_0_14px_rgba(239,68,68,0.8)]" : "bg-amber-100/25 ring-1 ring-amber-100/50"}`;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <span className="text-lg" aria-hidden>🌙</span>
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">🏠 {doneHouses}/{HOUSES}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div className="mx-3 mb-4 grid min-h-0 flex-1 grid-cols-2 content-center gap-3 rounded-[24px] bg-gradient-to-b from-[#1e1b4b] to-[#312e81] p-4 ring-1 ring-white/15"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); s.current.down = true; }}
        onPointerMove={(e) => {
          if (!s.current.down) return;
          const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-bar]");
          if (el) paint(Number(el.getAttribute("data-bar")));
        }}
        onPointerUp={() => { s.current.down = false; }}
        onPointerCancel={() => { s.current.down = false; }}>
        {Array.from({ length: HOUSES }, (_, h) => (
          <div key={h} className="relative mx-auto h-[132px] w-[118px] touch-none select-none" aria-label={`House ${h + 1}`}>
            <div className="absolute inset-x-0 top-0 text-center text-2xl leading-none" aria-hidden>🏠</div>
            <div className="absolute bottom-0 left-1/2 h-[86px] w-[58px] -translate-x-1/2 rounded-t-xl bg-[#451a03] ring-1 ring-white/20" aria-hidden>
              <div className="mt-6 text-center text-xl">🚪</div>
            </div>
            {/* left / right / top bars — fat targets, big brush */}
            <button data-bar={h * 3} aria-label="Paint left doorpost" className={barCls(painted[h * 3])}
              style={{ left: 18, bottom: 0, width: 16, height: 92 }}
              onPointerDown={() => paint(h * 3)} onPointerEnter={() => { if (s.current.down) paint(h * 3); }} />
            <button data-bar={h * 3 + 1} aria-label="Paint right doorpost" className={barCls(painted[h * 3 + 1])}
              style={{ right: 18, bottom: 0, width: 16, height: 92 }}
              onPointerDown={() => paint(h * 3 + 1)} onPointerEnter={() => { if (s.current.down) paint(h * 3 + 1); }} />
            <button data-bar={h * 3 + 2} aria-label="Paint top beam" className={barCls(painted[h * 3 + 2])}
              style={{ left: 18, right: 18, bottom: 92, height: 16 }}
              onPointerDown={() => paint(h * 3 + 2)} onPointerEnter={() => { if (s.current.down) paint(h * 3 + 2); }} />
          </div>
        ))}
      </div>
      <p className="pb-4 text-center text-xs font-black text-white/50">🖌️ Swipe across the pale bars to paint them red</p>
    </div>
  );
}

// ─── 3. Tablets — puzzle assembly ────────────────────────────────────────────
// 8 broken pieces, each with its own shape + pattern. Drag a piece onto the
// matching silhouette on the two tablets. No numbers, no letters as hints.
const PIECES = [
  { id: 0, emoji: "☀️", color: "#f59e0b", radius: "18px 4px 18px 4px" },
  { id: 1, emoji: "🌙", color: "#38bdf8", radius: "4px 18px 4px 18px" },
  { id: 2, emoji: "⭐", color: "#a78bfa", radius: "18px 18px 4px 4px" },
  { id: 3, emoji: "🌿", color: "#34d399", radius: "4px 4px 18px 18px" },
  { id: 4, emoji: "🔥", color: "#f87171", radius: "50% 4px 50% 4px" },
  { id: 5, emoji: "💧", color: "#60a5fa", radius: "4px 50% 4px 50%" },
  { id: 6, emoji: "🕊️", color: "#f8fafc", radius: "50% 50% 4px 4px" },
  { id: 7, emoji: "🌾", color: "#fbbf24", radius: "4px 4px 50% 50%" },
];

export function TabletsGame({ onEnd }: { onEnd: OnEnd }) {
  const [placed, setPlaced] = useState<boolean[]>(Array(8).fill(false));
  const [tray] = useState(() => [...PIECES].sort(() => Math.random() - 0.5));
  const [drag, setDrag] = useState<{ id: number; x: number; y: number } | null>(null);
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Drag each piece to its matching shape!");
  const fieldRef = useRef<HTMLDivElement>(null);
  const s = useRef({ placed: Array(8).fill(false) as boolean[], t: 0, over: false });

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1; setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) {
        st.over = true; setMsg("The pieces are still scattered…");
        setTimeout(() => onEnd({ score: st.placed.filter(Boolean).length * 90, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drop = (id: number, clientX: number, clientY: number) => {
    const st = s.current; if (st.over) return;
    const slot = fieldRef.current?.querySelector(`[data-slot="${id}"]`)?.getBoundingClientRect();
    setDrag(null);
    if (slot && clientX >= slot.left - 18 && clientX <= slot.right + 18 && clientY >= slot.top - 18 && clientY <= slot.bottom + 18) {
      st.placed[id] = true; setPlaced([...st.placed]);
      const n = st.placed.filter(Boolean).length;
      if (n >= 8) {
        st.over = true;
        const score = 8 * 90 + Math.round(Math.max(0, 35 - st.t)) * 5;
        setMsg("The tablets are whole again! 🪨✨");
        setTimeout(() => onEnd({ score, won: true }), 1000);
      } else setMsg(`${n} / 8 pieces in place!`);
    } else {
      setMsg("That shape fits somewhere else…");
    }
  };

  const slotPos = (id: number) => ({ left: `${8 + (id % 4) * 23}%`, top: id < 4 ? "13%" : "36%" });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <span className="text-lg" aria-hidden>🪨</span>
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">{placed.filter(Boolean).length}/8</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div ref={fieldRef} className="relative mx-3 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#292524] to-[#44403c] ring-1 ring-white/15">
        {/* two tablet silhouettes */}
        <div className="absolute left-[4%] top-[5%] h-[62%] w-[44%] rounded-t-[64px] bg-stone-500/35 ring-2 ring-stone-300/40" aria-hidden />
        <div className="absolute right-[4%] top-[5%] h-[62%] w-[44%] rounded-t-[64px] bg-stone-500/35 ring-2 ring-stone-300/40" aria-hidden />
        {PIECES.map((p) => (
          <div key={p.id} data-slot={p.id}
            className="absolute flex h-[64px] w-[64px] items-center justify-center text-[34px]"
            style={{ ...slotPos(p.id), borderRadius: p.radius, background: placed[p.id] ? p.color : "rgba(0,0,0,0.35)", outline: `2px dashed ${p.color}`, opacity: placed[p.id] ? 1 : 0.85 }}
            aria-hidden>
            <span className={placed[p.id] ? "" : "opacity-35 grayscale"}>{p.emoji}</span>
          </div>
        ))}
        {/* tray */}
        <div className="absolute inset-x-2 bottom-2 flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-black/35 p-2">
          {tray.filter((p) => !placed[p.id]).map((p) => (
            <button key={p.id} data-piece={p.id} aria-label="Tablet piece — drag it to its shape"
              className={`flex h-[58px] w-[58px] items-center justify-center text-[32px] shadow-lg ${PRESS}`}
              style={{ borderRadius: p.radius, background: p.color, opacity: drag?.id === p.id ? 0.35 : 1 }}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ id: p.id, x: e.clientX, y: e.clientY }); }}
              onPointerMove={(e) => { if (drag?.id === p.id) setDrag({ id: p.id, x: e.clientX, y: e.clientY }); }}
              onPointerUp={(e) => drop(p.id, e.clientX, e.clientY)}>
              {p.emoji}
            </button>
          ))}
          {placed.every(Boolean) && <span className="py-3 text-2xl" aria-hidden>✨🪨✨</span>}
        </div>
        {drag && (
          <span className="pointer-events-none fixed z-10 flex h-[64px] w-[64px] -translate-x-1/2 -translate-y-1/2 items-center justify-center text-[36px] shadow-2xl"
            style={{ left: drag.x, top: drag.y, borderRadius: PIECES[drag.id].radius, background: PIECES[drag.id].color }} aria-hidden>
            {PIECES[drag.id].emoji}
          </span>
        )}
      </div>
      <div className="pb-4" />
    </div>
  );
}
