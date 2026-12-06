import { useEffect, useRef } from 'react'
import SketchPad from './SketchPad'
import { createPad } from '../lib/storage'

export default function PageTimeline({ page, onChange, onBack }) {
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [page.pads.length])

  function updatePad(nextPad) {
    onChange({
      ...page,
      updatedAt: new Date().toISOString(),
      pads: page.pads.map((pad) => (pad.id === nextPad.id ? nextPad : pad)),
    })
  }

  function addPad() {
    onChange({
      ...page,
      updatedAt: new Date().toISOString(),
      pads: [...page.pads, createPad()],
    })
  }

  function rename(title) {
    onChange({ ...page, title, updatedAt: new Date().toISOString() })
  }

  return (
    <section className="timeline-view">
      <header className="timeline-header">
        <button type="button" className="ghost back" onClick={onBack}>
          All pages
        </button>
        <input
          className="page-title"
          value={page.title}
          onChange={(event) => rename(event.target.value)}
          aria-label="Page title"
        />
        <p className="lede">A timeline of ink. Draw first. Type only if you need a title.</p>
      </header>

      <div className="timeline">
        <div className="rail" aria-hidden="true" />
        {page.pads.map((pad, index) => (
          <div className="timeline-item" key={pad.id}>
            <span className="dot" aria-hidden="true" />
            <SketchPad pad={pad} active onChange={updatePad} />
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <div className="composer">
        <button type="button" className="primary add-pad" onClick={addPad}>
          New sketch pad
        </button>
      </div>
    </section>
  )
}
