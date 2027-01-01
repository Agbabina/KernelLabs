import { isTauri } from '@tauri-apps/api/core'

/** Web production only: cache the app for offline use and ask the browser to keep notes. */
export function registerOffline() {
  if (!import.meta.env.PROD || isTauri()) return
  void navigator.storage?.persist?.().catch(() => false)
  if ('serviceWorker' in navigator) window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js'))
}
