import { useEffect, useState } from 'react'

export default function InstallAppButton() {
  const [deferred, setDeferred] = useState(null)
  const [installed, setInstalled] = useState(false)
  const [iosHint, setIosHint] = useState(false)

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
    if (standalone) {
      setInstalled(true)
      return undefined
    }

    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent)
    const isSafari = /^((?!chrome|android).)*safari/i.test(window.navigator.userAgent)
    if (isIos && isSafari) setIosHint(true)

    function onPrompt(event) {
      event.preventDefault()
      setDeferred(event)
    }

    function onInstalled() {
      setInstalled(true)
      setDeferred(null)
    }

    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  async function install() {
    if (!deferred) return
    deferred.prompt()
    await deferred.userChoice
    setDeferred(null)
  }

  if (installed) return null

  if (deferred) {
    return (
      <button type="button" className="ghost install-app" onClick={install}>
        Install app
      </button>
    )
  }

  if (iosHint) {
    return (
      <p className="install-hint">
        Install: tap Share, then <strong>Add to Home Screen</strong>
      </p>
    )
  }

  return null
}
