import { useEffect, useRef, useState } from 'react'

const COLORS = [
  { id: 'ink', value: '#1a1f26', label: 'Ink' },
  { id: 'teal', value: '#1f6f78', label: 'Teal' },
  { id: 'coral', value: '#d2554a', label: 'Coral' },
  { id: 'graphite', value: '#6b7280', label: 'Graphite' },
]

function pointFromEvent(event, canvas) {
  const rect = canvas.getBoundingClientRect()
  const source = event.touches?.[0] || event
  const pressure = typeof event.pressure === 'number' && event.pressure > 0 ? event.pressure : 0.5
  return {
    x: ((source.clientX - rect.left) / rect.width) * canvas.width,
    y: ((source.clientY - rect.top) / rect.height) * canvas.height,
    pressure,
  }
}

function drawStrokes(ctx, strokes, width, height) {
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = '#f7f1e6'
  ctx.fillRect(0, 0, width, height)

  // faint ruled texture
  ctx.strokeStyle = 'rgba(40, 55, 70, 0.06)'
  ctx.lineWidth = 1
  for (let y = 48; y < height; y += 36) {
    ctx.beginPath()
    ctx.moveTo(24, y)
    ctx.lineTo(width - 24, y)
    ctx.stroke()
  }

  for (const stroke of strokes) {
    if (!stroke.points?.length) continue
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over'
    ctx.strokeStyle = stroke.color
    ctx.beginPath()
    stroke.points.forEach((point, index) => {
      const widthScale = stroke.tool === 'eraser' ? 2.4 : 0.7 + point.pressure
      ctx.lineWidth = stroke.size * widthScale
      if (index === 0) ctx.moveTo(point.x, point.y)
      else ctx.lineTo(point.x, point.y)
    })
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
}

export default function SketchPad({ pad, onChange, active }) {
  const canvasRef = useRef(null)
  const drawingRef = useRef(false)
  const strokesRef = useRef(pad.strokes || [])
  const [tool, setTool] = useState('pen')
  const [color, setColor] = useState(COLORS[0].value)
  const [size, setSize] = useState(3)
  const [dirty, setDirty] = useState(0)

  useEffect(() => {
    strokesRef.current = pad.strokes || []
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    drawStrokes(ctx, strokesRef.current, canvas.width, canvas.height)
  }, [pad.id, pad.strokes, dirty])

  function commit(nextStrokes) {
    strokesRef.current = nextStrokes
    const canvas = canvasRef.current
    const preview = canvas ? canvas.toDataURL('image/png') : null
    onChange({ ...pad, strokes: nextStrokes, preview, updatedAt: new Date().toISOString() })
    setDirty((value) => value + 1)
  }

  function start(event) {
    if (!active) return
    event.preventDefault()
    const canvas = canvasRef.current
    canvas.setPointerCapture?.(event.pointerId)
    const point = pointFromEvent(event, canvas)
    drawingRef.current = true
    const stroke = {
      id: crypto.randomUUID(),
      tool,
      color,
      size,
      points: [point],
    }
    commit([...strokesRef.current, stroke])
  }

  function move(event) {
    if (!drawingRef.current || !active) return
    event.preventDefault()
    const canvas = canvasRef.current
    const point = pointFromEvent(event, canvas)
    const next = [...strokesRef.current]
    const current = { ...next[next.length - 1], points: [...next[next.length - 1].points, point] }
    next[next.length - 1] = current
    strokesRef.current = next
    const ctx = canvas.getContext('2d')
    drawStrokes(ctx, next, canvas.width, canvas.height)
  }

  function end() {
    if (!drawingRef.current) return
    drawingRef.current = false
    commit(strokesRef.current)
  }

  function undo() {
    if (!strokesRef.current.length) return
    commit(strokesRef.current.slice(0, -1))
  }

  function clearPad() {
    commit([])
  }

  return (
    <article className={`pad ${active ? 'is-active' : ''}`}>
      <header className="pad-meta">
        <time dateTime={pad.createdAt}>
          {new Date(pad.createdAt).toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })}
        </time>
        <div className="pad-tools" aria-label="Drawing tools">
          <button type="button" className={tool === 'pen' ? 'on' : ''} onClick={() => setTool('pen')}>
            Pen
          </button>
          <button type="button" className={tool === 'eraser' ? 'on' : ''} onClick={() => setTool('eraser')}>
            Eraser
          </button>
          <div className="swatches">
            {COLORS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`swatch ${color === item.value && tool === 'pen' ? 'on' : ''}`}
                style={{ '--ink': item.value }}
                aria-label={item.label}
                onClick={() => {
                  setTool('pen')
                  setColor(item.value)
                }}
              />
            ))}
          </div>
          <label className="size">
            <span>Width</span>
            <input
              type="range"
              min="1"
              max="18"
              value={size}
              onChange={(event) => setSize(Number(event.target.value))}
            />
          </label>
          <button type="button" onClick={undo} disabled={!pad.strokes?.length}>
            Undo
          </button>
          <button type="button" className="ghost" onClick={clearPad} disabled={!pad.strokes?.length}>
            Clear
          </button>
        </div>
      </header>

      <div className="pad-surface">
        <canvas
          ref={canvasRef}
          width={900}
          height={420}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          onPointerCancel={end}
        />
      </div>
    </article>
  )
}
