import { useEffect, useRef, useState } from 'react'

export function JumpListRows({ items, onJump, onMove }) {
  return (
    <ul className="jump-list-rows">
      {items.map((item, index) => (
        <li key={item.id}>
          <button
            type="button"
            className="jump-list-item"
            onClick={() => onJump?.(item.id)}
          >
            <span>{index + 1}</span>
            {item.title}
          </button>
          {onMove ? (
            <div className="jump-list-move">
              <button
                type="button"
                className="ghost"
                aria-label={`Move ${item.title} up`}
                disabled={index === 0}
                onClick={() => onMove(item.id, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                className="ghost"
                aria-label={`Move ${item.title} down`}
                disabled={index === items.length - 1}
                onClick={() => onMove(item.id, 1)}
              >
                ↓
              </button>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

export default function JumpListDropdown({
  triggerLabel,
  menuTitle,
  items,
  onJump,
  onMove,
  className = '',
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    function onDoc(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false)
    }
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!items.length) return null

  return (
    <div className={`jump-list ${className}`} ref={wrapRef}>
      <button
        type="button"
        className="jump-list-trigger"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((value) => !value)}
      >
        {triggerLabel}
      </button>
      {open ? (
        <nav className="jump-list-menu" aria-label={menuTitle}>
          <p>{menuTitle}</p>
          <JumpListRows
            items={items}
            onMove={onMove}
            onJump={(id) => {
              onJump?.(id)
              setOpen(false)
            }}
          />
        </nav>
      ) : null}
    </div>
  )
}
