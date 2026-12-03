// Circuit Breaker — Offline Service Worker & PWA Install Controller
// Registers /sw.js, tracks offline cache readiness and network status,
// and coordinates cross-browser (beforeinstallprompt) + iOS Safari install flows.

export const OFFLINE_CACHE_NAME = 'cb-offline-v12';

let sharedSwPromise = null;

export function detectStandaloneMode(win = typeof window !== 'undefined' ? window : null, nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (!win && !nav) return false;
  const mediaStandalone =
    typeof win?.matchMedia === 'function' && win.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = Boolean(nav?.standalone);
  return Boolean(mediaStandalone || iosStandalone);
}

export function detectIOS(userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '') {
  return /iphone|ipad|ipod/i.test(String(userAgent || ''));
}

function registerServiceWorkerOnce() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.resolve(null);
  }
  if (!sharedSwPromise) {
    sharedSwPromise = navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch(() => null);
  }
  return sharedSwPromise;
}

export function initOfflineSupport(onChange = () => {}) {
  const win = typeof window !== 'undefined' ? window : null;
  const nav = typeof navigator !== 'undefined' ? navigator : null;

  const status = {
    online: nav ? nav.onLine !== false : true,
    swSupported: Boolean(nav && 'serviceWorker' in nav),
    offlineReady: false,
    isInstalled: detectStandaloneMode(win, nav),
    isInstallable: false,
    isIOS: detectIOS(nav?.userAgent),
  };

  let deferredPrompt = null;
  let destroyed = false;

  function emit() {
    if (destroyed) return;
    onChange({ ...status });
  }

  async function verifyCacheReady() {
    if (destroyed || !status.swSupported) return;
    try {
      const reg = await nav.serviceWorker.ready;
      if (destroyed) return;
      if (reg?.active) {
        status.offlineReady = true;
        emit();
        return;
      }
      if (typeof caches !== 'undefined') {
        const hasCache = await caches.has(OFFLINE_CACHE_NAME);
        if (hasCache && !destroyed) {
          status.offlineReady = true;
          emit();
        }
      }
    } catch {
      // ignore readiness probe failure
    }
  }

  function handleOnline() {
    status.online = true;
    emit();
  }

  function handleOffline() {
    status.online = false;
    emit();
  }

  function handleBeforeInstallPrompt(event) {
    event.preventDefault();
    deferredPrompt = event;
    if (!status.isInstalled) {
      status.isInstallable = true;
      emit();
    }
  }

  function handleAppInstalled() {
    deferredPrompt = null;
    status.isInstallable = false;
    status.isInstalled = true;
    emit();
  }

  function handleControllerChange() {
    status.offlineReady = true;
    emit();
  }

  if (win) {
    win.addEventListener('online', handleOnline);
    win.addEventListener('offline', handleOffline);
    win.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    win.addEventListener('appinstalled', handleAppInstalled);
  }

  if (status.swSupported) {
    nav.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    registerServiceWorkerOnce().then((registration) => {
      if (destroyed || !registration) return;
      if (registration.active) {
        status.offlineReady = true;
        emit();
      }
      const watchWorker = (worker) => {
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'activated' && !destroyed) {
            status.offlineReady = true;
            emit();
          }
        });
      };
      watchWorker(registration.installing);
      watchWorker(registration.waiting);
      registration.addEventListener('updatefound', () => {
        watchWorker(registration.installing);
      });
    });
    verifyCacheReady();
  }

  // Initial state broadcast
  emit();

  return {
    getStatus() {
      return { ...status };
    },
    async promptInstall() {
      if (!deferredPrompt) return { outcome: 'unavailable' };
      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      status.isInstallable = false;
      emit();
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === 'accepted') {
          status.isInstalled = true;
          emit();
        }
        return { outcome: choice?.outcome || 'dismissed' };
      } catch {
        return { outcome: 'dismissed' };
      }
    },
    destroy() {
      destroyed = true;
      if (win) {
        win.removeEventListener('online', handleOnline);
        win.removeEventListener('offline', handleOffline);
        win.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        win.removeEventListener('appinstalled', handleAppInstalled);
      }
      if (status.swSupported) {
        nav.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      }
    },
  };
}
