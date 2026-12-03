/** Firebase 쓰기 타임아웃 — 오프라인에서 promise가 영원히 pending되는 것을 방지
 * (moved from lib/challenge.ts, which was removed with the Challenge feature;
 * the only non-challenge consumer is ProfilePhotoPrompt's photo upload). */
export function withTimeout<T>(p: Promise<T>, ms = 8000): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    t = setTimeout(() => reject(new Error("write timeout")), ms);
  });
  return Promise.race([p, timeout]).finally(() => {
    if (t) clearTimeout(t);
  });
}
