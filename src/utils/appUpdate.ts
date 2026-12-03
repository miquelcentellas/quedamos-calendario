let swReg: ServiceWorkerRegistration | null = null
let reloading = false

function reloadOnce(reasonKey: string) {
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

export async function checkForAppUpdate(): Promise<boolean> {
  if (!window.location.protocol.startsWith('http')) return false
  try {
    if (swReg) {
      swReg.update().catch(() => {})
    }
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return false
    const data = (await res.json()) as { buildId?: string }
    if (data.buildId && data.buildId !== __BUILD_ID__) {
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k)))
      }
      reloadOnce(data.buildId)
      return true
    }
  } catch {
    // offline or dev server without version.json
  }
  return false
}

export function initPwaAutoUpdate(): void {
  if (!window.location.protocol.startsWith('http')) return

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
          void checkForAppUpdate()
        })
        .catch(() => {})
    })
  } else {
    window.addEventListener('load', () => {
      void checkForAppUpdate()
    })
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkForAppUpdate()
    }
  })

  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      void checkForAppUpdate()
    }
  })
}
