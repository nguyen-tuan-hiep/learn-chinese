import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useRegisterSW } from 'virtual:pwa-register/react'

/** How often an open app checks for a newer version. */
const CHECK_EVERY_MS = 60 * 60 * 1000

/** Screens with study in progress; a new version waits until the learner leaves them, so a reload never cuts a lesson short. */
const BUSY = /^\/(review|pronunciation|start)$|^\/lesson\//

/**
 * Registers the service worker and keeps the app up to date on its own: it checks for a new version every hour and
 * whenever the app comes back to the foreground, and loads it right away, or as soon as the learner leaves a study screen.
 */
export function UpdatePrompt() {
  const { pathname } = useLocation()
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => { if (navigator.onLine) void registration.update() }
      setInterval(check, CHECK_EVERY_MS)
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
    },
  })

  useEffect(() => {
    if (needRefresh && !BUSY.test(pathname)) void updateServiceWorker(true)
  }, [needRefresh, pathname, updateServiceWorker])

  return null
}
