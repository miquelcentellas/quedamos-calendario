import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

if (window.location.protocol.startsWith('http')) {
  let reloading = false
  const reloadOnce = (reasonKey: string) => {
    if (reloading) return
    try {
      if (sessionStorage.getItem('quedamos_reloaded_for') === reasonKey) return
      sessionStorage.setItem('quedamos_reloaded_for', reasonKey)
    } catch {
      // ignore storage errors
    }
    reloading = true
    window.location.reload()
  }

  let swReg: ServiceWorkerRegistration | null = null

  const checkForAppUpdate = async () => {
    try {
      if (swReg) {
        swReg.update().catch(() => {})
      }
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
      if (!res.ok) return
      const data = (await res.json()) as { buildId?: string }
      if (data.buildId && data.buildId !== __BUILD_ID__) {
        if ('caches' in window) {
          const keys = await caches.keys()
          await Promise.all(keys.map((k) => caches.delete(k)))
        }
        reloadOnce(data.buildId)
      }
    } catch {
      // offline or dev server without version.json
    }
  }

  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) reloadOnce(`sw-${Date.now()}`)
    })

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          swReg = reg
          checkForAppUpdate()
        })
        .catch(() => {})
    })
  } else {
    window.addEventListener('load', () => {
      checkForAppUpdate()
    })
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkForAppUpdate()
    }
  })

  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      checkForAppUpdate()
    }
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
