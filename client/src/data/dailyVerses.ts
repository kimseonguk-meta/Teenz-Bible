// Today's Verse rotation (Slice 2, Dec 28 2026).
// 31 teen-curated verses, one per day of the month cycle. The text is taken
// from the app's own teen paraphrase (allBibleData.json) at the cited
// verse, trimmed at sentence boundaries — not a new translation. Tapping
// the card opens the full chapter in the reader.
export interface DailyVerse {
  book: string;
  chapter: number;
  ref: string;
  text: string;
  emoji: string;
}

export const DAILY_VERSES: DailyVerse[] = [
  { book: "Psalms", chapter: 23, ref: "Psalms 23:1", emoji: "🐑", text: "God is my shepherd, so I'm totally set. I don't need a thing." },
  { book: "Philippians", chapter: 4, ref: "Philippians 4:6", emoji: "🕊️", text: "Don't fret or worry. Instead of worrying, pray. Let petitions and praises shape your worries into prayers, letting God know your concerns." },
  { book: "John", chapter: 3, ref: "John 3:16", emoji: "❤️", text: "Here's how much God totally loved the world: He gave his Son, his one and only Son. And this is why: so that no one ever has to be destroyed; by believing in him, anyone can have a complete and lasting life." },
  { book: "Proverbs", chapter: 3, ref: "Proverbs 3:5", emoji: "🧭", text: "Trust God with your whole heart. Don't try to figure everything out on your own. Listen for God's voice in everything you do, everywhere you go." },
  { book: "Psalms", chapter: 46, ref: "Psalms 46:1", emoji: "🏰", text: "God is our ultimate safe spot, always ready to come through when we're in trouble." },
  { book: "Matthew", chapter: 11, ref: "Matthew 11:28", emoji: "🌿", text: "Are you tired? Worn out? Exhausted from trying to follow all the religious rules perfectly? Come hang out with me — get away with me and you'll get your life back." },
  { book: "1 Timothy", chapter: 4, ref: "1 Timothy 4:12", emoji: "🔥", text: "Don't let anyone look down on you because you're young. You gotta lead the charge and show other believers how it's done." },
  { book: "Psalms", chapter: 119, ref: "Psalms 119:105", emoji: "💡", text: "Your words light up my path; they show me where I'm going in the dark." },
  { book: "Exodus", chapter: 14, ref: "Exodus 14:14", emoji: "🌊", text: "God will fight the battle for you. And you? Keep your mouths shut!" },
  { book: "Lamentations", chapter: 3, ref: "Lamentations 3:22", emoji: "🌅", text: "God's love is loyal and it never runs out; His mercy never dries up. They are brand new every single morning." },
  { book: "Psalms", chapter: 139, ref: "Psalms 139:14", emoji: "✨", text: "Body and soul, I'm amazingly made! I'm in awe just thinking about it — what a masterpiece!" },
  { book: "Matthew", chapter: 6, ref: "Matthew 6:33", emoji: "👑", text: "Steep your life in God's reality, God's initiatives, and God's provisions. Don't worry about missing out." },
  { book: "Galatians", chapter: 5, ref: "Galatians 5:22", emoji: "🍇", text: "When we live God's way, He brings gifts into our lives, the way fruit appears in an orchard — things like affection for others, exuberance about life, serenity." },
  { book: "Zephaniah", chapter: 3, ref: "Zephaniah 3:17", emoji: "💪", text: "Don't be afraid. Don't despair. Your God is present among you, a strong Warrior there to save you." },
  { book: "Colossians", chapter: 3, ref: "Colossians 3:23", emoji: "🏆", text: "Don't just do the bare minimum to get by. Do your best. Work from the heart for your real Boss, for God." },
  { book: "Genesis", chapter: 1, ref: "Genesis 1:1", emoji: "🌍", text: "First thing, God created the heavens and the earth — everything you see and everything you don't." },
  { book: "Micah", chapter: 6, ref: "Micah 6:8", emoji: "⚖️", text: "Do what's right and fair to others, be compassionate and loyal in your love." },
  { book: "Psalms", chapter: 37, ref: "Psalms 37:4", emoji: "😊", text: "Trust in God, do good things, and just live your life, staying true to yourself. Delight in God, and you'll get the best things in life." },
  { book: "John", chapter: 15, ref: "John 15:5", emoji: "🍇", text: "I am the Vine, you are the branches. When you're joined with me and I with you — the relationship intimate and organic — the harvest is sure to be abundant." },
  { book: "Hebrews", chapter: 11, ref: "Hebrews 11:1", emoji: "👀", text: "It's this trust in God — being 100% sure about stuff you can't even see." },
  { book: "James", chapter: 1, ref: "James 1:5", emoji: "🧠", text: "If you're clueless about what to do, pray to the Father. He loves helping — you'll get his help, and he won't condescend to you for asking." },
  { book: "Matthew", chapter: 5, ref: "Matthew 5:16", emoji: "🌟", text: "You're here to be light, bringing out the God-colors in the world. God is not a secret to be kept." },
  { book: "Luke", chapter: 1, ref: "Luke 1:37", emoji: "⭐", text: "Nothing, you see, is impossible with God." },
  { book: "Proverbs", chapter: 16, ref: "Proverbs 16:3", emoji: "📋", text: "Commit your work to God, and watch your plans actually happen." },
  { book: "Ecclesiastes", chapter: 3, ref: "Ecclesiastes 3:1", emoji: "⏰", text: "There's a right time for everything, a specific season for every single thing on earth." },
  { book: "1 Peter", chapter: 5, ref: "1 Peter 5:7", emoji: "🎒", text: "Live carefree before him — he is most careful with you, for real." },
  { book: "Deuteronomy", chapter: 31, ref: "Deuteronomy 31:8", emoji: "🦁", text: "Be strong. Be brave. You're the one who will lead these people into the land God promised their ancestors he'd give them." },
  { book: "Psalms", chapter: 118, ref: "Psalms 118:24", emoji: "☀️", text: "This is the day God made happen — so let's party and have a good time!" },
  { book: "Romans", chapter: 12, ref: "Romans 12:2", emoji: "🦋", text: "Your everyday life — the whole routine of waking up, eating, going to school, and just hanging out — give it all to God." },
  { book: "Isaiah", chapter: 40, ref: "Isaiah 40:31", emoji: "🦅", text: "Anyone who waits for God gets fresh strength. They'll spread their wings and fly like eagles, they'll run and not get tired, they'll walk and won't fall behind." },
  { book: "Joshua", chapter: 1, ref: "Joshua 1:9", emoji: "🗺️", text: "Be strong! Be brave! Don't be scared or freaked out. Your God is with you literally every step of the way." },
];

/** Deterministic daily pick: same verse all day, rotates through all 31. */
export function getTodaysVerse(date: Date = new Date()): DailyVerse {
  const dayOfYear = Math.floor(
    (date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86400000,
  );
  return DAILY_VERSES[dayOfYear % DAILY_VERSES.length];
}
