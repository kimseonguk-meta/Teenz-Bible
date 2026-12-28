import { useEffect, useState } from "react";

/**
 * PWA service worker lifecycle – auto-update, no banner.
 *
 * Why: with registerType "autoUpdate" the new SW skipWaiting()s and claims
 * clients, but the already-open page keeps running the old precached bundle
 * until something reloads it. The old version of this component only showed
 * an "Update" banner (onNeedRefresh never even fires in autoUpdate mode),
 * so a phone resuming the installed app kept showing the old design.
 *
 * Now:
 * - When a new SW takes control, reload exactly once (loop-guarded) so the
 *   new design appears immediately, no tap needed.
 * - Force an update check on launch, every 30 minutes, and whenever the
 *   app returns to the foreground (installed PWAs resume without a
 *   navigation, so the browser's own SW update check may not run).
 * - User data lives in localStorage/RTDB and is untouched by a reload.
 */
const RELOAD_GUARD_KEY = "teenz-sw-reload-at";
const RELOAD_GUARD_WINDOW_MS = 60_000;
const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

function reloadOnceForNewVersion() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || 0);
    if (Date.now() - last < RELOAD_GUARD_WINDOW_MS) return; // loop guard
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // sessionStorage unavailable – still reload; the SW only activates
    // once per version, so this cannot loop on its own.
  }
  window.location.reload();
}

export default function PWAUpdatePrompt() {
  const [offlineReady, setOfflineReady] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let mounted = true;
    let intervalId: number | undefined;
    let registration: ServiceWorkerRegistration | undefined;

    // Only auto-reload when an *update* takes over. On first install the
    // SW also claims the page (clientsClaim), but there is no old design
    // to replace, so reloading then would just be a pointless flash.
    const hadController = !!navigator.serviceWorker.controller;
    const onControllerChange = () => {
      if (hadController) reloadOnceForNewVersion();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const checkForUpdate = () => {
      registration?.update().catch(() => {
        // Offline or transient failure – next scheduled check will retry.
      });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") checkForUpdate();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", checkForUpdate);

    (async () => {
      try {
        const { registerSW } = await import("virtual:pwa-register");
        if (!mounted) return;

        registerSW({
          immediate: true,
          // autoUpdate mode: a new SW activated over an old one.
          onNeedReload() {
            reloadOnceForNewVersion();
          },
          onOfflineReady() {
            setOfflineReady(true);
            setTimeout(() => setOfflineReady(false), 3000);
          },
          onRegisteredSW(_swUrl, reg) {
            registration = reg;
            checkForUpdate(); // launch check
            intervalId = window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
          },
        });
      } catch (e) {
        // virtual:pwa-register not available in dev or when PWA disabled – ignore
        console.debug("[PWA] registerSW not available:", e);
      }
    })();

    return () => {
      mounted = false;
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", checkForUpdate);
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, []);

  if (!offlineReady) return null;

  return (
    <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-0 right-0 z-[100] flex justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-3 rounded-full bg-[#0a0a2e]/95 backdrop-blur-md border border-white/10 px-4 py-2.5 shadow-[0_8px_32px_rgba(0,0,0,0.4)] animate-in slide-in-from-bottom-2">
        <span className="text-[12px] font-medium text-white/90">
          You can use this app offline now
        </span>
        <button
          onClick={() => setOfflineReady(false)}
          className="ml-1 w-6 h-6 flex items-center justify-center rounded-full bg-white/10 text-white/60 text-[10px] active:scale-90"
          aria-label="close"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
