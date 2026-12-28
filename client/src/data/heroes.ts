// ─── Heroes (Slice 4, Dec 28 2026) ──────────────────────────────────────────
// 12 heroes, one per readable story arc. Unlock rule (redefined for the
// full 1,189-chapter Bible): read the hero's key chapters — not the whole
// book (Psalms alone is 150 chapters). Daniel keeps his original rule:
// Daniel 6, one chapter. Everyone else: 2–3 core chapters of their story.
//
// All 36 mini-games are playable (Slice 5b, Dec 28): 12 heroes x 3 games,
// every mechanic different. No multiple-choice quiz cards, ever (Dec 17).

export interface UnlockChapter {
  book: string; // exact allBibleData book name, matches chaptersRead_<book>
  chapter: number;
}

export interface HeroGameDef {
  id: string;
  title: string;
  emoji: string;
  /** One story line shown on the start screen. Nothing more. */
  story: string;
  /** Score thresholds for 1 / 2 / 3 stars. */
  stars: [number, number, number];
  maxScore: number;
  playable: boolean;
}

export interface Hero {
  id: string;
  name: string;
  emoji: string;
  bookLabel: string;
  /** CSS gradient for the medallion / card header. */
  gradient: string;
  verse: string;
  verseRef: string;
  unlockChapters: UnlockChapter[];
  /** 4 daily challenges, rotated by day. Self-reported "I did it". */
  challenges: string[];
  games: HeroGameDef[];
}

export const HEROES: Hero[] = [
  {
    id: "daniel",
    name: "Daniel",
    emoji: "🦁",
    bookLabel: "Daniel",
    gradient: "linear-gradient(140deg,#92400e,#b45309 55%,#451a03)",
    verse: "My God sent his angel and shut the lions' mouths.",
    verseRef: "Daniel 6:22",
    unlockChapters: [{ book: "Daniel", chapter: 6 }],
    challenges: [
      "Pray before lunch today — even with friends around.",
      "Say no to one thing you know is wrong for you.",
      "Thank God out loud for one good thing today.",
      "Stand by a friend who is being left out.",
    ],
    games: [
      {
        id: "daniel-lions",
        title: "Shut the Lions' Mouths",
        emoji: "🦁",
        story: "The lions are waking up. Shut every mouth in the gold zone!",
        stars: [300, 600, 800],
        maxScore: 900,
        playable: true,
      },
      {
        id: "daniel-veggies",
        title: "Catch the Veggies",
        emoji: "🥦",
        story: "Daniel chose veggies over the king's feast. Catch the good stuff!",
        stars: [300, 450, 560],
        maxScore: 650,
        playable: true,
      },
      {
        id: "daniel-dream",
        title: "Remember the Dream",
        emoji: "🌙",
        story: "God showed Daniel the king's dream. Watch the symbols, then repeat them.",
        stars: [300, 500, 700],
        maxScore: 750,
        playable: true,
      },
    ],
  },
  {
    id: "david",
    name: "David",
    emoji: "🪨",
    bookLabel: "1 Samuel · Psalms",
    gradient: "linear-gradient(140deg,#1e3a8a,#2563eb 55%,#172554)",
    verse: "The Lord is my shepherd. I have everything I need.",
    verseRef: "Psalm 23:1",
    unlockChapters: [
      { book: "1 Samuel", chapter: 16 },
      { book: "1 Samuel", chapter: 17 },
      { book: "Psalms", chapter: 23 },
    ],
    challenges: [
      "Write down 3 things you are thankful for today.",
      "Face one small fear instead of running from it.",
      "Sing or hum a song to God today.",
      "Encourage someone who feels small.",
    ],
    games: [
      {
        id: "david-sling",
        title: "Sling Shot",
        emoji: "🎯",
        story: "One shepherd boy, one sling, one giant. Land 3 stones!",
        stars: [300, 600, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "david-calm",
        title: "Calm the King",
        emoji: "🎵",
        story: "David's music calmed King Saul. Play on the beat to fill the calm meter.",
        stars: [250, 380, 480],
        maxScore: 600,
        playable: true,
      },
      {
        id: "david-sheep",
        title: "Sheep Rescue",
        emoji: "🐑",
        story: "Guide 10 sheep into the pen. Chase off the lion and the bear!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
    ],
  },
  {
    id: "jonah",
    name: "Jonah",
    emoji: "🐋",
    bookLabel: "Jonah",
    gradient: "linear-gradient(140deg,#155e75,#0891b2 55%,#082f49)",
    verse: "I called to the Lord in my trouble, and he answered me.",
    verseRef: "Jonah 2:2",
    unlockChapters: [
      { book: "Jonah", chapter: 1 },
      { book: "Jonah", chapter: 2 },
      { book: "Jonah", chapter: 3 },
    ],
    challenges: [
      "Do the thing you have been avoiding today.",
      "Say sorry first, even if it is hard.",
      "Pray for someone you find difficult.",
      "Give someone a second chance today.",
    ],
    games: [
      {
        id: "jonah-storm",
        title: "Storm at Sea",
        emoji: "⛈️",
        story: "A storm is tearing the ship apart. Dodge the waves and cargo!",
        stars: [350, 600, 800],
        maxScore: 900,
        playable: true,
      },
      {
        id: "jonah-cargo",
        title: "Cargo Overboard",
        emoji: "📦",
        story: "Throw the cargo into the sea to save the ship — but not sleeping Jonah!",
        stars: [450, 750, 950],
        maxScore: 1100,
        playable: true,
      },
      {
        id: "jonah-deep",
        title: "Down to the Deep",
        emoji: "🌊",
        story: "Hold to float up, let go to sink. Reach the great fish!",
        stars: [500, 850, 1100],
        maxScore: 1300,
        playable: true,
      },
    ],
  },
  {
    id: "moses",
    name: "Moses",
    emoji: "🌊",
    bookLabel: "Exodus",
    gradient: "linear-gradient(140deg,#7c2d12,#ea580c 55%,#431407)",
    verse: "Be strong and brave. God goes with you.",
    verseRef: "Deuteronomy 31:6",
    unlockChapters: [
      { book: "Exodus", chapter: 3 },
      { book: "Exodus", chapter: 14 },
      { book: "Exodus", chapter: 20 },
    ],
    challenges: [
      "Lead by example in one small thing today.",
      "Trust God with something that feels impossible.",
      "Listen before you speak today.",
      "Help someone who is stuck.",
    ],
    games: [
      {
        id: "moses-sea",
        title: "Part the Sea",
        emoji: "🌊",
        story: "Hold your staff high and part the sea so everyone can cross!",
        stars: [450, 700, 880],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "moses-door",
        title: "Paint the Doorframes",
        emoji: "🚪",
        story: "Paint every doorframe red before midnight!",
        stars: [400, 650, 850],
        maxScore: 950,
        playable: true,
      },
      {
        id: "moses-tablets",
        title: "Tablets",
        emoji: "🪨",
        story: "The tablets broke. Drag every piece back to its shape!",
        stars: [400, 650, 800],
        maxScore: 900,
        playable: true,
      },
    ],
  },
  {
    id: "esther",
    name: "Esther",
    emoji: "👑",
    bookLabel: "Esther",
    gradient: "linear-gradient(140deg,#831843,#db2777 55%,#500724)",
    verse: "Maybe you were made queen for a moment just like this.",
    verseRef: "Esther 4:14",
    unlockChapters: [
      { book: "Esther", chapter: 4 },
      { book: "Esther", chapter: 5 },
      { book: "Esther", chapter: 7 },
    ],
    challenges: [
      "Speak up for someone today, kindly and bravely.",
      "Do the right thing even if nobody sees it.",
      "Invite someone new to join you.",
      "Pray before a hard conversation.",
    ],
    games: [
      {
        id: "esther-throne",
        title: "Walk to the Throne",
        emoji: "👑",
        story: "Walk to the king — freeze when the guards look at you!",
        stars: [400, 650, 820],
        maxScore: 900,
        playable: true,
      },
      {
        id: "esther-night",
        title: "The King's Sleepless Night",
        emoji: "📜",
        story: "The king cannot sleep. Find Mordecai's name before dawn!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "esther-horse",
        title: "Horse Parade",
        emoji: "🐴",
        story: "Mordecai rides through the city. Jump over everything in the way!",
        stars: [500, 850, 1100],
        maxScore: 1250,
        playable: true,
      },
    ],
  },
  {
    id: "ruth",
    name: "Ruth",
    emoji: "🌾",
    bookLabel: "Ruth",
    gradient: "linear-gradient(140deg,#713f12,#ca8a04 55%,#422006)",
    verse: "Where you go, I will go. Your people will be my people.",
    verseRef: "Ruth 1:16",
    unlockChapters: [
      { book: "Ruth", chapter: 1 },
      { book: "Ruth", chapter: 2 },
      { book: "Ruth", chapter: 4 },
    ],
    challenges: [
      "Stay loyal to a friend who is having a hard week.",
      "Share what you have with someone today.",
      "Thank someone who quietly helps you.",
      "Work hard at one unglamorous job today.",
    ],
    games: [
      {
        id: "ruth-glean",
        title: "Glean the Field",
        emoji: "🌾",
        story: "Gather the leftover wheat for Naomi. Watch out for stones!",
        stars: [450, 750, 950],
        maxScore: 1100,
        playable: true,
      },
      {
        id: "ruth-close",
        title: "Stay Close",
        emoji: "🧺",
        story: "Follow Naomi home and keep the grain basket steady!",
        stars: [350, 600, 800],
        maxScore: 900,
        playable: true,
      },
      {
        id: "ruth-count",
        title: "Count the Grain",
        emoji: "🔢",
        story: "Sheaves are tumbling down. Count them all!",
        stars: [300, 550, 750],
        maxScore: 900,
        playable: true,
      },
    ],
  },
  {
    id: "noah",
    name: "Noah",
    emoji: "🕊️",
    bookLabel: "Genesis",
    gradient: "linear-gradient(140deg,#14532d,#16a34a 55%,#052e16)",
    verse: "Noah did everything God told him to do.",
    verseRef: "Genesis 6:22",
    unlockChapters: [
      { book: "Genesis", chapter: 6 },
      { book: "Genesis", chapter: 7 },
      { book: "Genesis", chapter: 8 },
    ],
    challenges: [
      "Keep going with a good habit, even if it is slow.",
      "Take care of an animal or a plant today.",
      "Build something small with your hands.",
      "Trust God's timing instead of rushing.",
    ],
    games: [
      {
        id: "noah-two",
        title: "Two by Two",
        emoji: "🦒",
        story: "The animals are coming two by two. Find every pair for the ark!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "noah-ark",
        title: "Build the Ark",
        emoji: "🪵",
        story: "Turn each beam to match the glowing frame and build the ark!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "noah-dove",
        title: "Dove Flight",
        emoji: "🕊️",
        story: "Fly the dove through the storm — bring back an olive branch!",
        stars: [400, 650, 850],
        maxScore: 1050,
        playable: true,
      },
    ],
  },
  {
    id: "mary",
    name: "Mary",
    emoji: "⭐",
    bookLabel: "Luke",
    gradient: "linear-gradient(140deg,#312e81,#7c3aed 55%,#1e1b4b)",
    verse: "Mary treasured all these things in her heart.",
    verseRef: "Luke 2:19",
    unlockChapters: [
      { book: "Luke", chapter: 1 },
      { book: "Luke", chapter: 2 },
    ],
    challenges: [
      "Say yes to God about one thing today.",
      "Treasure one good moment — write it down.",
      "Thank your mom or a mother figure today.",
      "Sit quietly with God for two minutes.",
    ],
    games: [
      {
        id: "mary-star",
        title: "Follow the Star",
        emoji: "⭐",
        story: "Follow the glowing path with the wise men to Bethlehem!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "mary-room",
        title: "No Room",
        emoji: "🏠",
        story: "Every inn is full. Find the stable door with the warm light!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "mary-treasure",
        title: "Treasure These Things",
        emoji: "💛",
        story: "Join the stars in order and treasure these things in your heart.",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
    ],
  },
  {
    id: "paul",
    name: "Paul",
    emoji: "✉️",
    bookLabel: "Acts",
    gradient: "linear-gradient(140deg,#334155,#64748b 55%,#0f172a)",
    verse: "I can do all things through Christ who gives me strength.",
    verseRef: "Philippians 4:13",
    unlockChapters: [
      { book: "Acts", chapter: 9 },
      { book: "Acts", chapter: 16 },
      { book: "Acts", chapter: 28 },
    ],
    challenges: [
      "Tell a friend one good thing God has done.",
      "Keep a good attitude when plans go wrong.",
      "Write an encouraging message to someone.",
      "Start again after a mistake — no giving up.",
    ],
    games: [
      {
        id: "paul-cargo",
        title: "Stack the Cargo",
        emoji: "📦",
        story: "Drop the crates from the crane and stack them straight!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "paul-tent",
        title: "Tentmaker",
        emoji: "⛺",
        story: "Paul made tents. Slide the pieces to finish the tent!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "paul-letter",
        title: "Letter Run",
        emoji: "✉️",
        story: "Deliver Paul's letters to every city, in order!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
    ],
  },
  {
    id: "joshua",
    name: "Joshua",
    emoji: "🎺",
    bookLabel: "Joshua",
    gradient: "linear-gradient(140deg,#7f1d1d,#dc2626 55%,#450a0a)",
    verse: "Be strong and courageous. Do not be afraid.",
    verseRef: "Joshua 1:9",
    unlockChapters: [
      { book: "Joshua", chapter: 1 },
      { book: "Joshua", chapter: 3 },
      { book: "Joshua", chapter: 6 },
    ],
    challenges: [
      "Take the first step on something you fear.",
      "Obey quickly in one small thing today.",
      "Cheer on your team instead of complaining.",
      "Remember one time God helped you. Thank him.",
    ],
    games: [
      {
        id: "joshua-trumpets",
        title: "Jericho Trumpets",
        emoji: "🎺",
        story: "Hold to fill your breath — blast in the green to crack the wall!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "joshua-stones",
        title: "Jordan Stones",
        emoji: "🪨",
        story: "Jump stone to stone across the Jordan. Time it with the ring!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "joshua-sun",
        title: "Sun Stand Still",
        emoji: "☀️",
        story: "Stop the sun in the golden zone so the battle can finish!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
    ],
  },
  {
    id: "deborah",
    name: "Deborah",
    emoji: "🌴",
    bookLabel: "Judges",
    gradient: "linear-gradient(140deg,#365314,#65a30d 55%,#1a2e05)",
    verse: "Wake up, Deborah! Sing a song of victory!",
    verseRef: "Judges 5:12",
    unlockChapters: [
      { book: "Judges", chapter: 4 },
      { book: "Judges", chapter: 5 },
    ],
    challenges: [
      "Give wise advice only when asked — then mean it.",
      "Stand up for what is fair today.",
      "Sing a worship song out loud.",
      "Thank a woman who leads well in your life.",
    ],
    games: [
      {
        id: "deborah-chariots",
        title: "Chariots in the Mud",
        emoji: "🛞",
        story: "The chariots are stuck in the mud. Drag them to dry ground!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "deborah-palm",
        title: "Under the Palm",
        emoji: "🌴",
        story: "Deborah judged under the palm tree. Spell the words of victory!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "deborah-march",
        title: "Barak's March",
        emoji: "⛰️",
        story: "Left foot, right foot — march Barak's army up the mountain!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
    ],
  },
  {
    id: "peter",
    name: "Peter",
    emoji: "🔑",
    bookLabel: "Matthew · Acts",
    gradient: "linear-gradient(140deg,#0c4a6e,#0284c7 55%,#082f49)",
    verse: "Lord, you know everything. You know that I love you.",
    verseRef: "John 21:17",
    unlockChapters: [
      { book: "Matthew", chapter: 16 },
      { book: "Acts", chapter: 2 },
      { book: "Acts", chapter: 10 },
    ],
    challenges: [
      "Get back up after a mistake today.",
      "Tell someone about Jesus in a natural way.",
      "Welcome someone who is different from you.",
      "Trust Jesus and take one brave step.",
    ],
    games: [
      {
        id: "peter-nets",
        title: "Full Nets",
        emoji: "🐟",
        story: "Scoop up the fish — but don't overload the net or it will tear!",
        stars: [400, 650, 850],
        maxScore: 1050,
        playable: true,
      },
      {
        id: "peter-fire",
        title: "Tongues of Fire",
        emoji: "🔥",
        story: "Guide each flame down onto a disciple's head!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
      {
        id: "peter-keys",
        title: "Keys of the Kingdom",
        emoji: "🔑",
        story: "Turn the key to match each lock and open the kingdom doors!",
        stars: [400, 650, 850],
        maxScore: 1000,
        playable: true,
      },
    ],
  },
];

export function getHero(id: string): Hero | undefined {
  return HEROES.find((h) => h.id === id);
}

/** "Daniel 6" / "1 Samuel 16, 17 · Psalm 23" style short label. */
export function unlockLabel(hero: Hero): string {
  return hero.unlockChapters
    .map((c) => `${c.book === "Psalms" ? "Psalm" : c.book} ${c.chapter}`)
    .join(" · ");
}
