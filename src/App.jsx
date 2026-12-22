import { useEffect, useMemo, useRef, useState } from 'react'
import AuthBar from './components/AuthBar'
import BackButton from './components/BackButton'
import ExpensesHub from './components/ExpensesHub'
import HabitsHub from './components/HabitsHub'
import InstallAppButton from './components/InstallAppButton'
import JumpListDropdown from './components/JumpListDropdown'
import LibraryHub from './components/LibraryHub'
import PageTimeline from './components/PageTimeline'
import PrayersHub from './components/PrayersHub'
import {
  addPageShare,
  clearAuth,
  fetchBootstrap,
  forgotPassword,
  getStoredAuth,
  removePageShare,
  resetPassword,
  signIn,
  signUp,
  storeAuth,
  syncExpenses,
  syncHabits,
  syncLibrary,
  fetchPad,
  fetchPage,
  syncPad,
  syncPage,
  syncPages,
  syncPrayers,
} from './lib/api'
import { formatMoney, loadExpenses, normalizeExpenses, pageMoneyTotals, saveExpenses } from './lib/expenses'
import { loadHabits, saveHabits } from './lib/habits'
import { loadLibrary, saveLibrary } from './lib/library'
import { loadPrayers, normalizePrayers, savePrayers } from './lib/prayers'
import { scheduleTodoReminders } from './lib/reminders'
import {
  createPage,
  formatReminder,
  loadPages,
  normalizePad,
  normalizePage,
  padLabel,
  savePages,
} from './lib/storage'

const HOME_TAB_LABELS = {
  pages: 'Pages',
  todos: 'To-dos',
  streaks: 'Streaks',
  library: 'Library',
  money: 'Money',
  prayers: 'Prayers',
}

function normalizeRemotePage(page) {
  return normalizePage({
    ...(page && typeof page === 'object' ? page : {}),
    todoDescription: page?.todoDescription || page?.todo_description || '',
    libraryPage: Boolean(page?.libraryPage),
    prayersPage: Boolean(page?.prayersPage),
    sharedEmails: Array.isArray(page?.sharedEmails) ? page.sharedEmails : [],
    ownerEmail: page?.ownerEmail || null,
    sharedWithMe: Boolean(page?.sharedWithMe),
  })
}

export default function App() {
  const stored = getStoredAuth()
  const [pages, setPages] = useState(() => loadPages())
  const [habits, setHabits] = useState(() => loadHabits())
  const [library, setLibrary] = useState(() => loadLibrary())
  const [expenses, setExpenses] = useState(() => loadExpenses())
  const [prayers, setPrayers] = useState(() => loadPrayers())
  const [user, setUser] = useState(stored?.user || null)
  const [token, setToken] = useState(stored?.token || null)
  const [authReady, setAuthReady] = useState(!stored?.token)
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [pageSaveStatuses, setPageSaveStatuses] = useState({})
  const [padSaveStatuses, setPadSaveStatuses] = useState({})
  const [pageRefreshStatuses, setPageRefreshStatuses] = useState({})
  const [padRefreshStatuses, setPadRefreshStatuses] = useState({})
  const [pageId, setPageId] = useState(null)
  const [focusPadId, setFocusPadId] = useState(null)
  const [homeTab, setHomeTab] = useState('pages')
  const [returnTab, setReturnTab] = useState('pages')
  const [libraryReturn, setLibraryReturn] = useState(null)
  const [libraryFocus, setLibraryFocus] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [draggingPageId, setDraggingPageId] = useState(null)
  const [dragOverPageId, setDragOverPageId] = useState(null)
  const skipNextPagesSync = useRef(false)
  const skipNextHabitsSync = useRef(false)
  const skipNextLibrarySync = useRef(false)
  const skipNextExpensesSync = useRef(false)
  const skipNextPrayersSync = useRef(false)
  const pagesSyncTimer = useRef(null)
  const habitsSyncTimer = useRef(null)
  const librarySyncTimer = useRef(null)
  const expensesSyncTimer = useRef(null)
  const prayersSyncTimer = useRef(null)
  const saveNoticeTimer = useRef(null)
  const pageDragRef = useRef(null)
  const pageDragOverRef = useRef(null)

  useEffect(() => {
    savePages(pages)
  }, [pages])

  useEffect(() => {
    saveHabits(habits)
  }, [habits])

  useEffect(() => {
    saveLibrary(library)
  }, [library])

  useEffect(() => {
    saveExpenses(expenses)
  }, [expenses])

  useEffect(() => {
    savePrayers(prayers)
  }, [prayers])

  useEffect(() => scheduleTodoReminders(pages), [pages])

  useEffect(() => {
    if (!token) {
      setAuthReady(true)
      return undefined
    }

    let cancelled = false
    setAuthReady(false)
    fetchBootstrap(token)
      .then((data) => {
        if (cancelled) return
        const remotePages = (data.pages || []).map(normalizeRemotePage)
        const localPages = loadPages()
        const localHabits = loadHabits()
        const localLibrary = loadLibrary()
        const localExpenses = loadExpenses()
        const localPrayers = loadPrayers()
        const remoteHabits = data.habits || {}
        const remoteLibrary = data.library || {}
        const remoteExpenses = normalizeExpenses(data.expenses || {})
        const remotePrayers = normalizePrayers(data.prayers || {})
        const remoteHasHabits =
          remoteHabits.bible ||
          (remoteHabits.books || []).length > 0 ||
          Object.keys(remoteHabits.checkIns || {}).length > 0
        const remoteHasLibrary = Array.isArray(remoteLibrary.ebooks) && remoteLibrary.ebooks.length > 0
        const remoteHasExpenses = (remoteExpenses.entries || []).length > 0
        const remoteHasPrayers = (remotePrayers.prayers || []).length > 0

        skipNextPagesSync.current = Boolean(remotePages.length)
        skipNextHabitsSync.current = remoteHasHabits
        skipNextLibrarySync.current = remoteHasLibrary
        skipNextExpensesSync.current = remoteHasExpenses
        skipNextPrayersSync.current = remoteHasPrayers
        setPages(remotePages.length ? remotePages : localPages)
        setHabits({
          ...(remoteHasHabits ? remoteHabits : localHabits),
          aiKey: localHabits.aiKey || remoteHabits.aiKey || '',
        })
        setLibrary(remoteHasLibrary ? remoteLibrary : localLibrary)
        setExpenses(remoteHasExpenses ? remoteExpenses : localExpenses)
        setPrayers(remoteHasPrayers ? remotePrayers : localPrayers)
        setUser(data.user)
        storeAuth(token, data.user)
        setAuthError('')
      })
      .catch((error) => {
        if (cancelled) return
        setAuthError(error.message || 'Could not load account data')
        if (/unauthorized/i.test(error.message || '')) {
          clearAuth()
          setToken(null)
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true)
      })

    return () => {
      cancelled = true
    }
  }, [token])

  useEffect(() => {
    if (!token || !authReady) return undefined
    if (skipNextPagesSync.current) {
      skipNextPagesSync.current = false
      return undefined
    }
    clearTimeout(pagesSyncTimer.current)
    pagesSyncTimer.current = setTimeout(() => {
      syncPages(token, pages).catch((error) => setAuthError(error.message || 'Page sync failed'))
    }, 600)
    return () => clearTimeout(pagesSyncTimer.current)
  }, [pages, token, authReady])

  useEffect(() => {
    if (!token || !authReady) return undefined
    if (skipNextHabitsSync.current) {
      skipNextHabitsSync.current = false
      return undefined
    }
    clearTimeout(habitsSyncTimer.current)
    habitsSyncTimer.current = setTimeout(() => {
      syncHabits(token, habits).catch((error) => setAuthError(error.message || 'Habits sync failed'))
    }, 600)
    return () => clearTimeout(habitsSyncTimer.current)
  }, [habits, token, authReady])

  useEffect(() => {
    if (!token || !authReady) return undefined
    if (skipNextLibrarySync.current) {
      skipNextLibrarySync.current = false
      return undefined
    }
    clearTimeout(librarySyncTimer.current)
    librarySyncTimer.current = setTimeout(() => {
      syncLibrary(token, library).catch((error) => setAuthError(error.message || 'Library sync failed'))
    }, 600)
    return () => clearTimeout(librarySyncTimer.current)
  }, [library, token, authReady])

  useEffect(() => {
    if (!token || !authReady) return undefined
    if (skipNextExpensesSync.current) {
      skipNextExpensesSync.current = false
      return undefined
    }
    clearTimeout(expensesSyncTimer.current)
    expensesSyncTimer.current = setTimeout(() => {
      syncExpenses(token, expenses).catch((error) => setAuthError(error.message || 'Expenses sync failed'))
    }, 600)
    return () => clearTimeout(expensesSyncTimer.current)
  }, [expenses, token, authReady])

  useEffect(() => {
    if (!token || !authReady) return undefined
    if (skipNextPrayersSync.current) {
      skipNextPrayersSync.current = false
      return undefined
    }
    clearTimeout(prayersSyncTimer.current)
    prayersSyncTimer.current = setTimeout(() => {
      syncPrayers(token, prayers).catch((error) => setAuthError(error.message || 'Prayers sync failed'))
    }, 600)
    return () => clearTimeout(prayersSyncTimer.current)
  }, [prayers, token, authReady])

  const activePage = useMemo(
    () => pages.find((page) => page.id === pageId) || null,
    [pages, pageId],
  )

  const todoPages = useMemo(
    () =>
      pages
        .map((page) => {
          const totalCount = (page.todos || []).length
          const doneCount = (page.todos || []).filter((todo) => todo.done).length
          const openCount = totalCount - doneCount
          const percentComplete = totalCount ? Math.round((doneCount / totalCount) * 100) : 0
          return {
            ...page,
            openCount,
            doneCount,
            totalCount,
            percentComplete,
          }
        })
        .filter((page) => page.totalCount > 0 || page.todoDescription),
    [pages],
  )

  function setTimedStatus(setter, id, value) {
    setter((current) => ({ ...current, [id]: value }))
    if (value === 'saved' || value === 'refreshed') {
      clearTimeout(saveNoticeTimer.current)
      saveNoticeTimer.current = setTimeout(() => {
        setter((current) => ({ ...current, [id]: 'idle' }))
      }, 2200)
    }
  }

  function isMissingRouteError(error) {
    return /not found|failed \(404\)/i.test(error?.message || '')
  }

  async function savePageNow(page) {
    if (!token || !authReady || !page?.id) return
    if (pageSaveStatuses[page.id] === 'saving') return
    clearTimeout(pagesSyncTimer.current)
    // Prefer the freshest page from state.
    const latest = pages.find((item) => item.id === page.id) || page
    savePages(pages)
    setTimedStatus(setPageSaveStatuses, page.id, 'saving')
    setAuthError('')
    try {
      try {
        await syncPage(token, latest)
      } catch (error) {
        // Older API builds lack single-page routes; fall back to full pages sync.
        if (!isMissingRouteError(error)) throw error
        await syncPages(token, pages)
      }
      setTimedStatus(setPageSaveStatuses, page.id, 'saved')
    } catch (error) {
      setTimedStatus(setPageSaveStatuses, page.id, 'error')
      setAuthError(error.message || 'Page save failed')
    }
  }

  async function savePadNow(page, pad) {
    if (!token || !authReady || !page?.id || !pad?.id) return
    if (padSaveStatuses[pad.id] === 'saving') return
    clearTimeout(pagesSyncTimer.current)
    const latestPage = pages.find((item) => item.id === page.id) || page
    const latestPad = (latestPage.pads || []).find((item) => item.id === pad.id) || pad
    savePages(pages)
    setTimedStatus(setPadSaveStatuses, pad.id, 'saving')
    setAuthError('')
    try {
      try {
        await syncPad(token, latestPage.id, latestPad)
      } catch (error) {
        if (!isMissingRouteError(error)) throw error
        try {
          await syncPage(token, latestPage)
        } catch (pageError) {
          if (!isMissingRouteError(pageError)) throw pageError
          await syncPages(token, pages)
        }
      }
      setTimedStatus(setPadSaveStatuses, pad.id, 'saved')
    } catch (error) {
      setTimedStatus(setPadSaveStatuses, pad.id, 'error')
      setAuthError(error.message || 'Pad save failed')
    }
  }

  async function refreshPageNow(page) {
    if (!token || !authReady || !page?.id) return
    if (pageRefreshStatuses[page.id] === 'refreshing') return
    setTimedStatus(setPageRefreshStatuses, page.id, 'refreshing')
    setAuthError('')
    try {
      let remote
      try {
        const data = await fetchPage(token, page.id)
        remote = normalizeRemotePage(data.page || data)
      } catch (error) {
        if (!isMissingRouteError(error)) throw error
        const data = await fetchBootstrap(token)
        const match = (data.pages || []).find((item) => item.id === page.id)
        if (!match) throw new Error('Page not found on server')
        remote = normalizeRemotePage(match)
      }
      skipNextPagesSync.current = true
      setPages((current) => {
        const exists = current.some((item) => item.id === remote.id)
        return exists
          ? current.map((item) => (item.id === remote.id ? remote : item))
          : [remote, ...current]
      })
      setTimedStatus(setPageRefreshStatuses, page.id, 'refreshed')
    } catch (error) {
      setTimedStatus(setPageRefreshStatuses, page.id, 'error')
      setAuthError(error.message || 'Page refresh failed')
    }
  }

  async function sharePageByEmail(page, email) {
    if (!token || !authReady || !page?.id) {
      throw new Error('Sign in to share pages.')
    }
    const cleaned = String(email || '').trim().toLowerCase()
    if (!cleaned) throw new Error('Enter an email address.')
    const latest = pages.find((item) => item.id === page.id) || page
    let data
    try {
      data = await addPageShare(token, latest.id, cleaned)
    } catch (error) {
      if (!isMissingRouteError(error)) throw error
      await syncPage(token, latest)
      data = await addPageShare(token, latest.id, cleaned)
    }
    const remote = normalizeRemotePage(data.page || data)
    skipNextPagesSync.current = true
    setPages((current) => current.map((item) => (item.id === remote.id ? remote : item)))
    return remote
  }

  async function unsharePageByEmail(page, email) {
    if (!token || !authReady || !page?.id) {
      throw new Error('Sign in to manage shares.')
    }
    const data = await removePageShare(token, page.id, email)
    const remote = normalizeRemotePage(data.page || data)
    skipNextPagesSync.current = true
    setPages((current) => current.map((item) => (item.id === remote.id ? remote : item)))
    return remote
  }

  async function refreshPadNow(page, pad) {
    if (!token || !authReady || !page?.id || !pad?.id) return
    if (padRefreshStatuses[pad.id] === 'refreshing') return
    setTimedStatus(setPadRefreshStatuses, pad.id, 'refreshing')
    setAuthError('')
    try {
      let remotePad
      try {
        const data = await fetchPad(token, page.id, pad.id)
        remotePad = normalizePad(data.pad)
      } catch (error) {
        if (!isMissingRouteError(error)) throw error
        const data = await fetchPage(token, page.id).catch(async (pageError) => {
          if (!isMissingRouteError(pageError)) throw pageError
          return fetchBootstrap(token)
        })
        const remotePage = normalizeRemotePage(data.page || (data.pages || []).find((item) => item.id === page.id))
        remotePad = normalizePad((remotePage.pads || []).find((item) => item.id === pad.id))
      }
      if (!remotePad?.id) throw new Error('Pad missing from server')
      skipNextPagesSync.current = true
      setPages((current) =>
        current.map((item) => {
          if (item.id !== page.id) return item
          const nextPads = Array.isArray(item.pads) ? [...item.pads] : []
          const index = nextPads.findIndex((entry) => entry.id === remotePad.id)
          if (index >= 0) nextPads[index] = remotePad
          else nextPads.push(remotePad)
          return normalizePage({ ...item, pads: nextPads, updatedAt: new Date().toISOString() })
        }),
      )
      setTimedStatus(setPadRefreshStatuses, pad.id, 'refreshed')
    } catch (error) {
      setTimedStatus(setPadRefreshStatuses, pad.id, 'error')
      setAuthError(error.message || 'Pad refresh failed')
    }
  }

  async function applyAuth(data) {
    storeAuth(data.token, data.user)
    setUser(data.user)
    setToken(data.token)
  }

  async function handleSignUp(values) {
    setAuthError('')
    setAuthNotice('')
    try {
      const data = await signUp(values)
      await applyAuth(data)
    } catch (error) {
      setAuthError(error.message || 'Sign-up failed')
    }
  }

  async function handleSignIn(values) {
    setAuthError('')
    setAuthNotice('')
    try {
      const data = await signIn(values)
      await applyAuth(data)
    } catch (error) {
      setAuthError(error.message || 'Sign-in failed')
    }
  }

  async function handleForgotPassword(values) {
    setAuthError('')
    setAuthNotice('')
    try {
      const data = await forgotPassword(values)
      if (data.resetUrl) {
        setAuthNotice(`${data.message} Open reset link: ${data.resetUrl}`)
      } else {
        setAuthNotice(data.message || 'Check your email for a reset link.')
      }
    } catch (error) {
      setAuthError(error.message || 'Could not start password reset')
    }
  }

  async function handleResetPassword(values) {
    setAuthError('')
    setAuthNotice('')
    try {
      const data = await resetPassword(values)
      await applyAuth(data)
      setAuthNotice('Password updated. You are signed in.')
    } catch (error) {
      setAuthError(error.message || 'Could not reset password')
    }
  }

  function handleSignOut() {
    clearAuth()
    setToken(null)
    setUser(null)
    setPageId(null)
    setFocusPadId(null)
    setHomeTab('pages')
    setPages([createPage('First page')])
    setHabits(loadHabits())
    setLibrary(loadLibrary())
    setExpenses(loadExpenses())
    setPrayers(loadPrayers())
    setAuthError('')
    setAuthNotice('')
    setAuthReady(true)
  }

  const isAuthenticated = Boolean(user && token)

  function upsertPage(next) {
    setPages((current) => current.map((page) => (page.id === next.id ? next : page)))
  }

  function startPage() {
    const page = createPage(`Page ${pages.length + 1}`)
    setPages((current) => [page, ...current])
    setReturnTab(homeTab)
    setLibraryReturn(null)
    setFocusPadId(null)
    setPageId(page.id)
  }

  function openPage(id, padId = null) {
    setReturnTab(homeTab)
    setLibraryReturn(null)
    setFocusPadId(padId)
    setPageId(id)
  }

  function jumpToPage(id) {
    if (!id) return
    setHomeTab('pages')
    setLibraryReturn(null)
    requestAnimationFrame(() => {
      const node = document.querySelector(`[data-page-id="${id}"]`)
      node?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  function goBackFromPage() {
    const tab = returnTab || 'pages'
    setPageId(null)
    setFocusPadId(null)
    setHomeTab(tab)
  }

  function openLibraryContent(ref) {
    if (!ref) return
    const fromPageId = pageId
    const fromPadId = focusPadId
    if (ref.kind === 'bible') {
      setLibraryFocus({
        section: 'bibles',
        version: ref.version,
        bookSlug: ref.bookSlug,
        chapter: Number(ref.chapter),
      })
    } else if (ref.kind === 'ebook') {
      setLibraryFocus({
        section: 'ebooks',
        ebookId: ref.ebookId,
        chapterId: ref.chapterId,
      })
    }
    setLibraryReturn(fromPageId ? { pageId: fromPageId, padId: fromPadId } : null)
    setPageId(null)
    setFocusPadId(null)
    setHomeTab('library')
  }

  function goBackFromLibrary() {
    if (!libraryReturn?.pageId) {
      setLibraryReturn(null)
      setHomeTab('pages')
      return
    }
    const { pageId: nextPageId, padId } = libraryReturn
    setLibraryReturn(null)
    setReturnTab('library')
    setFocusPadId(padId || null)
    setPageId(nextPageId)
  }

  function requestRemovePage(page) {
    setPendingDelete({
      kind: 'page',
      id: page.id,
      title: page.title || 'Untitled',
    })
  }

  function requestRemoveTodo(pageId, todo) {
    setPendingDelete({
      kind: 'todo',
      pageId,
      todoId: todo.id,
      title: todo.text || 'Untitled to-do',
    })
  }

  function confirmPendingDelete() {
    if (!pendingDelete) return
    const target = pendingDelete
    setPendingDelete(null)

    if (target.kind === 'todo') {
      setPages((current) =>
        current.map((page) =>
          page.id === target.pageId
            ? {
                ...page,
                todos: (page.todos || []).filter((todo) => todo.id !== target.todoId),
                updatedAt: new Date().toISOString(),
              }
            : page,
        ),
      )
      return
    }

    setPages((current) => {
      const next = current.filter((page) => page.id !== target.id)
      return next.length ? next : [createPage('First page')]
    })
    if (pageId === target.id) {
      setPageId(null)
      setFocusPadId(null)
    }
  }

  function cancelPendingDelete() {
    setPendingDelete(null)
  }

  function movePage(id, direction) {
    setPages((current) => {
      const index = current.findIndex((page) => page.id === id)
      const nextIndex = index + direction
      if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return current
      const next = [...current]
      const [item] = next.splice(index, 1)
      next.splice(nextIndex, 0, item)
      return next
    })
  }

  function reorderPages(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return
    setPages((current) => {
      const fromIndex = current.findIndex((page) => page.id === fromId)
      const toIndex = current.findIndex((page) => page.id === toId)
      if (fromIndex < 0 || toIndex < 0) return current
      const next = [...current]
      const [item] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, item)
      return next
    })
  }

  function beginPageDrag(event, pageId) {
    event.preventDefault()
    event.stopPropagation()
    pageDragRef.current = { id: pageId }
    pageDragOverRef.current = pageId
    setDraggingPageId(pageId)
    setDragOverPageId(pageId)

    function onMove(moveEvent) {
      const el = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)
      const item = el?.closest?.('[data-page-id]')
      if (!item?.dataset.pageId) return
      pageDragOverRef.current = item.dataset.pageId
      setDragOverPageId(item.dataset.pageId)
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      const fromId = pageDragRef.current?.id
      const toId = pageDragOverRef.current
      pageDragRef.current = null
      pageDragOverRef.current = null
      setDraggingPageId(null)
      setDragOverPageId(null)
      reorderPages(fromId, toId)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  if (!isAuthenticated) {
    return (
      <div className="shell home auth-gate">
        <header className="hero">
          <p className="brand">Inkline</p>
          <h1>Sign in to continue.</h1>
          <p className="sub">
            Pages, sketches, to-dos, streaks, and the library unlock after you create an account or sign in.
          </p>
          <AuthBar
            user={null}
            authReady={authReady}
            authError={authError}
            authNotice={authNotice}
            onSignUp={handleSignUp}
            onSignIn={handleSignIn}
            onForgotPassword={handleForgotPassword}
            onResetPassword={handleResetPassword}
            onSignOut={handleSignOut}
          />
        </header>
      </div>
    )
  }

  if (!authReady) {
    return (
      <div className="shell home auth-gate">
        <header className="hero">
          <p className="brand">Inkline</p>
          <h1>Loading your workspace…</h1>
          <p className="sub">Syncing pages, streaks, and library from the API.</p>
        </header>
      </div>
    )
  }

  if (activePage) {
    return (
      <div className="shell">
        <PageTimeline
          page={activePage}
          focusPadId={focusPadId}
          expenses={expenses}
          backLabel={HOME_TAB_LABELS[returnTab] || 'Pages'}
          onBack={goBackFromPage}
          onChange={upsertPage}
          onOpenLibrary={openLibraryContent}
          canSync={Boolean(token)}
          pageSaveStatus={pageSaveStatuses[activePage.id] || 'idle'}
          pageRefreshStatus={pageRefreshStatuses[activePage.id] || 'idle'}
          onSavePage={() => savePageNow(activePage)}
          onRefreshPage={() => refreshPageNow(activePage)}
          padSaveStatuses={padSaveStatuses}
          padRefreshStatuses={padRefreshStatuses}
          onSavePad={(pad) => savePadNow(activePage, pad)}
          onRefreshPad={(pad) => refreshPadNow(activePage, pad)}
          onAddShare={(email) => sharePageByEmail(activePage, email)}
          onRemoveShare={(email) => unsharePageByEmail(activePage, email)}
        />
      </div>
    )
  }

  return (
    <div className="shell home">
      <header className="hero">
        <p className="brand">Inkline</p>
        <h1>Write with the pen first.</h1>
        <p className="sub">
          Each page is a timeline of sketch pads. Ink, doodle, and keep going — typing stays out of the way.
        </p>
        <AuthBar
          user={user}
          authReady={authReady}
          authError={authError}
          authNotice={authNotice}
          onSignUp={handleSignUp}
          onSignIn={handleSignIn}
          onForgotPassword={handleForgotPassword}
          onResetPassword={handleResetPassword}
          onSignOut={handleSignOut}
        />
        <div className="hero-actions">
          <button type="button" className="primary" onClick={startPage}>
            New page
          </button>
          <InstallAppButton />
        </div>
      </header>

      <div className="home-nav">
        {homeTab !== 'pages' ? (
          <BackButton
            onClick={() => {
              setLibraryReturn(null)
              setHomeTab('pages')
            }}
          >
            Pages
          </BackButton>
        ) : null}
        <div className="home-tabs" role="tablist" aria-label="Home views">
        <button
          type="button"
          role="tab"
          aria-selected={homeTab === 'pages'}
          className={homeTab === 'pages' ? 'on' : ''}
          onClick={() => {
            setLibraryReturn(null)
            setHomeTab('pages')
          }}
        >
          Pages
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={homeTab === 'todos'}
          className={homeTab === 'todos' ? 'on' : ''}
          onClick={() => setHomeTab('todos')}
        >
          To-dos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={homeTab === 'streaks'}
          className={homeTab === 'streaks' ? 'on' : ''}
          onClick={() => setHomeTab('streaks')}
        >
          Streaks
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={homeTab === 'library'}
          className={homeTab === 'library' ? 'on' : ''}
          onClick={() => setHomeTab('library')}
        >
          Library
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={homeTab === 'money'}
          className={homeTab === 'money' ? 'on' : ''}
          onClick={() => setHomeTab('money')}
        >
          Money
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={homeTab === 'prayers'}
          className={homeTab === 'prayers' ? 'on' : ''}
          onClick={() => setHomeTab('prayers')}
        >
          Prayers
        </button>
        </div>
        {homeTab === 'pages' && pages.length > 1 ? (
          <JumpListDropdown
            className="page-jump"
            triggerLabel="Jump to page…"
            menuTitle="Pages · rearrange"
            items={pages.map((page) => ({
              id: page.id,
              title: page.title || 'Untitled',
            }))}
            onJump={jumpToPage}
            onMove={movePage}
          />
        ) : null}
      </div>

      {homeTab === 'pages' ? (
        <section className="page-list" aria-label="Pages">
          {pages.map((page, index) => {
            const pads = Array.isArray(page.pads) ? page.pads : []
            const preview = [...pads].reverse().find((pad) => pad?.preview)?.preview
            const openTodos = (page.todos || []).filter((todo) => !todo.done).length
            const money = pageMoneyTotals(expenses, page.id)
            return (
              <article
                key={page.id}
                data-page-id={page.id}
                className={`page-card ${draggingPageId === page.id ? 'is-dragging' : ''} ${
                  dragOverPageId === page.id && draggingPageId !== page.id ? 'is-drop-target' : ''
                }`}
              >
                <button
                  type="button"
                  className="page-move"
                  aria-label="Drag to reorder page"
                  title="Drag to reorder"
                  onPointerDown={(event) => beginPageDrag(event, page.id)}
                >
                  <span aria-hidden="true" />
                  <span aria-hidden="true" />
                  <span aria-hidden="true" />
                </button>
                <button type="button" className="page-card-main" onClick={() => openPage(page.id)}>
                  <div className="thumb" style={preview ? { backgroundImage: `url(${preview})` } : undefined} />
                  <div className="copy">
                    <strong>{page.title || 'Untitled'}</strong>
                    <span>
                      {pads.length} pad{pads.length === 1 ? '' : 's'}
                      {openTodos ? ` · ${openTodos} open to-do${openTodos === 1 ? '' : 's'}` : ''} ·{' '}
                      {new Date(page.updatedAt || Date.now()).toLocaleDateString()}
                    </span>
                    <span className="page-money-line">
                      In {formatMoney(money.inflow, money.currency)} · Out{' '}
                      {formatMoney(money.outflow, money.currency)}
                    </span>
                    {page.sharedWithMe ? (
                      <span className="page-shared-badge">
                        Shared by {page.ownerEmail || 'another user'}
                      </span>
                    ) : (page.sharedEmails || []).length > 0 ? (
                      <span className="page-shared-badge">
                        Shared with {page.sharedEmails.length}{' '}
                        {page.sharedEmails.length === 1 ? 'person' : 'people'}
                      </span>
                    ) : null}
                  </div>
                </button>
                <div className="page-card-actions">
                  <button
                    type="button"
                    className="ghost"
                    aria-label="Move page up"
                    disabled={index === 0}
                    onClick={() => movePage(page.id, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="ghost"
                    aria-label="Move page down"
                    disabled={index === pages.length - 1}
                    onClick={() => movePage(page.id, 1)}
                  >
                    ↓
                  </button>
                  <button type="button" className="delete" onClick={() => requestRemovePage(page)}>
                    Delete
                  </button>
                </div>
              </article>
            )
          })}
        </section>
      ) : null}

      {homeTab === 'todos' ? (
        <section className="home-todos" aria-label="Todo lists">
          {todoPages.length === 0 ? (
            <p className="empty-todos">No to-do lists yet. Open a page and add a few next steps.</p>
          ) : (
            todoPages.map((page) => (
              <article key={page.id} className="home-todo-card">
                <header className="home-todo-header">
                  <div>
                    <h2>{page.title || 'Untitled'}</h2>
                    {page.todoDescription ? <p>{page.todoDescription}</p> : null}
                    {page.totalCount ? (
                      <div className="todo-progress home-todo-progress" aria-label={`${page.percentComplete}% complete`}>
                        <div className="progress-track" aria-hidden="true">
                          <span style={{ width: `${page.percentComplete}%` }} />
                        </div>
                        <span>
                          {page.percentComplete}% · {page.doneCount}/{page.totalCount} done
                        </span>
                      </div>
                    ) : null}
                  </div>
                  <button type="button" className="primary" onClick={() => openPage(page.id)}>
                    Open page
                  </button>
                </header>
                <ul className="home-todo-list">
                  {(page.todos || []).map((todo, todoIndex) => {
                    const pagePads = Array.isArray(page.pads) ? page.pads : []
                    const padIndex = pagePads.findIndex((pad) => pad?.id === todo.padId)
                    const pad = padIndex >= 0 ? pagePads[padIndex] : null
                    const todoCount = (page.todos || []).length
                    return (
                      <li key={todo.id} className={todo.done ? 'is-done' : ''}>
                        <span className={`home-todo-mark ${todo.done ? 'on' : ''}`} aria-hidden="true" />
                        <div className="home-todo-row">
                          <div>
                            <strong>
                              <span className="todo-priority">P{todoIndex + 1}</span>{' '}
                              {todo.text || 'Untitled to-do'}
                            </strong>
                            {todo.reminderAt ? (
                              <span
                                className={`home-todo-reminder ${
                                  !todo.done && new Date(todo.reminderAt).getTime() <= Date.now()
                                    ? 'is-due'
                                    : ''
                                }`}
                              >
                                Reminder · {formatReminder(todo.reminderAt)}
                              </span>
                            ) : null}
                            {pad ? (
                              <button
                                type="button"
                                className="ghost home-todo-pad"
                                onClick={() => openPage(page.id, pad.id)}
                              >
                                {padLabel(pad, padIndex)}
                              </button>
                            ) : null}
                          </div>
                          <div className="home-todo-actions">
                            <button
                              type="button"
                              className="ghost"
                              aria-label="Raise priority"
                              disabled={todoIndex === 0}
                              onClick={() => {
                                setPages((current) =>
                                  current.map((item) => {
                                    if (item.id !== page.id) return item
                                    const todos = [...(item.todos || [])]
                                    if (todoIndex <= 0) return item
                                    const [moved] = todos.splice(todoIndex, 1)
                                    todos.splice(todoIndex - 1, 0, moved)
                                    return { ...item, todos, updatedAt: new Date().toISOString() }
                                  }),
                                )
                              }}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              className="ghost"
                              aria-label="Lower priority"
                              disabled={todoIndex >= todoCount - 1}
                              onClick={() => {
                                setPages((current) =>
                                  current.map((item) => {
                                    if (item.id !== page.id) return item
                                    const todos = [...(item.todos || [])]
                                    if (todoIndex >= todos.length - 1) return item
                                    const [moved] = todos.splice(todoIndex, 1)
                                    todos.splice(todoIndex + 1, 0, moved)
                                    return { ...item, todos, updatedAt: new Date().toISOString() }
                                  }),
                                )
                              }}
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              className="delete home-todo-delete"
                              onClick={() => requestRemoveTodo(page.id, todo)}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </article>
            ))
          )}
        </section>
      ) : null}

      {homeTab === 'streaks' ? (
        <HabitsHub habits={habits} pages={pages} onChange={setHabits} onOpenPad={openPage} />
      ) : null}

      {homeTab === 'library' ? (
        <LibraryHub
          key={JSON.stringify(libraryFocus || { section: 'bibles' })}
          pages={pages}
          library={library}
          onLibraryChange={setLibrary}
          initialFocus={libraryFocus}
          onPagesChange={setPages}
          onOpenSketch={openPage}
          onBack={libraryReturn ? goBackFromLibrary : null}
          backLabel="Page"
        />
      ) : null}

      {homeTab === 'money' ? (
        <ExpensesHub expenses={expenses} pages={pages} onChange={setExpenses} />
      ) : null}

      {homeTab === 'prayers' ? (
        <PrayersHub
          prayers={prayers}
          pages={pages}
          onChange={setPrayers}
          onPagesChange={setPages}
          onOpenPad={openPage}
        />
      ) : null}

      {pendingDelete ? (
        <div
          className="confirm-backdrop"
          role="presentation"
          onClick={cancelPendingDelete}
          onKeyDown={(event) => {
            if (event.key === 'Escape') cancelPendingDelete()
          }}
        >
          <div
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-confirm-title"
            aria-describedby="delete-confirm-desc"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="delete-confirm-title">
              {pendingDelete.kind === 'todo' ? 'Delete to-do?' : 'Delete page?'}
            </h2>
            <p id="delete-confirm-desc">
              {pendingDelete.kind === 'todo'
                ? `“${pendingDelete.title}” will be removed. This can’t be undone.`
                : `“${pendingDelete.title}” and its pads will be removed. This can’t be undone.`}
            </p>
            <div className="confirm-actions">
              <button type="button" className="ghost" onClick={cancelPendingDelete}>
                Cancel
              </button>
              <button type="button" className="confirm-danger" onClick={confirmPendingDelete}>
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
