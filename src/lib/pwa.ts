import { useSyncExternalStore } from 'react';
import { waitForPendingWrites } from './pendingWrites';

/**
 * Progressive Web App support (Phase 9).
 *  - Registers `./sw.js` (generated at build time with the exact list of built files) with a
 *    relative scope, so it works under the GitHub Pages sub-path. Production builds only.
 *  - A new version installs in the background and WAITS; the app shows "Update available" and
 *    only switches when the user taps Update — after any in-flight save has finished.
 *  - Captures `beforeinstallprompt` so the app can offer its own Install button.
 * The service worker caches only this site's own files; Supabase data (private, per account)
 * is never cached by it.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface PwaState {
  /** A new version is installed and waiting for the user to switch. */
  updateAvailable: boolean;
  /** The same version, also after "Later": it stays true until the app has switched to it. */
  updateWaiting: boolean;
  /** Waiting for in-flight saves before switching. */
  updating: boolean;
  /** The browser offered installation (Chrome / Edge / Android). */
  canInstall: boolean;
  /** Running as an installed app (standalone window). */
  installed: boolean;
}

let state: PwaState = { updateAvailable: false, updateWaiting: false, updating: false, canInstall: false, installed: isStandalone() };
const listeners = new Set<() => void>();
let registration: ServiceWorkerRegistration | null = null;
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let reloading = false;

function setState(patch: Partial<PwaState>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    return iosStandalone || window.matchMedia('(display-mode: standalone)').matches;
  } catch {
    return false;
  }
}

/** iPhone / iPad Safari: no install prompt API; the user adds it from the Share menu. */
export function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  return iOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

function watchForWaitingWorker(reg: ServiceWorkerRegistration): void {
  if (reg.waiting && navigator.serviceWorker.controller) setState({ updateAvailable: true, updateWaiting: true });
  reg.addEventListener('updatefound', () => {
    const worker = reg.installing;
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      // "installed" with an existing controller = an update (not the first install).
      if (worker.state === 'installed' && navigator.serviceWorker.controller) setState({ updateAvailable: true, updateWaiting: true });
    });
  });
}

const REGISTER_AFTER_MS = 3000;
const CHECK_EVERY_MS = 15 * 60 * 1000;

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  const register = () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) => {
        registration = reg;
        watchForWaitingWorker(reg);
        // Look for a new version every 15 minutes, and when the app is opened again after a while.
        let lastCheck = Date.now();
        const check = () => {
          if (document.visibilityState !== 'visible' || Date.now() - lastCheck < CHECK_EVERY_MS) return;
          lastCheck = Date.now();
          // A version put off with "Later" is offered again.
          if (reg.waiting && navigator.serviceWorker.controller) setState({ updateAvailable: true, updateWaiting: true });
          void reg.update().catch(() => undefined);
        };
        window.setInterval(check, 60 * 1000);
        document.addEventListener('visibilitychange', check);
      })
      .catch(() => undefined); // The app works without a service worker.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Only reload when the user asked for the update (never on the very first install).
      if (!reloading) return;
      window.location.reload();
    });
  };
  // Storing the app for offline use downloads all of it, so the first screen gets the connection first.
  window.addEventListener('load', () => window.setTimeout(register, REGISTER_AFTER_MS));

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    setState({ canInstall: true });
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    setState({ canInstall: false, installed: true });
  });
}

/** Switches to the waiting version after in-flight saves finish. Returns false if saves are still running. */
export async function applyUpdate(): Promise<boolean> {
  const waiting = registration?.waiting;
  if (!waiting) return false;
  setState({ updating: true });
  const settled = await waitForPendingWrites();
  if (!settled) {
    setState({ updating: false });
    return false;
  }
  reloading = true;
  waiting.postMessage({ type: 'SKIP_WAITING' });
  return true;
}

/** "Later" only closes the pop-up. Profile still offers the update. */
export function dismissUpdate(): void {
  setState({ updateAvailable: false });
}

/** Shows the browser's install dialog (only after `beforeinstallprompt`). */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  const prompt = deferredPrompt;
  deferredPrompt = null;
  setState({ canInstall: false });
  await prompt.prompt();
  const { outcome } = await prompt.userChoice;
  if (outcome === 'accepted') setState({ installed: true });
  return outcome;
}

export function usePwaState(): PwaState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}
