import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";
import { toast } from "sonner";
import { feedPet, getEquipped, getPetState, PETS } from "@/data/storeItems";
import { safeParseJSON } from "@/lib/safeStorage";
import { recordChapterReadToday, reconcileReminders, getReadingStreak } from "@/lib/readingReminders";
import { awardGems, claimBookCompleteBonus, claimStreakMilestones, reconcileStreakShield, type GemSource } from "@/lib/economy";
import { recordChapterCompleted } from "@/lib/homeState";

// Dispatch sync event after data changes
function dispatchSyncEvent() {
  window.dispatchEvent(new CustomEvent("teensBibleDataChanged"));
}

// ─── Types ───────────────────────────────────────────────────
export interface GameState {
  playerName: string;
  className: string;
  totalXP: number;
  gems: number;
  ownedPets: string[];
  equippedPet: string;
  ownedThemes: string[];
  equippedTheme: string;
  ownedFrames: string[];
  equippedFrame: string;
  badges: string[];
  watchedVideos: string[];
  settingsOpen: boolean;
  editNameOpen: boolean;
  notificationsOpen: boolean;
}

interface GameContextType extends GameState {
  // Actions
  addXP: (amount: number) => void;
  addGems: (amount: number, source?: GemSource) => number;
  spendGems: (amount: number) => boolean;
  setPlayerName: (name: string) => void;
  setClassName: (name: string) => void;
  buyItem: (type: "pet" | "theme" | "frame", id: string, price: number) => boolean;
  equipItem: (type: "pet" | "theme" | "frame", id: string) => void;
  getChaptersRead: (book: string) => number[];
  markChapterRead: (book: string, chapterNum: number, totalChaptersInBook?: number) => void;
  getTotalChaptersRead: () => number;
  markVideoWatched: (book: string) => void;
  getWatchedVideos: () => string[];
  getLevel: () => { name: string; level: number; next: number; prev: number };
  openSettings: () => void;
  closeSettings: () => void;
  openEditName: () => void;
  closeEditName: () => void;
  openNotifications: () => void;
  closeNotifications: () => void;
  refreshState: () => void;
}

const GameContext = createContext<GameContextType | null>(null);

// ─── localStorage helpers ────────────────────────────────────
function loadState(): GameState {
  const teensBible = safeParseJSON<any>("teensBible", {});

  return {
    playerName: localStorage.getItem("playerName") || "",
    className: localStorage.getItem("className") || "",
    totalXP: (() => {
      const v = parseInt(localStorage.getItem("totalXP") || "0");
      return Number.isNaN(v) ? 0 : v;
    })(),
    gems: teensBible.gems || 0,
    ownedPets: safeParseJSON<string[]>("ownedPets", ["Faithy Cat"]),
    equippedPet: localStorage.getItem("equippedPet") || "Faithy Cat",
    ownedThemes: safeParseJSON<string[]>("ownedThemes", ["Midnight Black"]),
    equippedTheme: localStorage.getItem("equippedTheme") || "Midnight Black",
    ownedFrames: safeParseJSON<string[]>("ownedFrames", ["Basic"]),
    equippedFrame: localStorage.getItem("equippedFrame") || "Basic",
    badges: safeParseJSON<string[]>("badges", ["First Step"]),
    watchedVideos: safeParseJSON<string[]>("watchedVideos", [] as string[]),
    settingsOpen: false,
    editNameOpen: false,
    notificationsOpen: false,
  };
}

function saveGems(gems: number) {
  const teensBible = safeParseJSON<any>("teensBible", {});
  teensBible.gems = gems;
  localStorage.setItem("teensBible", JSON.stringify(teensBible));
}

// ─── Level calculation ───────────────────────────────────────
const LEVELS = [
  { name: "Newbie", level: 1, min: 0, next: 100 },
  { name: "Beginner", level: 2, min: 100, next: 500 },
  { name: "Reader", level: 3, min: 500, next: 1000 },
  { name: "Explorer", level: 5, min: 1000, next: 2000 },
  { name: "Scholar", level: 6, min: 2000, next: 3000 },
  { name: "Champion", level: 8, min: 3000, next: 5000 },
  { name: "Master", level: 10, min: 5000, next: 999999 },
];

function calcLevel(xp: number) {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].min) return { ...LEVELS[i], prev: LEVELS[i].min };
  }
  return { ...LEVELS[0], prev: 0 };
}

// ─── Provider ────────────────────────────────────────────────
export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameState>(loadState);

  // Listen for external sync events (e.g., Firebase merge updated localStorage)
  useEffect(() => {
    const refreshFromLocalStorage = () => {
      setState(prev => {
        const fresh = loadState();
        // Only update if something actually changed
        if (fresh.gems !== prev.gems || fresh.playerName !== prev.playerName || fresh.totalXP !== prev.totalXP) {
          return { ...prev, ...fresh, settingsOpen: prev.settingsOpen, editNameOpen: prev.editNameOpen, notificationsOpen: prev.notificationsOpen };
        }
        return prev;
      });
    };

    const handleGemsChanged = () => refreshFromLocalStorage();
    const handleSyncRestored = () => refreshFromLocalStorage();

    window.addEventListener("gems-changed", handleGemsChanged);
    window.addEventListener("sync-restored", handleSyncRestored);

    // Also re-read localStorage after a short delay to catch async sync updates
    // that may have fired before this component mounted
    const syncCheckTimer = setTimeout(refreshFromLocalStorage, 1500);

    return () => {
      window.removeEventListener("gems-changed", handleGemsChanged);
      window.removeEventListener("sync-restored", handleSyncRestored);
      clearTimeout(syncCheckTimer);
    };
  }, []);

  const addXP = useCallback((amount: number) => {
    // #11 Haptic feedback on XP gain
    if (navigator.vibrate) navigator.vibrate(30);
    setState(prev => {
      const newXP = prev.totalXP + amount;
      localStorage.setItem("totalXP", String(newXP));
      const oldLevel = calcLevel(prev.totalXP);
      const newLevel = calcLevel(newXP);
      if (newLevel.level > oldLevel.level) {
        toast.success(`🎉 Level Up! Lv.${newLevel.level} ${newLevel.name}`);
        if (navigator.vibrate) navigator.vibrate([50, 30, 50]); // Extra haptic for level up
      }
      dispatchSyncEvent();
      return { ...prev, totalXP: newXP };
    });
  }, []);

  // All gem earnings go through the unified economy gate (daily cap 300,
  // mini-game cap 40/day). Returns gems actually paid (0 when capped).
  const addGems = useCallback((amount: number, source: GemSource = "general"): number => {
    const result = awardGems(amount, source);
    setState(prev => ({ ...prev, gems: result.balance }));
    return result.awarded;
  }, []);

  const spendGems = useCallback((amount: number): boolean => {
    let success = false;
    setState(prev => {
      if (prev.gems < amount) {
        toast.error("💎 Not enough gems!");
        return prev;
      }
      const newGems = prev.gems - amount;
      saveGems(newGems);
      success = true;
      return { ...prev, gems: newGems };
    });
    return success;
  }, []);

  const setPlayerNameFn = useCallback((name: string) => {
    localStorage.setItem("playerName", name);
    setState(prev => ({ ...prev, playerName: name }));
    toast.success("Name updated!");
  }, []);

  const setClassNameFn = useCallback((name: string) => {
    localStorage.setItem("className", name);
    setState(prev => ({ ...prev, className: name }));
  }, []);

  const buyItem = useCallback((type: "pet" | "theme" | "frame", id: string, price: number): boolean => {
    let success = false;
    setState(prev => {
      const ownedKey = type === "pet" ? "ownedPets" : type === "theme" ? "ownedThemes" : "ownedFrames";
      const owned = prev[ownedKey] as string[];
      if (owned.includes(id)) {
        toast.info("You already own this item!");
        return prev;
      }
      if (prev.gems < price) {
        toast.error("💎 Not enough gems!");
        return prev;
      }
      const newGems = prev.gems - price;
      const newOwned = [...owned, id];
      saveGems(newGems);
      localStorage.setItem(ownedKey, JSON.stringify(newOwned));
      success = true;
      toast.success(`🎉 ${id} purchased!`);
      return { ...prev, gems: newGems, [ownedKey]: newOwned };
    });
    return success;
  }, []);

  const equipItem = useCallback((type: "pet" | "theme" | "frame", id: string) => {
    const equippedKey = type === "pet" ? "equippedPet" : type === "theme" ? "equippedTheme" : "equippedFrame";
    localStorage.setItem(equippedKey, id);
    setState(prev => ({ ...prev, [equippedKey]: id }));
    toast.success(`✨ ${id} equipped!`);
  }, []);

  const getChaptersRead = useCallback((book: string): number[] => {
    return safeParseJSON<number[]>(`chaptersRead_${book}`, []);
  }, []);

  const markChapterRead = useCallback((book: string, chapterNum: number, totalChaptersInBook?: number) => {
    // Home (Slice 2): every finish counts — Keep Reading target and the
    // Daily Bread quest read these records. Re-reading a chapter is real
    // reading, so the date is recorded even when XP/gems (first-read
    // only, below) are not paid again.
    recordChapterCompleted(book, chapterNum);
    reconcileStreakShield();
    recordChapterReadToday();
    reconcileReminders().catch(() => {});
    const read = getChaptersRead(book);
    if (!read.includes(chapterNum)) {
      read.push(chapterNum);
      localStorage.setItem(`chaptersRead_${book}`, JSON.stringify(read));
      dispatchSyncEvent();


      // Add XP and Gems for reading (gems inside the daily cap)
      addXP(10);
      addGems(5, "reading");

      // Streak milestones (7d +30, 30d +100, once ever, cap-exempt) are
      // checked here too, not only on app open — reaching day 7 by reading
      // today must pay today.
      const milestone = claimStreakMilestones(getReadingStreak());
      if (milestone.gems > 0) {
        toast.success(`⭐ ${milestone.milestoneDay}-day streak! +${milestone.gems} 💎`);
        setState(prev => ({ ...prev, gems: (safeParseJSON<any>("teensBible", {})?.gems || prev.gems) }));
      }

      // Finish-a-book bonus (+20, once per book ever, inside the cap).
      // This was advertised in Store > Earn but never actually paid.
      if (totalChaptersInBook && read.length >= totalChaptersInBook) {
        const bonus = claimBookCompleteBonus(book);
        if (!bonus.alreadyAwarded && bonus.awarded > 0) {
          toast.success(`📚 You finished ${book}! +${bonus.awarded} 💎`);
          setState(prev => ({ ...prev, gems: bonus.balance }));
        }
      }

      // Feed pet when reading a chapter. No equipped-pet gate: the pet is
      // fed by reading itself. The old `if (equipped.pet)` gate meant
      // profiles with no equipped pet (the default) never fed the pet, so
      // the home tile showed "Pet Sad" forever.
      feedPet();
      const equipped = getEquipped();
      if (equipped.pet) {
        const pet = PETS.find(p => p.id === equipped.pet);
        if (pet) {
          toast.success(`${pet.petEmoji} ${pet.name} is happy! Fed successfully!`);
        }
        // Hope Puppy's Cheer Bark (Store promise): +10% bonus XP when finishing daily reading
        if (equipped.pet === "pet_puppy") {
          const bonus = Math.max(1, Math.round(10 * 0.1));
          addXP(bonus);
          toast.success(`🐶 Cheer Bark! +${bonus} bonus XP`);
        }
      }

      // Check badges
      setState(prev => {
        const totalRead = getTotalChaptersReadInternal();
        const newBadges = [...prev.badges];
        if (totalRead >= 1 && !newBadges.includes("First Step")) {
          newBadges.push("First Step");
          localStorage.setItem("badges", JSON.stringify(newBadges));
          toast.success("🏆 Achievement unlocked: First Step!");
        }
        if (totalRead >= 100 && !newBadges.includes("100 Chapters")) {
          newBadges.push("100 Chapters");
          localStorage.setItem("badges", JSON.stringify(newBadges));
          toast.success("🏆 Achievement unlocked: 100 Chapters!");
        }
        if (totalRead >= 500 && !newBadges.includes("500 Chapters")) {
          newBadges.push("500 Chapters");
          localStorage.setItem("badges", JSON.stringify(newBadges));
          toast.success("🏆 Achievement unlocked: 500 Chapters!");
        }
        return { ...prev, badges: newBadges };
      });
    }
  }, []);

  function getTotalChaptersReadInternal(): number {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("chaptersRead_")) {
        const arr = safeParseJSON<number[]>(key, []);
        total += arr.length;
      }
    }
    return total;
  }

  const getTotalChaptersRead = useCallback(getTotalChaptersReadInternal, []);

  const getLevel = useCallback(() => calcLevel(state.totalXP), [state.totalXP]);

  const openSettings = useCallback(() => setState(prev => ({ ...prev, settingsOpen: true })), []);
  const closeSettings = useCallback(() => setState(prev => ({ ...prev, settingsOpen: false })), []);
  const openEditName = useCallback(() => setState(prev => ({ ...prev, editNameOpen: true })), []);
  const closeEditName = useCallback(() => setState(prev => ({ ...prev, editNameOpen: false })), []);
  const openNotifications = useCallback(() => setState(prev => ({ ...prev, notificationsOpen: true })), []);
  const closeNotifications = useCallback(() => setState(prev => ({ ...prev, notificationsOpen: false })), []);

  const markVideoWatched = useCallback((book: string) => {
    setState(prev => {
      if (prev.watchedVideos.includes(book)) return prev;
      const newWatched = [...prev.watchedVideos, book];
      localStorage.setItem("watchedVideos", JSON.stringify(newWatched));
      addXP(15);
      const paid = addGems(5, "video");
      toast.success(paid > 0 ? `🎬 Video watched! +15 XP, +${paid} 💎` : `🎬 Video watched! +15 XP`);
      dispatchSyncEvent();
      return { ...prev, watchedVideos: newWatched };
    });
  }, []);

  const getWatchedVideos = useCallback((): string[] => {
    return safeParseJSON<string[]>("watchedVideos", []);
  }, []);

  const refreshState = useCallback(() => {
    setState(loadState());
  }, []);

  const value: GameContextType = {
    ...state,
    addXP,
    addGems,
    spendGems,
    setPlayerName: setPlayerNameFn,
    setClassName: setClassNameFn,
    buyItem,
    equipItem,
    getChaptersRead,
    markChapterRead,
    getTotalChaptersRead,
    markVideoWatched,
    getWatchedVideos,
    getLevel,
    openSettings,
    closeSettings,
    openEditName,
    closeEditName,
    openNotifications,
    closeNotifications,
    refreshState,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used within GameProvider");
  return ctx;
}
