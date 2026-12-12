import { useEffect, useState } from 'react'

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    window.navigator.standalone === true
  )
}

function detectPlatform() {
  const ua = window.navigator.userAgent || ''
  const isIos =
    /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isAndroid = /android/i.test(ua)
  return { isIos, isAndroid }
}

export default function InstallAppButton() {
  const [deferred, setDeferred] = useState(null)
  const [installed, setInstalled] = useState(false)
  const [hintOpen, setHintOpen] = useState(false)
  const [platform, setPlatform] = useState({ isIos: false, isAndroid: false })

  useEffect(() => {
    if (isStandalone()) {
      setInstalled(true)
      return undefined
    }

    setPlatform(detectPlatform())

    function onPrompt(event) {
      event.preventDefault()
      setDeferred(event)
      setHintOpen(false)
    }

    function onInstalled() {
      setInstalled(true)
      setDeferred(null)
      setHintOpen(false)
    }

    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  async function install() {
    if (deferred) {
      deferred.prompt()
      const choice = await deferred.userChoice
      if (choice?.outcome === 'accepted') setInstalled(true)
      setDeferred(null)
      return
    }
    setHintOpen((open) => !open)
  }

  if (installed) return null

  const hint = platform.isIos ? (
    <>
      Tap Share, then <strong>Add to Home Screen</strong>
    </>
  ) : platform.isAndroid ? (
    <>Open the browser menu and choose <strong>Install app</strong> or Add to Home screen.</>
  ) : (
    <>Open the browser menu and choose <strong>Install app</strong> / Install Inkline.</>
  )

  return (
    <div className="install-app-wrap">
      <button
        type="button"
        className={`install-app ${deferred ? 'is-ready' : 'ghost'}`}
        onClick={install}
        aria-expanded={!deferred ? hintOpen : undefined}
        aria-controls={!deferred ? 'install-app-hint' : undefined}
      >
        Install app
      </button>
      {!deferred && (hintOpen || platform.isIos) ? (
        <p id="install-app-hint" className="install-hint">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
