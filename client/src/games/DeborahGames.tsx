// Deborah's 3 mini-games (Slice 5b). Mechanics: drag-rescue / spelling /
// alternating steps.

import { useEffect, useRef, useState } from "react";
import { Hearts, PRESS, TimerBar, type GameResult } from "./GameShell";

type OnEnd = (result: GameResult) => void;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ─── 1. Chariots in the Mud — drag-rescue ────────────────────────────────────
// Eight chariots are stuck in the mud. Drag each one up onto the dry road.
// They slowly sink deeper, but sinking never costs a heart.
interface Chariot { id: number; x: number; y: number; rescued: boolean }

export function ChariotsGame({ onEnd }: { onEnd: OnEnd }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [chariots, setChariots] = useState<Chariot[]>(() => {
    const list: Chariot[] = [];
    let id = 0;
    for (const y of [46, 72]) for (const x of [13, 38, 62, 87]) list.push({ id: id++, x, y, rescued: false });
    return list;
  });
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Drag the chariots to the dry road!");
  const s = useRef({ t: 0, over: false, dragId: -1, offX: 0, offY: 0, rescued: 0 });
  const ROAD_Y = 24; // road strip occupies the top 24% of the field
  const GOAL = 8;

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1;
      setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) {
        st.over = true; setMsg("The mud wins this time…");
        setTimeout(() => onEnd({ score: st.rescued * 60, won: false }), 900);
        return;
      }
      // Sinking starts only after a 6s grace period, and never costs a heart.
      if (st.t > 6) {
        setChariots((list) => list.map((c) =>
          c.rescued || c.id === st.dragId ? c : { ...c, y: Math.min(88, c.y + 0.035) },
        ));
      }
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

  const grab = (e: React.PointerEvent, c: Chariot) => {
    const st = s.current; if (st.over || c.rescued) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toPct(e);
    st.dragId = c.id; st.offX = p.x - c.x; st.offY = p.y - c.y;
  };

  const drag = (e: React.PointerEvent) => {
    const st = s.current; if (st.over || st.dragId < 0) return;
    const p = toPct(e);
    const x = clamp(p.x - st.offX, 6, 94);
    const y = clamp(p.y - st.offY, 8, 90);
    setChariots((list) => list.map((c) => (c.id === st.dragId ? { ...c, x, y } : c)));
  };

  const drop = () => {
    const st = s.current; if (st.dragId < 0) return;
    const id = st.dragId; st.dragId = -1;
    if (st.over) return;
    setChariots((list) => {
      const c = list.find((it) => it.id === id);
      if (!c || c.rescued || c.y > ROAD_Y) return list;
      st.rescued += 1;
      const next = list.map((it) => (it.id === id ? { ...it, y: 12, rescued: true } : it));
      if (st.rescued >= GOAL) {
        st.over = true;
        const score = 500 + Math.round(Math.max(0, 35 - st.t)) * 12;
        setMsg("All clear of the mud! 🎉");
        setTimeout(() => onEnd({ score, won: true }), 1000);
      } else {
        setMsg(`${st.rescued} / ${GOAL} on dry ground!`);
      }
      return next;
    });
  };

  const rescued = chariots.filter((c) => c.rescued).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">🐎 {rescued}/{GOAL}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div ref={fieldRef} data-testid="chariot-field"
        className="relative mx-3 mb-4 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[24px] ring-1 ring-white/15"
        style={{ background: "linear-gradient(to bottom, #d6c48f 0%, #d6c48f 24%, #7c5a36 24%, #5b3f22 60%, #402b16 100%)" }}>
        <div data-testid="chariot-road" className="absolute inset-x-0 top-0 flex items-center justify-center"
          style={{ height: `${ROAD_Y}%` }} aria-hidden>
          <span className="text-2xl tracking-[10px] opacity-70">🪨🪨🪨</span>
        </div>
        <div className="absolute inset-x-0 text-center text-xl opacity-50" style={{ top: "30%" }} aria-hidden>
          🟤　🟤　　🟤　🟤
        </div>
        {chariots.map((c) => (
          <div key={c.id} data-chariot data-x={c.x.toFixed(1)} data-y={c.y.toFixed(1)} data-rescued={c.rescued ? "1" : "0"}
            className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-end touch-none ${c.rescued ? "" : "cursor-grab"}`}
            style={{ left: `${c.x}%`, top: `${c.y}%`, zIndex: s.current.dragId === c.id ? 10 : 1 }}
            onPointerDown={(e) => grab(e, c)} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}
            aria-hidden>
            <span className="text-[42px] leading-none">🐎</span>
            <span className="-ml-2 text-[24px] leading-none">🛞</span>
          </div>
        ))}
        <p className="absolute inset-x-0 bottom-3 text-center text-xs font-black text-white/75">👆 Drag each 🐎 up to the road</p>
      </div>
    </div>
  );
}

// ─── 2. Under the Palm — spelling ────────────────────────────────────────────
// Deborah judged Israel under a palm tree. Spell each word by tapping the
// letter tiles in order. A wrong tile shakes and costs points, never hearts.
const PALM_WORDS = [
  { word: "PALM", clue: "🌴" },
  { word: "JUDGE", clue: "⚖️" },
  { word: "BARAK", clue: "🗡️" },
  { word: "KISHON", clue: "🌊" },
  { word: "VICTORY", clue: "🏆" },
];

interface Tile { id: number; letter: string; used: boolean }

const makeTiles = (word: string): Tile[] => {
  const letters = word.split("");
  const pool = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").filter((l) => !word.includes(l));
  for (let i = 0; i < 3; i++) letters.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return letters
    .sort(() => Math.random() - 0.5)
    .map((letter, id) => ({ id, letter, used: false }));
};

export function PalmGame({ onEnd }: { onEnd: OnEnd }) {
  const [wordIndex, setWordIndex] = useState(0);
  const [filled, setFilled] = useState(0);
  const [tiles, setTiles] = useState<Tile[]>(() => makeTiles(PALM_WORDS[0].word));
  const [left, setLeft] = useState(35);
  const [msg, setMsg] = useState("Tap the letters in order!");
  const [shake, setShake] = useState({ id: -1, nonce: 0 });
  const s = useRef({ t: 0, over: false, wordIndex: 0, filled: 0, wrong: 0, done: 0 });

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1;
      setLeft(Math.max(0, 35 - st.t));
      if (st.t >= 35) {
        st.over = true; setMsg("The sun has set…");
        setTimeout(() => onEnd({ score: Math.max(0, st.done * 110 - st.wrong * 15), won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tap = (tile: Tile) => {
    const st = s.current; if (st.over || tile.used) return;
    const word = PALM_WORDS[st.wordIndex].word;
    if (tile.letter !== word[st.filled]) {
      st.wrong += 1;
      setShake((sh) => ({ id: tile.id, nonce: sh.nonce + 1 }));
      setMsg("Not that letter — try again!");
      return;
    }
    setTiles((list) => list.map((t) => (t.id === tile.id ? { ...t, used: true } : t)));
    st.filled += 1; setFilled(st.filled);
    if (st.filled < word.length) { setMsg("Keep going!"); return; }
    st.done += 1;
    if (st.wordIndex >= PALM_WORDS.length - 1) {
      st.over = true;
      const score = 600 + Math.round(Math.max(0, 35 - st.t)) * 8 - st.wrong * 15;
      setMsg("Victory song! 🎶");
      setTimeout(() => onEnd({ score: Math.max(0, score), won: true }), 1000);
      return;
    }
    st.wordIndex += 1; st.filled = 0;
    setWordIndex(st.wordIndex); setFilled(0);
    setTiles(makeTiles(PALM_WORDS[st.wordIndex].word));
    setMsg("Yes! Next word!");
  };

  const current = PALM_WORDS[wordIndex];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <TimerBar fraction={left / 35} />
        <span className="text-sm font-black text-white">🌴 {wordIndex + 1}/{PALM_WORDS.length}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div data-testid="palm-field" data-word-index={wordIndex} data-filled={filled}
        className="relative mx-3 min-h-0 flex-1 select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#bae6fd] via-[#fef3c7] to-[#d9a05b] ring-1 ring-white/15">
        <style>{`@keyframes tb-shake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }`}</style>
        <div className="absolute left-2 top-2 text-[72px] leading-none" aria-hidden>🌴</div>
        <div className="absolute bottom-[26%] left-1/2 -translate-x-1/2 text-center" aria-hidden>
          <div className="text-[56px] leading-none">👩‍⚖️</div>
          <div className="text-2xl leading-none">🧑‍🤝‍🧑 🧑‍🤝‍🧑</div>
        </div>
        <div className="absolute inset-x-0 top-[16%] text-center" aria-hidden>
          <span className="text-[44px] leading-none">{current.clue}</span>
        </div>
        {/* blanks — only letters already placed are shown */}
        <div className="absolute inset-x-0 bottom-5 flex justify-center gap-1.5" aria-hidden>
          {current.word.split("").map((letter, i) => (
            <span key={i}
              className={`flex h-12 w-10 items-center justify-center rounded-xl text-2xl font-black ring-2 ${
                i < filled ? "bg-emerald-400 text-emerald-950 ring-emerald-200" : "bg-white/35 text-transparent ring-white/70"
              }`}>
              {i < filled ? letter : "·"}
            </span>
          ))}
        </div>
      </div>
      <div className="mx-3 mb-4 mt-3 flex flex-wrap justify-center gap-2">
        {tiles.map((tile) => (
          <button key={`${tile.id}-${shake.id === tile.id ? shake.nonce : 0}`}
            data-letter={tile.letter} data-used={tile.used ? "1" : "0"} disabled={tile.used}
            aria-label={`Letter ${tile.letter}`} onClick={() => tap(tile)}
            className={`h-14 w-12 rounded-2xl text-2xl font-black ${PRESS} ${
              tile.used ? "bg-white/5 text-white/20 ring-1 ring-white/10" : "bg-amber-300 text-amber-950 shadow ring-1 ring-amber-100"
            }`}
            style={shake.id === tile.id && shake.nonce > 0 ? { animation: "tb-shake 0.3s ease-in-out" } : undefined}>
            {tile.letter}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── 3. Barak's March — alternating steps ────────────────────────────────────
// Alternate left and right feet to climb Mount Tabor. The same foot twice
// in a row slips: lose a heart and slide back 3 steps.
export function MarchGame({ onEnd }: { onEnd: OnEnd }) {
  const [steps, setSteps] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [left, setLeft] = useState(30);
  const [msg, setMsg] = useState("Alternate feet to climb!");
  const [slipping, setSlipping] = useState(0);
  const s = useRef({ t: 0, over: false, steps: 0, hearts: 3, lastFoot: "" as "" | "left" | "right" });
  const GOAL = 36;

  useEffect(() => {
    const iv = setInterval(() => {
      const st = s.current; if (st.over) return;
      st.t += 0.1;
      setLeft(Math.max(0, 30 - st.t));
      if (st.t >= 30) {
        st.over = true; setMsg("Night falls on the mountain…");
        setTimeout(() => onEnd({ score: st.steps * 12, won: false }), 900);
      }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const step = (foot: "left" | "right") => {
    const st = s.current; if (st.over) return;
    if (st.lastFoot === foot) {
      st.hearts -= 1; setHearts(st.hearts);
      st.steps = Math.max(0, st.steps - 3); setSteps(st.steps);
      setSlipping((n) => n + 1);
      if (st.hearts <= 0) {
        st.over = true; setMsg("Too many slips…");
        setTimeout(() => onEnd({ score: st.steps * 12, won: false }), 900);
      } else {
        setMsg("Slip! Alternate feet!");
      }
      return;
    }
    st.lastFoot = foot;
    st.steps += 1; setSteps(st.steps);
    if (st.steps >= GOAL) {
      st.over = true;
      const score = 500 + Math.round(Math.max(0, 30 - st.t)) * 10 + st.hearts * 50;
      setMsg("Top of Mount Tabor! 🏔️");
      setTimeout(() => onEnd({ score, won: true }), 1000);
    } else if (st.steps === 18) {
      setMsg("Halfway up!");
    }
  };

  const progress = steps / GOAL;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 py-2">
        <Hearts n={hearts} />
        <TimerBar fraction={left / 30} />
        <span className="text-sm font-black text-white">👣 {steps}/{GOAL}</span>
      </div>
      <p className="px-4 pb-1 text-center text-sm font-black text-amber-200">{msg}</p>
      <div data-testid="march-field" data-steps={steps} data-last-foot={s.current.lastFoot}
        className="relative mx-3 min-h-0 flex-1 select-none overflow-hidden rounded-[24px] bg-gradient-to-b from-[#7dd3fc] via-[#bae6fd] to-[#fef3c7] ring-1 ring-white/15">
        <style>{`@keyframes tb-slip { 0% { transform: translate(-50%,0) rotate(0deg); } 40% { transform: translate(-50%,6px) rotate(-16deg); } 100% { transform: translate(-50%,0) rotate(0deg); } }`}</style>
        <div className="absolute right-3 top-3 text-3xl" aria-hidden>☀️</div>
        {/* mountain slope */}
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <polygon points="0,100 84,22 100,22 100,100" fill="#8a6d4b" />
          <polygon points="0,100 84,22 100,22 100,100" fill="url(#tb-slope)" opacity="0.35" />
          <defs>
            <linearGradient id="tb-slope" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#5b4632" />
              <stop offset="100%" stopColor="#c9b18c" />
            </linearGradient>
          </defs>
          <polyline points="4,96 84,24" fill="none" stroke="#fef3c7" strokeWidth="1.6" strokeDasharray="3 3" opacity="0.8" />
        </svg>
        <div className="absolute text-[40px] leading-none" style={{ left: "82%", top: "8%" }} aria-hidden>🏁</div>
        <div className="absolute bottom-3 left-3 text-3xl" aria-hidden>🌲</div>
        {/* climber follows the slope */}
        <div key={slipping} className="absolute text-[52px] leading-none"
          style={{
            left: `${8 + progress * 72}%`,
            bottom: `${6 + progress * 64}%`,
            transform: "translateX(-50%)",
            animation: slipping > 0 ? "tb-slip 0.35s ease-in-out" : undefined,
            transition: "left 0.15s ease-out, bottom 0.15s ease-out",
          }} aria-hidden>
          🧗
        </div>
      </div>
      <div className="mx-3 mb-4 mt-3 grid grid-cols-2 gap-3">
        <button data-foot="left" aria-label="Left foot" onClick={() => step("left")}
          className={`tb-btn py-5 text-3xl ${PRESS}`}>👣</button>
        <button data-foot="right" aria-label="Right foot" onClick={() => step("right")}
          className={`tb-btn py-5 text-3xl ${PRESS}`}>👣</button>
      </div>
    </div>
  );
}
