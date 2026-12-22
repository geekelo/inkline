import { useEffect, useMemo, useRef, useState } from 'react'
import BackButton from './BackButton'
import JumpListDropdown, { JumpListRows } from './JumpListDropdown'
import SketchPad from './SketchPad'
import SyncActionButton from './SyncActionButton'
import TodoList from './TodoList'
import { formatMoney, pageMoneyTotals } from '../lib/expenses'
import { createPad, padLabel } from '../lib/storage'

export default function PageTimeline({
  page,
  onChange,
  onBack,
  backLabel = 'Pages',
  focusPadId = null,
  onOpenLibrary,
  expenses = null,
  canSync = false,
  pageSaveStatus = 'idle',
  pageRefreshStatus = 'idle',
  onSavePage = null,
  onRefreshPage = null,
  padSaveStatuses = {},
  padRefreshStatuses = {},
  onSavePad = null,
  onRefreshPad = null,
  onAddShare = null,
  onRemoveShare = null,
}) {
  const money = useMemo(() => pageMoneyTotals(expenses, page.id), [expenses, page.id])
  const pads = Array.isArray(page?.pads) ? page.pads.filter(Boolean) : []
  const todos = Array.isArray(page?.todos) ? page.todos.filter(Boolean) : []
  const sharedEmails = Array.isArray(page?.sharedEmails) ? page.sharedEmails : []
  const endRef = useRef(null)
  const dragRef = useRef(null)
  const dragOverRef = useRef(null)
  const [dragOverId, setDragOverId] = useState(null)
  const [draggingId, setDraggingId] = useState(null)
  const [padMenuOpen, setPadMenuOpen] = useState(false)
  const [collaborateOpen, setCollaborateOpen] = useState(false)
  const [shareEmail, setShareEmail] = useState('')
  const [shareBusy, setShareBusy] = useState(false)
  const [shareError, setShareError] = useState('')

  useEffect(() => {
    if (focusPadId) return
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [pads.length, focusPadId])

  useEffect(() => {
    if (!focusPadId) return
    const node = document.querySelector(`[data-pad-id="${focusPadId}"]`)
    node?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [focusPadId, page.id])

  function updatePad(nextPad) {
    onChange({
      ...page,
      updatedAt: new Date().toISOString(),
      pads: pads.map((pad) => (pad.id === nextPad.id ? nextPad : pad)),
    })
  }

  function addPad() {
    onChange({
      ...page,
      updatedAt: new Date().toISOString(),
      pads: [...pads, createPad()],
    })
  }

  function deletePad(pad) {
    if (!pad?.id) return
    const nextPads = pads.filter((item) => item.id !== pad.id)
    const nextTodos = todos.map((todo) =>
      todo.padId === pad.id ? { ...todo, padId: null } : todo,
    )
    onChange({
      ...page,
      pads: nextPads.length ? nextPads : [createPad()],
      todos: nextTodos,
      updatedAt: new Date().toISOString(),
    })
  }

  function rename(title) {
    onChange({ ...page, title, updatedAt: new Date().toISOString() })
  }

  function updateTodos(todos) {
    onChange({ ...page, todos, updatedAt: new Date().toISOString() })
  }

  function updateTodoDescription(todoDescription) {
    onChange({ ...page, todoDescription, updatedAt: new Date().toISOString() })
  }

  function reorderPads(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return
    const fromIndex = pads.findIndex((pad) => pad.id === fromId)
    const toIndex = pads.findIndex((pad) => pad.id === toId)
    if (fromIndex < 0 || toIndex < 0) return
    const next = [...pads]
    const [item] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, item)
    onChange({ ...page, pads: next, updatedAt: new Date().toISOString() })
  }

  function movePad(id, direction) {
    const index = pads.findIndex((pad) => pad.id === id)
    const nextIndex = index + direction
    if (index < 0 || nextIndex < 0 || nextIndex >= pads.length) return
    reorderPads(id, pads[nextIndex].id)
  }

  function beginPadDrag(event, padId) {
    event.preventDefault()
    event.stopPropagation()
    dragRef.current = { id: padId }
    dragOverRef.current = padId
    setDraggingId(padId)
    setDragOverId(padId)

    function onMove(moveEvent) {
      const el = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)
      const item = el?.closest?.('[data-pad-id]')
      if (!item?.dataset.padId) return
      dragOverRef.current = item.dataset.padId
      setDragOverId(item.dataset.padId)
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      const fromId = dragRef.current?.id
      const toId = dragOverRef.current
      dragRef.current = null
      dragOverRef.current = null
      setDraggingId(null)
      setDragOverId(null)
      reorderPads(fromId, toId)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  function openPad(padId) {
    const node = document.querySelector(`[data-pad-id="${padId}"]`)
    node?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function jumpToPad(padId) {
    setPadMenuOpen(false)
    if (padId) openPad(padId)
  }

  async function handleAddShare(event) {
    event.preventDefault()
    if (!onAddShare || shareBusy) return
    const trimmed = shareEmail.trim().toLowerCase()
    if (!trimmed) return
    setShareBusy(true)
    setShareError('')
    try {
      await onAddShare(trimmed)
      setShareEmail('')
    } catch (error) {
      setShareError(error.message || 'Could not share page')
    } finally {
      setShareBusy(false)
    }
  }

  async function handleRemoveShare(email) {
    if (!onRemoveShare || shareBusy) return
    setShareBusy(true)
    setShareError('')
    try {
      await onRemoveShare(email)
    } catch (error) {
      setShareError(error.message || 'Could not remove email')
    } finally {
      setShareBusy(false)
    }
  }

  return (
    <section className="timeline-view">
      <div className="nav-back-bar">
        <BackButton onClick={onBack}>{backLabel}</BackButton>
        {canSync ? (
          <div className="sync-action-group">
            {onSavePage ? (
              <SyncActionButton
                kind="save"
                idleLabel="Save page"
                status={pageSaveStatus}
                onClick={onSavePage}
              />
            ) : null}
            {onRefreshPage ? (
              <SyncActionButton
                kind="refresh"
                idleLabel="Refresh page"
                status={pageRefreshStatus}
                onClick={onRefreshPage}
              />
            ) : null}
            {onAddShare ? (
              <button
                type="button"
                className={`ghost collaborate-button ${collaborateOpen ? 'is-open' : ''}`}
                aria-expanded={collaborateOpen}
                onClick={() => setCollaborateOpen((open) => !open)}
              >
                Collaborate{sharedEmails.length ? ` · ${sharedEmails.length}` : ''}
              </button>
            ) : null}
          </div>
        ) : null}
        {pads.length > 1 ? (
          <JumpListDropdown
            className="pad-jump"
            triggerLabel="Jump to pad…"
            menuTitle="Pads · rearrange"
            items={pads.map((pad, index) => ({
              id: pad.id,
              title: padLabel(pad, index),
            }))}
            onJump={jumpToPad}
            onMove={movePad}
          />
        ) : null}
      </div>
      <header className="timeline-header">
        <input
          className="page-title"
          value={page.title}
          onChange={(event) => rename(event.target.value)}
          aria-label="Page title"
        />
        <p className="lede">A timeline of ink. Draw, type, rearrange, and keep going.</p>
        <div className="page-money-summary" aria-label="Page money totals">
          <span className="in">
            In {formatMoney(money.inflow, money.currency)}
          </span>
          <span className="out">
            Out {formatMoney(money.outflow, money.currency)}
          </span>
          <span className="net">Net {formatMoney(money.net, money.currency)}</span>
        </div>
        {page.sharedWithMe && page.ownerEmail ? (
          <p className="page-share-owner">Shared by {page.ownerEmail}</p>
        ) : null}
        {canSync && onAddShare && collaborateOpen ? (
          <div className="page-share">
            <p className="page-share-hint">
              Add someone's email. They'll see this page in their list once they sign in with that email.
            </p>
            <form className="page-share-form" onSubmit={handleAddShare}>
              <input
                type="email"
                value={shareEmail}
                onChange={(event) => setShareEmail(event.target.value)}
                placeholder="Share page by email…"
                aria-label="Share page by email"
                disabled={shareBusy}
                required
              />
              <button type="submit" className="ghost" disabled={shareBusy || !shareEmail.trim()}>
                {shareBusy ? 'Adding…' : 'Add'}
              </button>
            </form>
            {shareError ? <p className="page-share-error">{shareError}</p> : null}
            {sharedEmails.length > 0 ? (
              <div className="page-share-chips" aria-label="Shared with">
                {sharedEmails.map((email) => (
                  <span className="page-share-chip" key={email}>
                    {email}
                    {onRemoveShare ? (
                      <button
                        type="button"
                        aria-label={`Remove ${email}`}
                        disabled={shareBusy}
                        onClick={() => handleRemoveShare(email)}
                      >
                        ×
                      </button>
                    ) : null}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </header>

      <TodoList
        todos={todos}
        description={page.todoDescription || ''}
        pads={pads}
        onChange={updateTodos}
        onDescriptionChange={updateTodoDescription}
        onOpenPad={openPad}
      />

      <div className="timeline">
        <div className="rail" aria-hidden="true" />
        {pads.map((pad) => (
          <div
            className={`timeline-item ${draggingId === pad.id ? 'is-dragging' : ''} ${
              dragOverId === pad.id && draggingId !== pad.id ? 'is-drop-target' : ''
            } ${focusPadId === pad.id ? 'is-focused' : ''}`}
            key={pad.id}
            data-pad-id={pad.id}
            id={`pad-${pad.id}`}
          >
            <span className="dot" aria-hidden="true" />
            <SketchPad
              pad={pad}
              active
              onChange={updatePad}
              onMovePointerDown={(event) => beginPadDrag(event, pad.id)}
              onOpenLibrary={onOpenLibrary}
              canSync={canSync}
              saveStatus={padSaveStatuses[pad.id] || 'idle'}
              refreshStatus={padRefreshStatuses[pad.id] || 'idle'}
              onSave={() => onSavePad?.(pad)}
              onRefresh={() => onRefreshPad?.(pad)}
              onDelete={deletePad}
              canDelete={pads.length > 1}
            />
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <div className="composer">
        <button type="button" className="primary add-pad" onClick={addPad}>
          New sketch pad
        </button>
      </div>

      {pads.length ? (
        <div className="pad-fab-wrap">
          {padMenuOpen ? (
            <>
              <button
                type="button"
                className="pad-fab-scrim"
                aria-label="Close pad list"
                onClick={() => setPadMenuOpen(false)}
              />
              <nav className="pad-fab-menu" aria-label="Pads on this page">
                <p>Pads · rearrange</p>
                <JumpListRows
                  items={pads.map((pad, index) => ({
                    id: pad.id,
                    title: padLabel(pad, index),
                  }))}
                  onJump={(id) => jumpToPad(id)}
                  onMove={movePad}
                />
              </nav>
            </>
          ) : null}
          <button
            type="button"
            className={`pad-fab ${padMenuOpen ? 'is-open' : ''}`}
            aria-expanded={padMenuOpen}
            aria-label={padMenuOpen ? 'Close pad list' : 'Show pad list'}
            onClick={() => setPadMenuOpen((open) => !open)}
          >
            {padMenuOpen ? '×' : '☰'}
          </button>
        </div>
      ) : null}
    </section>
  )
}
