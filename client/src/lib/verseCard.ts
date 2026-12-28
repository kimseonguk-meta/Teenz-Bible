// Today's Verse share card (Slice 2, Dec 28 2026): renders a 1080x1080
// PNG on a canvas — no server, no paid API. Web: Web Share with file when
// available, otherwise download. Native: write to cache + Capacitor Share
// (same pattern as the meme share in Home).
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { isNativePlatform } from "./platform";
import type { DailyVerse } from "@/data/dailyVerses";

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function renderVerseCardPng(verse: DailyVerse): Promise<Blob> {
  const size = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not available");

  // Deep navy-to-gold night gradient, matching the app theme.
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#141a33");
  grad.addColorStop(0.55, "#1d1430");
  grad.addColorStop(1, "#3a2408");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft gold glow top-right.
  const glow = ctx.createRadialGradient(size * 0.82, size * 0.14, 40, size * 0.82, size * 0.14, 520);
  glow.addColorStop(0, "rgba(255,205,80,0.5)");
  glow.addColorStop(1, "rgba(255,205,80,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Gold frame.
  ctx.strokeStyle = "rgba(255,205,80,0.85)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(44, 44, size - 88, size - 88, 48);
  ctx.stroke();

  ctx.textAlign = "center";

  // Emoji medallion.
  ctx.font = "120px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
  ctx.fillText(verse.emoji, size / 2, 268);

  // Verse text — shrink the font until it fits the card body.
  let fontSize = 58;
  let lines: string[] = [];
  while (fontSize >= 36) {
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    lines = wrapText(ctx, verse.text, size - 240);
    if (lines.length * fontSize * 1.35 <= 470) break;
    fontSize -= 4;
  }
  ctx.fillStyle = "#ffffff";
  const lineHeight = fontSize * 1.35;
  let y = size / 2 - ((lines.length - 1) * lineHeight) / 2 + 40;
  for (const line of lines) {
    ctx.fillText(line, size / 2, y);
    y += lineHeight;
  }

  // Reference.
  ctx.font = "800 44px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.fillStyle = "#ffd957";
  ctx.fillText(verse.ref, size / 2, size - 196);

  // Brand line — small, no watermark across the verse.
  ctx.font = "700 34px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fillText("📖 Teenz Bible", size / 2, size - 120);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Card render failed"))), "image/png");
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/** Share the verse card; falls back to download. Returns what happened. */
export async function shareVerseCard(verse: DailyVerse): Promise<"shared" | "downloaded"> {
  const blob = await renderVerseCardPng(verse);
  const fileName = `teenz-verse-${verse.ref.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`;

  if (isNativePlatform()) {
    const base64 = await blobToBase64(blob);
    await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Cache });
    const uri = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
    await Share.share({
      title: verse.ref,
      text: `${verse.text} — ${verse.ref}`,
      files: [uri.uri],
    });
    return "shared";
  }

  const file = new File([blob], fileName, { type: "image/png" });
  const nav = navigator as any;
  if (nav.canShare && nav.canShare({ files: [file] })) {
    await nav.share({ title: verse.ref, text: `${verse.text} — ${verse.ref}`, files: [file] });
    return "shared";
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return "downloaded";
}
