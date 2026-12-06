import { useEffect, useMemo, useState } from 'react'
import PageTimeline from './components/PageTimeline'
import { createPage, loadPages, savePages } from './lib/storage'

export default function App() {
  const [pages, setPages] = useState(() => loadPages())
  const [pageId, setPageId] = useState(null)

  useEffect(() => {
    savePages(pages)
  }, [pages])

  const activePage = useMemo(
    () => pages.find((page) => page.id === pageId) || null,
    [pages, pageId],
  )

  function upsertPage(next) {
    setPages((current) => current.map((page) => (page.id === next.id ? next : page)))
  }

  function startPage() {
    const page = createPage(`Page ${pages.length + 1}`)
    setPages((current) => [page, ...current])
    setPageId(page.id)
  }

  function removePage(id) {
    setPages((current) => {
      const next = current.filter((page) => page.id !== id)
      return next.length ? next : [createPage('First page')]
    })
    if (pageId === id) setPageId(null)
  }

  if (activePage) {
    return (
      <div className="shell">
        <PageTimeline
          page={activePage}
          onBack={() => setPageId(null)}
          onChange={upsertPage}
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
        <button type="button" className="primary" onClick={startPage}>
          New page
        </button>
      </header>

      <section className="page-list" aria-label="Pages">
        {pages.map((page) => {
          const preview = [...page.pads].reverse().find((pad) => pad.preview)?.preview
          return (
            <button
              type="button"
              key={page.id}
              className="page-card"
              onClick={() => setPageId(page.id)}
            >
              <div className="thumb" style={preview ? { backgroundImage: `url(${preview})` } : undefined} />
              <div className="copy">
                <strong>{page.title || 'Untitled'}</strong>
                <span>
                  {page.pads.length} pad{page.pads.length === 1 ? '' : 's'} ·{' '}
                  {new Date(page.updatedAt).toLocaleDateString()}
                </span>
              </div>
              <span
                className="delete"
                role="button"
                tabIndex={0}
                onClick={(event) => {
                  event.stopPropagation()
                  removePage(page.id)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.stopPropagation()
                    removePage(page.id)
                  }
                }}
              >
                Delete
              </span>
            </button>
          )
        })}
      </section>
    </div>
  )
}
