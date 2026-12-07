import { useMemo, useState } from 'react'
import { applyCoachPlan, generateCoachPlan } from '../lib/aiCoach'
import {
  checkInBible,
  checkInBook,
  hasCheckedIn,
  measureProductivity,
  setStreakLink,
} from '../lib/habits'
import { padLabel } from '../lib/storage'

function collectPadOptions(pages = []) {
  return pages.flatMap((page) =>
    (page.pads || []).map((pad, index) => ({
      key: `${page.id}:${pad.id}`,
      pageId: page.id,
      padId: pad.id,
      label: `${page.title || 'Untitled'} · ${padLabel(pad, index)}`,
    })),
  )
}

function StreakNoteLink({ value, options, onChange, onOpen }) {
  const selected = options.find((option) => option.pageId === value?.pageId && option.padId === value?.padId)

  return (
    <div className="streak-note-link">
      <label>
        <span>Linked note</span>
        <select
          value={selected ? selected.key : ''}
          aria-label="Linked sketch pad note"
          onChange={(event) => {
            const next = options.find((option) => option.key === event.target.value)
            onChange(next ? { pageId: next.pageId, padId: next.padId } : { pageId: null, padId: null })
          }}
        >
          <option value="">None</option>
          {options.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      {selected && onOpen ? (
        <button type="button" className="ghost todo-jump" onClick={() => onOpen(selected.pageId, selected.padId)}>
          Open note
        </button>
      ) : null}
    </div>
  )
}

export default function HabitsHub({ habits, pages, onChange, onOpenPad }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const [form, setForm] = useState({
    scope: 'whole',
    pace: 'steady',
    minutes: 15,
    bookTitle: '',
    bookPages: 240,
    bookPace: 'steady',
  })

  const productivity = useMemo(() => measureProductivity(habits, pages), [habits, pages])
  const padOptions = useMemo(() => collectPadOptions(pages), [pages])
  const bibleReading = habits.bible?.plan?.readings?.[habits.bible.cursor || 0]
  const bibleDoneToday = hasCheckedIn(habits, 'bible')

  function patchForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function runCoach(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const plan = await generateCoachPlan(
        {
          bible: {
            scope: form.scope,
            pace: form.pace,
            minutes: Number(form.minutes) || 15,
          },
          book: form.bookTitle.trim()
            ? {
                title: form.bookTitle.trim(),
                pagesTotal: Number(form.bookPages) || 200,
                pace: form.bookPace,
                minutes: 20,
              }
            : null,
          stats: {
            openTodos: productivity.openTodos,
            bibleStreak: habits.bible?.currentStreak || 0,
            bookCount: habits.books?.length || 0,
          },
        },
        { apiKey: habits.aiKey?.trim() || '' },
      )
      setPreview(plan)
    } catch (err) {
      setError(err.message || 'Could not generate a plan')
    } finally {
      setBusy(false)
    }
  }

  function applyPreview() {
    if (!preview) return
    onChange(applyCoachPlan(habits, preview))
    setPreview(null)
  }

  function logBible() {
    if (!habits.bible || bibleDoneToday || !bibleReading) return
    onChange(
      checkInBible(habits, {
        label: bibleReading.label,
        chapters: bibleReading.chapters || 1,
      }),
    )
  }

  function logBook(book) {
    if (hasCheckedIn(habits, 'book', book.id)) return
    onChange(checkInBook(habits, book.id, book.dailyPages || 10))
  }

  return (
    <section className="habits-hub" aria-label="Streaks and productivity">
      <div className="habits-grid">
        <article className="habit-card productivity-card">
          <header>
            <h2>Productivity</h2>
            <span>{productivity.goalMet ? 'Goal met' : 'In progress'}</span>
          </header>
          <div className="score-ring" style={{ '--score': `${productivity.score}%` }}>
            <strong>{productivity.score}</strong>
            <span>today</span>
          </div>
          <ul className="habit-stats">
            <li>
              <strong>{productivity.bibleStreak}</strong>
              <span>Bible streak</span>
            </li>
            <li>
              <strong>{productivity.bestBookStreak}</strong>
              <span>Best book streak</span>
            </li>
            <li>
              <strong>{productivity.weekCheckIns}</strong>
              <span>Check-ins / 7d</span>
            </li>
            <li>
              <strong>{productivity.todosDoneToday}</strong>
              <span>To-dos done</span>
            </li>
          </ul>
          <label className="goal-field">
            <span>Daily win target</span>
            <input
              type="number"
              min="1"
              max="6"
              value={habits.productivityGoal || 3}
              onChange={(event) =>
                onChange({ ...habits, productivityGoal: Number(event.target.value) || 3 })
              }
            />
          </label>
        </article>

        <article className="habit-card">
          <header>
            <h2>Bible streak</h2>
            <span>{habits.bible ? `${habits.bible.currentStreak || 0} day streak` : 'Not set'}</span>
          </header>
          {habits.bible ? (
            <>
              <p className="habit-summary">{habits.bible.summary}</p>
              <p className="habit-today">
                Today: <strong>{bibleReading?.label || 'Plan complete'}</strong>
              </p>
              <div className="habit-actions">
                <button type="button" className="primary" disabled={bibleDoneToday || !bibleReading} onClick={logBible}>
                  {bibleDoneToday ? 'Checked in' : 'Mark reading done'}
                </button>
              </div>
              <StreakNoteLink
                value={habits.bible}
                options={padOptions}
                onChange={(link) => onChange(setStreakLink(habits, 'bible', link))}
                onOpen={onOpenPad}
              />
              <p className="habit-meta">
                Longest streak {habits.bible.longestStreak || 0} · Day {(habits.bible.cursor || 0) + 1} of{' '}
                {habits.bible.plan?.readings?.length || 0}
              </p>
            </>
          ) : (
            <p className="habit-summary">Use the AI coach to create a reading plan and start a streak.</p>
          )}
        </article>

        <article className="habit-card">
          <header>
            <h2>Book streaks</h2>
            <span>{habits.books?.length ? `${habits.books.length} active` : 'None yet'}</span>
          </header>
          {habits.books?.length ? (
            <ul className="book-streak-list">
              {habits.books.map((book) => {
                const done = hasCheckedIn(habits, 'book', book.id)
                const progress = book.pagesTotal
                  ? Math.min(100, Math.round(((book.pagesRead || 0) / book.pagesTotal) * 100))
                  : 0
                return (
                  <li key={book.id}>
                    <div className="book-streak-top">
                      <strong>{book.title}</strong>
                      <span>{book.currentStreak || 0} day streak</span>
                    </div>
                    <div className="progress-track" aria-hidden="true">
                      <span style={{ width: `${progress}%` }} />
                    </div>
                    <p>
                      {book.pagesRead || 0}/{book.pagesTotal || 0} pages · {book.dailyPages || 10}/day · {progress}%
                    </p>
                    <button type="button" className="primary" disabled={done} onClick={() => logBook(book)}>
                      {done ? 'Checked in' : `Log ${book.dailyPages || 10} pages`}
                    </button>
                    <StreakNoteLink
                      value={book}
                      options={padOptions}
                      onChange={(link) => onChange(setStreakLink(habits, book.id, link))}
                      onOpen={onOpenPad}
                    />
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="habit-summary">Add a book title in the coach to track pages and streaks.</p>
          )}
        </article>
      </div>

      <article className="habit-card coach-card">
        <header>
          <h2>AI streak coach</h2>
          <span>Bible · books · focus</span>
        </header>
        <p className="habit-summary">
          Generate a Bible reading streak, optional book streak, and a daily productivity target. Works offline with
          the built-in planner; add an OpenAI key for a personalized note.
        </p>

        <form className="coach-form" onSubmit={runCoach}>
          <label>
            <span>Bible scope</span>
            <select value={form.scope} onChange={(event) => patchForm('scope', event.target.value)}>
              <option value="whole">Whole Bible</option>
              <option value="nt">New Testament</option>
              <option value="ot">Old Testament</option>
              <option value="gospels">Gospels</option>
              <option value="psalms-proverbs">Psalms & Proverbs</option>
            </select>
          </label>
          <label>
            <span>Bible pace</span>
            <select value={form.pace} onChange={(event) => patchForm('pace', event.target.value)}>
              <option value="light">Light · 1 chapter/day</option>
              <option value="steady">Steady · 2 chapters/day</option>
              <option value="intense">Intense · 4 chapters/day</option>
            </select>
          </label>
          <label>
            <span>Minutes available</span>
            <input
              type="number"
              min="5"
              max="90"
              value={form.minutes}
              onChange={(event) => patchForm('minutes', event.target.value)}
            />
          </label>
          <label>
            <span>Book title (optional)</span>
            <input
              value={form.bookTitle}
              placeholder="e.g. Mere Christianity"
              onChange={(event) => patchForm('bookTitle', event.target.value)}
            />
          </label>
          <label>
            <span>Book pages</span>
            <input
              type="number"
              min="20"
              value={form.bookPages}
              onChange={(event) => patchForm('bookPages', event.target.value)}
            />
          </label>
          <label>
            <span>Book pace</span>
            <select value={form.bookPace} onChange={(event) => patchForm('bookPace', event.target.value)}>
              <option value="light">Light · ~8 pages/day</option>
              <option value="steady">Steady · ~15 pages/day</option>
              <option value="intense">Intense · ~25 pages/day</option>
            </select>
          </label>
          <label className="coach-key">
            <span>OpenAI API key (optional)</span>
            <input
              type="password"
              value={habits.aiKey || ''}
              placeholder="sk-..."
              autoComplete="off"
              onChange={(event) => onChange({ ...habits, aiKey: event.target.value })}
            />
          </label>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Building plan…' : 'Generate plan'}
          </button>
        </form>

        {error ? <p className="coach-error">{error}</p> : null}

        {preview ? (
          <div className="coach-preview">
            <h3>Proposed setup</h3>
            <p>{preview.aiNote}</p>
            <ul>
              <li>
                <strong>{preview.bible.title}</strong> — {preview.bible.summary}
              </li>
              {preview.book ? (
                <li>
                  <strong>{preview.book.title}</strong> — {preview.book.summary}
                </li>
              ) : null}
              <li>
                <strong>{preview.productivity.title}</strong> — {preview.productivity.summary}
              </li>
            </ul>
            <div className="habit-actions">
              <button type="button" className="primary" onClick={applyPreview}>
                Apply to streaks
              </button>
              <button type="button" className="ghost" onClick={() => setPreview(null)}>
                Dismiss
              </button>
            </div>
          </div>
        ) : null}

        {habits.coachNotes?.[0] ? (
          <aside className="coach-note">
            <h3>Latest coach note</h3>
            <p>{habits.coachNotes[0].text}</p>
          </aside>
        ) : null}
      </article>
    </section>
  )
}
