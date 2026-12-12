import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

async function clearLegacyServiceWorkers(): Promise<void> {
  try {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    const hadController = Boolean(navigator.serviceWorker.controller);
    const registrations = await navigator.serviceWorker.getRegistrations();
    if (registrations.length === 0) {
      return;
    }

    const unregistered = await Promise.all(
      registrations.map((reg) => reg.unregister().catch(() => false))
    );

    if ('caches' in window) {
      const cacheKeys = await caches.keys();
      await Promise.all(cacheKeys.map((key) => caches.delete(key).catch(() => false)));
    }

    if (hadController && unregistered.some(Boolean)) {
      const reloadKey = 'mm_desk_sw_purged';
      if (!sessionStorage.getItem(reloadKey)) {
        sessionStorage.setItem(reloadKey, '1');
        window.location.reload();
      }
    }
  } catch {
    // Ignore storage/SW errors in restricted WebViews
  }
}

void clearLegacyServiceWorkers();

createRoot(document.getElementById('root')!).render(<App />);
