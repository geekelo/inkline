import { useMemo, useState } from 'react'
import {
  addPrayer,
  addPrayerPad,
  bumpPrayerCount,
  removePrayer,
  setPrayerStatus,
  updatePrayer,
} from '../lib/prayers'
import { padLabel } from '../lib/storage'

const STATUS_LABELS = {
  idle: 'Not started',
  praying: 'Praying now',
  done: 'Done',
}

export default function PrayersHub({ prayers, pages = [], onChange, onPagesChange, onOpenPad }) {
  const [title, setTitle] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)

  const pageLookup = useMemo(() => new Map(pages.map((page) => [page.id, page])), [pages])

  const stats = useMemo(() => {
    const list = prayers.prayers || []
    return {
      total: list.length,
      praying: list.filter((item) => item.status === 'praying').length,
      done: list.filter((item) => item.status === 'done').length,
      times: list.reduce((sum, item) => sum + (item.timesPrayed || 0), 0),
    }
  }, [prayers])

  function prayerPadLabel(prayer) {
    if (!prayer.pageId || !prayer.padId) return 'No pad'
    const page = pageLookup.get(prayer.pageId)
    if (!page) return 'Pad missing'
    const index = (page.pads || []).findIndex((pad) => pad.id === prayer.padId)
    if (index < 0) return 'Pad missing'
    return `${page.title || 'Untitled'} · ${padLabel(page.pads[index], index)}`
  }

  function submit(event) {
    event.preventDefault()
    const nextTitle = title.trim()
    if (!nextTitle || !onPagesChange) return
    const created = addPrayerPad(pages, nextTitle)
    onPagesChange(created.pages)
    onChange(
      addPrayer(prayers, {
        title: nextTitle,
        pageId: created.page.id,
        padId: created.pad.id,
      }),
    )
    setTitle('')
  }

  function renamePrayer(prayer, nextTitle) {
    onChange(updatePrayer(prayers, prayer.id, { title: nextTitle }))
    if (!prayer.pageId || !prayer.padId || !onPagesChange) return
    onPagesChange(
      pages.map((page) => {
        if (page.id !== prayer.pageId) return page
        return {
          ...page,
          updatedAt: new Date().toISOString(),
          pads: (page.pads || []).map((pad) =>
            pad.id === prayer.padId
              ? { ...pad, title: nextTitle.trim() || pad.title, updatedAt: new Date().toISOString() }
              : pad,
          ),
        }
      }),
    )
  }

  function confirmDelete() {
    if (!pendingDelete) return
    onChange(removePrayer(prayers, pendingDelete.id))
    setPendingDelete(null)
  }

  return (
    <section className="prayers-hub" aria-label="Prayer schedule">
      <header className="prayers-hero">
        <h2>Prayers</h2>
        <p>Each prayer is its own pad. Mark praying now or done, and track how many times you’ve prayed.</p>
      </header>

      <div className="prayers-overview">
        <article className="prayer-stat">
          <span>Scheduled</span>
          <strong>{stats.total}</strong>
        </article>
        <article className="prayer-stat">
          <span>Praying now</span>
          <strong>{stats.praying}</strong>
        </article>
        <article className="prayer-stat">
          <span>Done</span>
          <strong>{stats.done}</strong>
        </article>
        <article className="prayer-stat">
          <span>Times prayed</span>
          <strong>{stats.times}</strong>
        </article>
      </div>

      <section className="prayer-panel" aria-label="Add prayer">
        <div className="prayer-panel-head">
          <h3>Add prayer</h3>
          <span>Creates a pad</span>
        </div>
        <form className="prayer-form" onSubmit={submit}>
          <label>
            <span>Prayer</span>
            <input
              required
              value={title}
              placeholder="Morning prayer, intercession…"
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <button type="submit" className="primary" disabled={!title.trim()}>
            Add prayer pad
          </button>
        </form>
      </section>

      <section className="prayer-panel" aria-label="Prayer list">
        <div className="prayer-panel-head">
          <h3>Schedule</h3>
          <span>{(prayers.prayers || []).length} prayers</span>
        </div>
        {(prayers.prayers || []).length ? (
          <ul className="prayer-list">
            {(prayers.prayers || []).map((prayer) => (
              <li key={prayer.id} className={`prayer-item is-${prayer.status}`}>
                <div className="prayer-main">
                  <input
                    className="prayer-title"
                    value={prayer.title}
                    aria-label="Prayer title"
                    onChange={(event) => renamePrayer(prayer, event.target.value)}
                  />
                  <span className="prayer-pad-label">{prayerPadLabel(prayer)}</span>
                  <span className="prayer-count">
                    {prayer.timesPrayed} time{prayer.timesPrayed === 1 ? '' : 's'} prayed
                  </span>
                </div>
                <div className="prayer-status" role="group" aria-label="Prayer status">
                  {(['idle', 'praying', 'done']).map((status) => (
                    <button
                      key={status}
                      type="button"
                      className={prayer.status === status ? 'on' : ''}
                      onClick={() => onChange(setPrayerStatus(prayers, prayer.id, status))}
                    >
                      {STATUS_LABELS[status]}
                    </button>
                  ))}
                </div>
                <div className="prayer-actions">
                  <button
                    type="button"
                    className="ghost"
                    aria-label="Increase times prayed"
                    onClick={() => onChange(bumpPrayerCount(prayers, prayer.id, 1))}
                  >
                    +1
                  </button>
                  {prayer.pageId && prayer.padId && onOpenPad ? (
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => onOpenPad(prayer.pageId, prayer.padId)}
                    >
                      Open pad
                    </button>
                  ) : null}
                  <button type="button" className="delete" onClick={() => setPendingDelete(prayer)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="prayer-empty">No prayers yet. Add one to create its pad.</p>
        )}
      </section>

      {pendingDelete ? (
        <div
          className="confirm-backdrop"
          role="presentation"
          onClick={() => setPendingDelete(null)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setPendingDelete(null)
          }}
        >
          <div
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-prayer-title"
            aria-describedby="delete-prayer-desc"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="delete-prayer-title">Delete prayer?</h2>
            <p id="delete-prayer-desc">
              “{pendingDelete.title}” will leave the schedule. Its pad stays on the Prayers page.
            </p>
            <div className="confirm-actions">
              <button type="button" className="ghost" onClick={() => setPendingDelete(null)}>
                Cancel
              </button>
              <button type="button" className="confirm-danger" onClick={confirmDelete}>
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
