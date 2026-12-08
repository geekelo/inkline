import { useEffect, useMemo, useState } from 'react'
import {
  BIBLE_BOOKS,
  BIBLE_VERSIONS,
  externalBibleUrl,
  fetchBibleChapter,
  getBibleBook,
} from '../lib/bible'
import {
  addLibrarySketch,
  createBibleRef,
  createEbook,
  createEbookRef,
  findLibrarySketches,
  libraryRefLabel,
} from '../lib/library'
import { padLabel } from '../lib/storage'
import BackButton from './BackButton'

export default function LibraryHub({
  pages,
  library,
  onLibraryChange,
  onPagesChange,
  onOpenSketch,
  initialFocus = null,
  onBack = null,
  backLabel = 'Back',
}) {
  const [section, setSection] = useState(initialFocus?.section || 'bibles')
  const [version, setVersion] = useState(initialFocus?.version || 'WEB')
  const [bookSlug, setBookSlug] = useState(initialFocus?.bookSlug || 'john')
  const [chapter, setChapter] = useState(initialFocus?.chapter || 3)
  const [ebookId, setEbookId] = useState(initialFocus?.ebookId || library.ebooks[0]?.id || null)
  const [chapterId, setChapterId] = useState(initialFocus?.chapterId || library.ebooks[0]?.chapters?.[0]?.id || null)
  const [passage, setPassage] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showTimeline, setShowTimeline] = useState(true)

  const book = getBibleBook(bookSlug) || BIBLE_BOOKS[0]
  const versionMeta = BIBLE_VERSIONS.find((item) => item.id === version) || BIBLE_VERSIONS[0]
  const ebook = library.ebooks.find((item) => item.id === ebookId) || library.ebooks[0] || null
  const ebookChapter = ebook?.chapters?.find((item) => item.id === chapterId) || ebook?.chapters?.[0] || null

  const activeRef = useMemo(() => {
    if (section === 'bibles') {
      return createBibleRef({
        version,
        book: book.name,
        bookSlug: book.slug,
        chapter,
      })
    }
    if (ebook && ebookChapter) return createEbookRef({ ebook, chapter: ebookChapter })
    return null
  }, [section, version, book, chapter, ebook, ebookChapter])

  const sketches = useMemo(
    () => (activeRef ? findLibrarySketches(pages, activeRef) : []),
    [pages, activeRef],
  )

  useEffect(() => {
    if (section !== 'bibles') return undefined
    let cancelled = false
    setLoading(true)
    setError('')
    fetchBibleChapter(version, book.slug, chapter)
      .then((data) => {
        if (!cancelled) setPassage(data)
      })
      .catch((err) => {
        if (!cancelled) {
          setPassage(null)
          setError(err.message || 'Could not load passage')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [section, version, book.slug, chapter])

  function updateLibrary(next) {
    onLibraryChange(next)
  }

  function sketchCurrent() {
    if (!activeRef) return
    const result = addLibrarySketch(pages, activeRef)
    onPagesChange(result.pages)
    onOpenSketch(result.page.id, result.pad.id)
  }

  function addEbook() {
    const next = createEbook({ title: `Ebook ${library.ebooks.length + 1}` })
    updateLibrary({ ...library, ebooks: [next, ...library.ebooks] })
    setEbookId(next.id)
    setChapterId(next.chapters[0].id)
    setSection('ebooks')
  }

  function patchEbook(id, changes) {
    updateLibrary({
      ...library,
      ebooks: library.ebooks.map((item) =>
        item.id === id ? { ...item, ...changes, updatedAt: new Date().toISOString() } : item,
      ),
    })
  }

  function patchChapter(ebookItemId, nextChapterId, changes) {
    updateLibrary({
      ...library,
      ebooks: library.ebooks.map((item) => {
        if (item.id !== ebookItemId) return item
        return {
          ...item,
          updatedAt: new Date().toISOString(),
          chapters: item.chapters.map((chapterItem) =>
            chapterItem.id === nextChapterId ? { ...chapterItem, ...changes } : chapterItem,
          ),
        }
      }),
    })
  }

  function addEbookChapter() {
    if (!ebook) return
    const nextChapter = {
      id: crypto.randomUUID(),
      title: `Chapter ${ebook.chapters.length + 1}`,
      body: '',
    }
    patchEbook(ebook.id, { chapters: [...ebook.chapters, nextChapter] })
    setChapterId(nextChapter.id)
  }

  return (
    <section className="library-hub" aria-label="Library">
      {onBack ? (
        <div className="nav-back-bar is-inline">
          <BackButton onClick={onBack}>{backLabel}</BackButton>
        </div>
      ) : null}
      <div className="library-tabs" role="tablist" aria-label="Library sections">
        <button
          type="button"
          role="tab"
          className={section === 'bibles' ? 'on' : ''}
          aria-selected={section === 'bibles'}
          onClick={() => setSection('bibles')}
        >
          Bibles
        </button>
        <button
          type="button"
          role="tab"
          className={section === 'ebooks' ? 'on' : ''}
          aria-selected={section === 'ebooks'}
          onClick={() => setSection('ebooks')}
        >
          Ebooks
        </button>
      </div>

      <div className="library-layout">
        <aside className="library-sidebar">
          {section === 'bibles' ? (
            <>
              <label>
                <span>Version</span>
                <select value={version} onChange={(event) => setVersion(event.target.value)}>
                  {BIBLE_VERSIONS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label} · {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Book</span>
                <select
                  value={book.slug}
                  onChange={(event) => {
                    setBookSlug(event.target.value)
                    setChapter(1)
                  }}
                >
                  {BIBLE_BOOKS.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Chapter</span>
                <select value={chapter} onChange={(event) => setChapter(Number(event.target.value))}>
                  {Array.from({ length: book.chapters }, (_, index) => index + 1).map((number) => (
                    <option key={number} value={number}>
                      {number}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <div className="library-side-actions">
                <button type="button" className="primary" onClick={addEbook}>
                  New ebook
                </button>
              </div>
              <ul className="library-ebook-nav">
                {library.ebooks.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={item.id === ebook?.id ? 'on' : ''}
                      onClick={() => {
                        setEbookId(item.id)
                        setChapterId(item.chapters[0]?.id || null)
                      }}
                    >
                      <strong>{item.title}</strong>
                      <span>{item.author || 'No author'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>

        <div className="library-main">
          <header className="library-reader-header">
            <div>
              <p className="library-kicker">{section === 'bibles' ? versionMeta.name : 'Ebook'}</p>
              <h2>
                {section === 'bibles'
                  ? libraryRefLabel(activeRef)
                  : ebook
                    ? `${ebook.title}${ebookChapter ? ` · ${ebookChapter.title}` : ''}`
                    : 'No ebook selected'}
              </h2>
            </div>
            <div className="library-reader-actions">
              <button type="button" className="primary" disabled={!activeRef} onClick={sketchCurrent}>
                Sketch first
              </button>
              <button type="button" className="ghost" onClick={() => setShowTimeline((value) => !value)}>
                {showTimeline ? 'Hide timeline' : 'Show timeline'}
              </button>
            </div>
          </header>

          {section === 'bibles' ? (
            <article className="library-reader">
              {loading ? <p className="library-muted">Loading passage…</p> : null}
              {error ? <p className="library-warning">{error}</p> : null}
              {passage && !passage.licensed ? (
                <div className="library-license-note">
                  <p>{passage.note}</p>
                  <a href={externalBibleUrl({ version, book: book.name, chapter })} target="_blank" rel="noreferrer">
                    Open passage externally
                  </a>
                  <p className="library-muted">Your sketches still attach to {libraryRefLabel(activeRef)}.</p>
                </div>
              ) : null}
              {passage?.licensed ? (
                <div className="library-verses">
                  {passage.verses.map((verse) => (
                    <p key={verse.number}>
                      <sup>{verse.number}</sup> {verse.text}
                    </p>
                  ))}
                </div>
              ) : null}
              <div className="library-pager">
                <button
                  type="button"
                  className="ghost"
                  disabled={chapter <= 1}
                  onClick={() => setChapter((value) => Math.max(1, value - 1))}
                >
                  Previous chapter
                </button>
                <button
                  type="button"
                  className="ghost"
                  disabled={chapter >= book.chapters}
                  onClick={() => setChapter((value) => Math.min(book.chapters, value + 1))}
                >
                  Next chapter
                </button>
              </div>
            </article>
          ) : ebook ? (
            <article className="library-reader">
              <div className="ebook-meta">
                <input
                  className="ebook-title-input"
                  value={ebook.title}
                  aria-label="Ebook title"
                  onChange={(event) => patchEbook(ebook.id, { title: event.target.value })}
                />
                <input
                  className="ebook-author-input"
                  value={ebook.author}
                  placeholder="Author"
                  aria-label="Ebook author"
                  onChange={(event) => patchEbook(ebook.id, { author: event.target.value })}
                />
                <textarea
                  className="ebook-description-input"
                  value={ebook.description}
                  placeholder="Short description"
                  aria-label="Ebook description"
                  rows={2}
                  onChange={(event) => patchEbook(ebook.id, { description: event.target.value })}
                />
              </div>

              <div className="ebook-chapter-nav">
                {ebook.chapters.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={item.id === ebookChapter?.id ? 'on' : ''}
                    onClick={() => setChapterId(item.id)}
                  >
                    {item.title || 'Untitled chapter'}
                  </button>
                ))}
                <button type="button" className="ghost" onClick={addEbookChapter}>
                  Add chapter
                </button>
              </div>

              {ebookChapter ? (
                <div className="ebook-chapter-editor">
                  <input
                    value={ebookChapter.title}
                    aria-label="Chapter title"
                    onChange={(event) =>
                      patchChapter(ebook.id, ebookChapter.id, { title: event.target.value })
                    }
                  />
                  <textarea
                    value={ebookChapter.body}
                    placeholder="Paste or write the chapter text. Then sketch first."
                    aria-label="Chapter body"
                    rows={14}
                    onChange={(event) =>
                      patchChapter(ebook.id, ebookChapter.id, { body: event.target.value })
                    }
                  />
                </div>
              ) : null}
            </article>
          ) : (
            <p className="library-muted">Add an ebook to begin.</p>
          )}

          {showTimeline && activeRef ? (
            <section className="library-timeline" aria-label="Sketches for this content">
              <header>
                <h3>Sketch timeline</h3>
                <span>
                  {sketches.length
                    ? `${sketches.length} sketch${sketches.length === 1 ? '' : 'es'}`
                    : 'No sketches yet'}
                </span>
              </header>
              {sketches.length === 0 ? (
                <p className="library-muted">Sketch first to leave thoughts on this content.</p>
              ) : (
                <ol>
                  {sketches.map((item) => (
                    <li key={item.pad.id}>
                      <button type="button" className="library-timeline-item" onClick={() => onOpenSketch(item.pageId, item.pad.id)}>
                        <div
                          className="library-timeline-thumb"
                          style={item.pad.preview ? { backgroundImage: `url(${item.pad.preview})` } : undefined}
                        />
                        <div>
                          <strong>{padLabel(item.pad, item.padIndex)}</strong>
                          <span>
                            {item.pageTitle} ·{' '}
                            {new Date(item.pad.createdAt).toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </span>
                          <em>Open sketch · jump to linked content later from the pad</em>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="ghost library-jump-content"
                        onClick={() => {
                          if (item.pad.libraryRef?.kind === 'bible') {
                            setSection('bibles')
                            setVersion(item.pad.libraryRef.version)
                            setBookSlug(item.pad.libraryRef.bookSlug)
                            setChapter(Number(item.pad.libraryRef.chapter))
                          } else if (item.pad.libraryRef?.kind === 'ebook') {
                            setSection('ebooks')
                            setEbookId(item.pad.libraryRef.ebookId)
                            setChapterId(item.pad.libraryRef.chapterId)
                          }
                        }}
                      >
                        Head to content
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </section>
  )
}
