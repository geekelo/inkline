import { useEffect, useRef, useState } from 'react'
import { libraryRefLabel } from '../lib/library'
import { DEFAULT_PAD_HEIGHT, MAX_PAD_HEIGHT, MIN_PAD_HEIGHT } from '../lib/storage'
import ConfirmDialog from './ConfirmDialog'
import SyncActionButton from './SyncActionButton'

const COLORS = [
  { id: 'ink', value: '#1a1f26', label: 'Ink' },
  { id: 'teal', value: '#1f6f78', label: 'Teal' },
  { id: 'coral', value: '#d2554a', label: 'Coral' },
  { id: 'graphite', value: '#6b7280', label: 'Graphite' },
]

const CANVAS_WIDTH = 900
const TEXT_FONT = '500 1px Figtree, sans-serif'

function clampHeight(value) {
  return Math.min(MAX_PAD_HEIGHT, Math.max(MIN_PAD_HEIGHT, Math.round(value)))
}

function fontSizeFor(size) {
  return Math.round(12 + size * 2.2)
}

function pointFromEvent(event, canvas, rect = null) {
  const box = rect || canvas.getBoundingClientRect()
  const source = event.touches?.[0] || event
  const pressure = typeof event.pressure === 'number' && event.pressure > 0 ? event.pressure : 0.5
  return {
    x: ((source.clientX - box.left) / box.width) * canvas.width,
    y: ((source.clientY - box.top) / box.height) * canvas.height,
    pressure,
  }
}

function drawStrokeSegment(ctx, stroke, fromPoint, toPoint) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over'
  ctx.strokeStyle = stroke.color
  const widthScale = stroke.tool === 'eraser' ? 2.4 : 0.7 + toPoint.pressure
  ctx.lineWidth = stroke.size * widthScale
  ctx.beginPath()
  ctx.moveTo(fromPoint.x, fromPoint.y)
  ctx.lineTo(toPoint.x, toPoint.y)
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
}

function isTextMark(mark) {
  return mark?.tool === 'text'
}

function textLineHeight(size) {
  return fontSizeFor(size) * 1.35
}

function noteHasContent(mark) {
  return Boolean(mark?.text?.trim() || mark?.title?.trim() || mark?.description?.trim())
}

function measureTextBlock(ctx, mark) {
  const fontSize = fontSizeFor(mark.size)
  const titleSize = Math.round(fontSize * 1.15)
  const descSize = Math.max(12, Math.round(fontSize * 0.82))
  const lines = (mark.text || '').split('\n')
  const widths = []

  if (mark.title?.trim()) {
    ctx.font = TEXT_FONT.replace('1px', `${titleSize}px`).replace('500', '600')
    widths.push(ctx.measureText(mark.title.trim()).width)
  }
  if (mark.description?.trim()) {
    ctx.font = TEXT_FONT.replace('1px', `${descSize}px`)
    widths.push(ctx.measureText(mark.description.trim()).width)
  }
  ctx.font = TEXT_FONT.replace('1px', `${fontSize}px`)
  lines.forEach((line) => widths.push(ctx.measureText(line || ' ').width))

  let height = 0
  if (mark.title?.trim()) height += titleSize * 1.25
  if (mark.description?.trim()) height += descSize * 1.3
  if (mark.text?.trim()) height += Math.max(textLineHeight(mark.size), lines.length * textLineHeight(mark.size))
  if (!height) height = textLineHeight(mark.size)

  return {
    width: Math.max(24, ...widths),
    height,
    lines,
    fontSize,
    titleSize,
    descSize,
  }
}

function hitTestText(ctx, marks, point) {
  for (let index = marks.length - 1; index >= 0; index -= 1) {
    const mark = marks[index]
    if (!isTextMark(mark) || !noteHasContent(mark)) continue
    const { width, height } = measureTextBlock(ctx, mark)
    if (
      point.x >= mark.x - 8 &&
      point.x <= mark.x + width + 8 &&
      point.y >= mark.y - 8 &&
      point.y <= mark.y + height + 8
    ) {
      return mark
    }
  }
  return null
}

function drawNote(ctx, mark) {
  if (!noteHasContent(mark)) return
  const { lines, fontSize, titleSize, descSize } = measureTextBlock(ctx, mark)
  let y = mark.y
  ctx.globalCompositeOperation = 'source-over'
  ctx.textBaseline = 'top'
  ctx.fillStyle = mark.color

  if (mark.title?.trim()) {
    ctx.font = TEXT_FONT.replace('1px', `${titleSize}px`).replace('500', '600')
    ctx.fillText(mark.title.trim(), mark.x, y)
    y += titleSize * 1.25
  }
  if (mark.description?.trim()) {
    ctx.globalAlpha = 0.72
    ctx.font = TEXT_FONT.replace('1px', `${descSize}px`)
    ctx.fillText(mark.description.trim(), mark.x, y)
    ctx.globalAlpha = 1
    y += descSize * 1.3
  }
  if (mark.text?.trim()) {
    ctx.font = TEXT_FONT.replace('1px', `${fontSize}px`)
    lines.forEach((line, index) => {
      ctx.fillText(line, mark.x, y + index * textLineHeight(mark.size))
    })
  }
}

function drawPad(ctx, marks, width, height, skipId = null) {
  const list = Array.isArray(marks) ? marks : []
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

  for (const mark of list) {
    if (!mark || (skipId && mark.id === skipId)) continue

    if (isTextMark(mark)) {
      drawNote(ctx, mark)
      continue
    }

    if (!mark.points?.length) continue
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.globalCompositeOperation = mark.tool === 'eraser' ? 'destination-out' : 'source-over'
    ctx.strokeStyle = mark.color
    ctx.beginPath()
    mark.points.forEach((point, index) => {
      const widthScale = mark.tool === 'eraser' ? 2.4 : 0.7 + point.pressure
      ctx.lineWidth = mark.size * widthScale
      if (index === 0) ctx.moveTo(point.x, point.y)
      else ctx.lineTo(point.x, point.y)
    })
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
}

function initialInteractionMode() {
  if (typeof window === 'undefined') return 'write'
  return window.matchMedia('(pointer: coarse)').matches ? 'view' : 'write'
}

export default function SketchPad({
  pad,
  onChange,
  active,
  onMovePointerDown,
  onOpenLibrary,
  canSync = false,
  saveStatus = 'idle',
  refreshStatus = 'idle',
  onSave = null,
  onRefresh = null,
  onDelete = null,
  canDelete = true,
}) {
  const canvasRef = useRef(null)
  const surfaceRef = useRef(null)
  const textInputRef = useRef(null)
  const noteTitleRef = useRef(null)
  const drawingRef = useRef(false)
  const drawRectRef = useRef(null)
  const activeStrokeRef = useRef(null)
  const marksRef = useRef(pad.strokes || [])
  const resizeRef = useRef(null)
  const draftRef = useRef(null)
  const textMoveRef = useRef(null)
  const padHeight = clampHeight(pad.height || DEFAULT_PAD_HEIGHT)
  const [tool, setTool] = useState('pen')
  const [color, setColor] = useState(COLORS[0].value)
  const [size, setSize] = useState(3)
  const [dirty, setDirty] = useState(0)
  const [liveHeight, setLiveHeight] = useState(padHeight)
  const [draft, setDraft] = useState(null)
  const [surfaceSize, setSurfaceSize] = useState({ width: CANVAS_WIDTH, height: padHeight })
  const [movingNoteId, setMovingNoteId] = useState(null)
  const [interaction, setInteraction] = useState(initialInteractionMode)
  const [confirmAction, setConfirmAction] = useState(null)
  const mode = pad.mode === 'text' ? 'text' : 'sketch'
  const isSketch = mode === 'sketch'
  const canWrite = interaction === 'write'
  const hasContent = Boolean(
    (Array.isArray(pad.strokes) && pad.strokes.length) ||
      draft ||
      (pad.noteBody || '').trim(),
  )

  useEffect(() => {
    setLiveHeight(padHeight)
  }, [pad.id, padHeight])

  useEffect(() => {
    const surface = surfaceRef.current
    if (!surface || !isSketch) return undefined

    function measure() {
      const rect = surface.getBoundingClientRect()
      setSurfaceSize({ width: rect.width, height: rect.height })
    }

    measure()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(surface)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [liveHeight, pad.id, isSketch])

  useEffect(() => {
    if (!isSketch) return
    marksRef.current = Array.isArray(pad.strokes) ? pad.strokes : []
    const canvas = canvasRef.current
    if (!canvas) return
    if (canvas.height !== liveHeight) canvas.height = liveHeight
    if (canvas.width !== CANVAS_WIDTH) canvas.width = CANVAS_WIDTH
    const ctx = canvas.getContext('2d')
    drawPad(ctx, marksRef.current, canvas.width, canvas.height, draft?.id)
  }, [pad.id, pad.strokes, dirty, liveHeight, draft?.id, isSketch])

  useEffect(() => {
    draftRef.current = draft
    if (draft) {
      requestAnimationFrame(() => {
        if (!draft.title && !draft.description && !draft.text) noteTitleRef.current?.focus()
        else textInputRef.current?.focus()
      })
    }
  }, [draft])

  function selectTool(nextTool) {
    if (nextTool !== 'text' && draftRef.current) finishTextDraft()
    setTool(nextTool)
  }

  function setInteractionMode(next) {
    if (next === interaction) return
    if (next === 'view') {
      drawingRef.current = false
      if (draftRef.current) finishTextDraft()
      textMoveRef.current = null
      setMovingNoteId(null)
    }
    setInteraction(next)
  }

  function setMode(nextMode) {
    if (nextMode === mode) return
    if (draftRef.current) finishTextDraft()
    onChange({
      ...pad,
      mode: nextMode,
      updatedAt: new Date().toISOString(),
    })
  }

  function commit(nextMarks, extras = {}) {
    marksRef.current = nextMarks
    const canvas = canvasRef.current
    if (canvas) {
      drawPad(canvas.getContext('2d'), nextMarks, canvas.width, canvas.height)
    }
    const preview = canvas ? canvas.toDataURL('image/png') : pad.preview
    onChange({
      ...pad,
      strokes: nextMarks,
      preview,
      height: liveHeight,
      mode,
      updatedAt: new Date().toISOString(),
      ...extras,
    })
    setDirty((value) => value + 1)
  }

  function updateNoteBody(noteBody) {
    onChange({
      ...pad,
      noteBody,
      mode: 'text',
      height: liveHeight,
      updatedAt: new Date().toISOString(),
    })
  }

  function beginResize(event) {
    if (!active || !canWrite) return
    event.preventDefault()
    event.stopPropagation()
    finishTextDraft()
    const canvas = canvasRef.current
    const displayWidth =
      canvas?.getBoundingClientRect().width ||
      surfaceRef.current?.getBoundingClientRect().width ||
      CANVAS_WIDTH
    const scale = isSketch ? displayWidth / CANVAS_WIDTH : 1
    resizeRef.current = { startY: event.clientY, startHeight: liveHeight, current: liveHeight, scale }

    function onMove(moveEvent) {
      if (!resizeRef.current) return
      const delta = (moveEvent.clientY - resizeRef.current.startY) / resizeRef.current.scale
      const next = clampHeight(resizeRef.current.startHeight + delta)
      resizeRef.current.current = next
      setLiveHeight(next)
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      if (!resizeRef.current) return
      const next = clampHeight(resizeRef.current.current)
      resizeRef.current = null
      setLiveHeight(next)
      const canvas = canvasRef.current
      if (isSketch && canvas) {
        canvas.height = next
        canvas.width = CANVAS_WIDTH
        drawPad(canvas.getContext('2d'), marksRef.current, CANVAS_WIDTH, next)
      }
      const preview = isSketch && canvas ? canvas.toDataURL('image/png') : pad.preview
      onChange({
        ...pad,
        strokes: marksRef.current,
        preview,
        height: next,
        mode,
        updatedAt: new Date().toISOString(),
      })
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  function finishTextDraft(nextDraft = draftRef.current) {
    if (!nextDraft) return
    const text = (nextDraft.text || '').replace(/\s+$/u, '')
    const title = (nextDraft.title || '').trim()
    const description = (nextDraft.description || '').trim()
    setDraft(null)
    draftRef.current = null

    if (!text && !title && !description) {
      if (nextDraft.existing) {
        commit(marksRef.current.filter((mark) => mark.id !== nextDraft.id))
      } else {
        const canvas = canvasRef.current
        if (canvas) {
          drawPad(canvas.getContext('2d'), marksRef.current, canvas.width, canvas.height)
        }
      }
      return
    }

    const mark = {
      id: nextDraft.id,
      tool: 'text',
      color: nextDraft.color,
      size: nextDraft.size,
      x: nextDraft.x,
      y: nextDraft.y,
      title,
      description,
      text,
    }

    if (nextDraft.existing) {
      commit(marksRef.current.map((item) => (item.id === mark.id ? mark : item)))
    } else {
      commit([...marksRef.current, mark])
    }
  }

  function clampNotePosition(x, y, mark = null) {
    const canvas = canvasRef.current
    let maxX = CANVAS_WIDTH - 40
    let maxY = liveHeight - 40
    if (canvas && mark) {
      const { width, height } = measureTextBlock(canvas.getContext('2d'), mark)
      maxX = Math.max(16, CANVAS_WIDTH - width - 8)
      maxY = Math.max(16, liveHeight - height - 8)
    }
    return {
      x: Math.max(16, Math.min(x, maxX)),
      y: Math.max(16, Math.min(y, maxY)),
    }
  }

  function startTextAt(point, existing = null) {
    const nextDraft = existing
      ? {
          id: existing.id,
          x: existing.x,
          y: existing.y,
          title: existing.title || '',
          description: existing.description || '',
          text: existing.text || '',
          color: existing.color,
          size: existing.size,
          existing: true,
        }
      : {
          id: crypto.randomUUID(),
          x: Math.max(16, Math.min(point.x, CANVAS_WIDTH - 40)),
          y: Math.max(16, Math.min(point.y, liveHeight - 40)),
          title: '',
          description: '',
          text: '',
          color,
          size,
          existing: false,
        }

    if (existing) {
      setColor(existing.color)
      setSize(existing.size)
    }

    setDraft(nextDraft)
    draftRef.current = nextDraft
  }

  function updatePadMeta(field, value) {
    onChange({
      ...pad,
      [field]: value,
      mode,
      updatedAt: new Date().toISOString(),
    })
  }

  function beginNoteMove(event, mark, point) {
    event.preventDefault()
    const canvas = canvasRef.current
    canvas.setPointerCapture?.(event.pointerId)
    textMoveRef.current = {
      id: mark.id,
      startX: point.x,
      startY: point.y,
      origX: mark.x,
      origY: mark.y,
      moved: false,
      mark,
    }
    setMovingNoteId(mark.id)
  }

  function moveNote(event) {
    if (!textMoveRef.current || !active) return
    event.preventDefault()
    const canvas = canvasRef.current
    const point = pointFromEvent(event, canvas)
    const drag = textMoveRef.current
    const dx = point.x - drag.startX
    const dy = point.y - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) < 4) return
    drag.moved = true
    const nextPos = clampNotePosition(drag.origX + dx, drag.origY + dy, drag.mark)
    const next = marksRef.current.map((item) =>
      item.id === drag.id ? { ...item, x: nextPos.x, y: nextPos.y } : item,
    )
    marksRef.current = next
    drawPad(canvas.getContext('2d'), next, canvas.width, canvas.height)
  }

  function endNoteMove() {
    const drag = textMoveRef.current
    if (!drag) return false
    textMoveRef.current = null
    setMovingNoteId(null)
    if (drag.moved) {
      commit(marksRef.current)
      return true
    }
    const mark = marksRef.current.find((item) => item.id === drag.id)
    if (mark) startTextAt({ x: mark.x, y: mark.y }, mark)
    return true
  }

  function beginDraftMove(event) {
    if (!draft) return
    event.preventDefault()
    event.stopPropagation()
    const canvas = canvasRef.current
    const point = pointFromEvent(event, canvas)
    textMoveRef.current = {
      id: draft.id,
      startX: point.x,
      startY: point.y,
      origX: draft.x,
      origY: draft.y,
      moved: false,
      draft: true,
    }

    function onMove(moveEvent) {
      if (!textMoveRef.current?.draft) return
      const nextPoint = pointFromEvent(moveEvent, canvas)
      const drag = textMoveRef.current
      const nextPos = clampNotePosition(
        drag.origX + (nextPoint.x - drag.startX),
        drag.origY + (nextPoint.y - drag.startY),
      )
      drag.moved = true
      updateDraft(nextPos)
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      textMoveRef.current = null
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  function start(event) {
    if (!active || !canWrite) return
    event.preventDefault()
    const canvas = canvasRef.current
    const point = pointFromEvent(event, canvas)

    if (tool === 'text') {
      if (draft) finishTextDraft()
      const ctx = canvas.getContext('2d')
      const existing = hitTestText(ctx, marksRef.current, point)
      if (existing) {
        beginNoteMove(event, existing, point)
        return
      }
      startTextAt(point)
      return
    }

    if (draft) finishTextDraft()
    canvas.setPointerCapture?.(event.pointerId)
    const rect = canvas.getBoundingClientRect()
    drawRectRef.current = rect
    const startPoint = pointFromEvent(event, canvas, rect)
    drawingRef.current = true
    const stroke = {
      id: crypto.randomUUID(),
      tool,
      color,
      size,
      points: [startPoint],
    }
    activeStrokeRef.current = stroke
    marksRef.current = [...marksRef.current, stroke]
    const ctx = canvas.getContext('2d')
    drawStrokeSegment(ctx, stroke, startPoint, startPoint)
  }

  function move(event) {
    if (!active || !canWrite) return
    if (textMoveRef.current && !textMoveRef.current.draft) {
      moveNote(event)
      return
    }
    if (!drawingRef.current || tool === 'text') return
    event.preventDefault()
    const canvas = canvasRef.current
    const stroke = activeStrokeRef.current
    if (!canvas || !stroke) return
    const rect = drawRectRef.current || canvas.getBoundingClientRect()
    const ctx = canvas.getContext('2d')
    const events = event.nativeEvent?.getCoalescedEvents?.()
    const list = events && events.length ? events : [event]
    for (const item of list) {
      const point = pointFromEvent(item, canvas, rect)
      const prev = stroke.points[stroke.points.length - 1]
      stroke.points.push(point)
      drawStrokeSegment(ctx, stroke, prev, point)
    }
  }

  function end() {
    if (endNoteMove()) return
    if (!drawingRef.current) return
    drawingRef.current = false
    drawRectRef.current = null
    activeStrokeRef.current = null
    commit([...marksRef.current])
  }

  function undo() {
    if (draft) {
      setDraft(null)
      draftRef.current = null
      return
    }
    if (!marksRef.current.length) return
    commit(marksRef.current.slice(0, -1))
  }

  function clearPad() {
    setDraft(null)
    draftRef.current = null
    if (isSketch) commit([])
    else {
      onChange({
        ...pad,
        noteBody: '',
        updatedAt: new Date().toISOString(),
      })
    }
  }

  function runConfirmedAction() {
    if (confirmAction === 'clear') clearPad()
    if (confirmAction === 'delete') onDelete?.(pad)
    setConfirmAction(null)
  }

  function updateDraft(patch) {
    setDraft((current) => {
      if (!current) return current
      const next = { ...current, ...patch }
      draftRef.current = next
      return next
    })
  }

  const scale = surfaceSize.width / CANVAS_WIDTH
  const draftFontSize = draft ? fontSizeFor(draft.size) * scale : 16

  return (
    <article
      className={`pad ${active ? 'is-active' : ''} is-${mode} ${canWrite ? 'is-writing' : 'is-viewing'}`}
    >
      <header className="pad-meta">
        <div className="pad-meta-left">
          {onMovePointerDown ? (
            <button
              type="button"
              className="pad-move"
              aria-label="Move sketch pad"
              title="Drag to reorder"
              onPointerDown={onMovePointerDown}
            >
              <span aria-hidden="true" />
              <span aria-hidden="true" />
              <span aria-hidden="true" />
            </button>
          ) : null}
          <div className="pad-identity">
            <input
              className="pad-title"
              value={pad.title || ''}
              placeholder={isSketch ? 'Sketch pad title' : 'Note title'}
              aria-label={isSketch ? 'Sketch pad title' : 'Note title'}
              onChange={(event) => updatePadMeta('title', event.target.value)}
            />
            <input
              className="pad-description"
              value={pad.description || ''}
              placeholder="Short description"
              aria-label="Pad description"
              onChange={(event) => updatePadMeta('description', event.target.value)}
            />
            {pad.libraryRef ? (
              <button
                type="button"
                className="library-ref-chip"
                onClick={() => onOpenLibrary?.(pad.libraryRef)}
              >
                {libraryRefLabel(pad.libraryRef)} · open content
              </button>
            ) : null}
            <time dateTime={pad.createdAt}>
              {new Date(pad.createdAt).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </time>
          </div>
        </div>
        <div className="sync-action-group pad-sync-actions">
          {canDelete && onDelete ? (
            <button
              type="button"
              className="delete pad-delete"
              onClick={() => setConfirmAction('delete')}
            >
              Delete pad
            </button>
          ) : null}
        </div>
      </header>

      {isSketch ? (
        <div
          ref={surfaceRef}
          className={`pad-surface ${tool === 'text' ? 'is-typing' : ''} ${movingNoteId ? 'is-moving-note' : ''} ${
            canWrite ? 'is-writing' : 'is-viewing'
          }`}
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={liveHeight}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          />
          {draft && canWrite ? (
            <div
              className="pad-text-editor"
              style={{
                left: `${(draft.x / CANVAS_WIDTH) * 100}%`,
                top: `${(draft.y / liveHeight) * 100}%`,
                color: draft.color,
                minWidth: `${Math.max(160, 8 * draftFontSize)}px`,
              }}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) finishTextDraft()
              }}
            >
              <button
                type="button"
                className="note-move"
                aria-label="Move note"
                title="Drag to move note"
                onPointerDown={beginDraftMove}
                onMouseDown={(event) => event.preventDefault()}
              >
                <span aria-hidden="true" />
              </button>
              <input
                ref={noteTitleRef}
                className="note-title-input"
                value={draft.title}
                placeholder="Note title"
                aria-label="Canvas note title"
                onChange={(event) => updateDraft({ title: event.target.value })}
                onPointerDown={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    setDraft(null)
                    draftRef.current = null
                  }
                }}
              />
              <input
                className="note-description-input"
                value={draft.description}
                placeholder="Short description"
                aria-label="Canvas note description"
                onChange={(event) => updateDraft({ description: event.target.value })}
                onPointerDown={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    setDraft(null)
                    draftRef.current = null
                  }
                }}
              />
              <textarea
                ref={textInputRef}
                className="pad-text-input"
                value={draft.text}
                placeholder="Note body"
                aria-label="Canvas note body"
                style={{
                  color: draft.color,
                  fontSize: `${draftFontSize}px`,
                  lineHeight: 1.35,
                }}
                onChange={(event) => updateDraft({ text: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    setDraft(null)
                    draftRef.current = null
                  }
                  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                    event.preventDefault()
                    finishTextDraft()
                  }
                }}
                onPointerDown={(event) => event.stopPropagation()}
              />
            </div>
          ) : null}
          {canWrite ? (
            <button
              type="button"
              className="pad-resize"
              aria-label="Adjust pad height"
              title="Drag to extend or shrink"
              onPointerDown={beginResize}
            >
              <span aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : (
        <div
          className={`pad-note ${canWrite ? 'is-writing' : 'is-viewing'}`}
          style={{ minHeight: liveHeight }}
        >
          <textarea
            className="pad-note-body"
            value={pad.noteBody || ''}
            placeholder={canWrite ? 'Write a normal note…' : 'Switch to Write to edit this note.'}
            aria-label="Note body"
            readOnly={!canWrite}
            style={{ minHeight: Math.max(liveHeight - 28, 160) }}
            onChange={(event) => updateNoteBody(event.target.value)}
          />
          {canWrite ? (
            <button
              type="button"
              className="pad-resize"
              aria-label="Adjust pad height"
              title="Drag to extend or shrink"
              onPointerDown={beginResize}
            >
              <span aria-hidden="true" />
            </button>
          ) : null}
        </div>
      )}

      <div className="pad-tools pad-tools-base" aria-label="Pad writing settings">
        <div className="pad-mode-switch" role="tablist" aria-label="Pad mode">
          <button
            type="button"
            role="tab"
            className={isSketch ? 'on' : ''}
            aria-selected={isSketch}
            onClick={() => setMode('sketch')}
          >
            Sketch
          </button>
          <button
            type="button"
            role="tab"
            className={!isSketch ? 'on' : ''}
            aria-selected={!isSketch}
            onClick={() => setMode('text')}
          >
            Text
          </button>
        </div>
        <div className="pad-mode-switch" role="tablist" aria-label="Interaction mode">
          <button
            type="button"
            role="tab"
            className={!canWrite ? 'on' : ''}
            aria-selected={!canWrite}
            onClick={() => setInteractionMode('view')}
          >
            View
          </button>
          <button
            type="button"
            role="tab"
            className={canWrite ? 'on' : ''}
            aria-selected={canWrite}
            onClick={() => setInteractionMode('write')}
          >
            Write
          </button>
        </div>
        {isSketch && canWrite ? (
          <>
            <button type="button" className={tool === 'pen' ? 'on' : ''} onClick={() => selectTool('pen')}>
              Pen
            </button>
            <button type="button" className={tool === 'text' ? 'on' : ''} onClick={() => selectTool('text')}>
              Type
            </button>
            <button type="button" className={tool === 'eraser' ? 'on' : ''} onClick={() => selectTool('eraser')}>
              Eraser
            </button>
            <div className="swatches">
              {COLORS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`swatch ${color === item.value && tool !== 'eraser' ? 'on' : ''}`}
                  style={{ '--ink': item.value }}
                  aria-label={item.label}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    if (tool === 'eraser') selectTool('pen')
                    setColor(item.value)
                    if (draftRef.current) updateDraft({ color: item.value })
                  }}
                />
              ))}
            </div>
            <label className="size" onMouseDown={(event) => event.preventDefault()}>
              <span>{tool === 'text' ? 'Size' : 'Width'}</span>
              <input
                type="range"
                min="1"
                max="18"
                value={size}
                onChange={(event) => {
                  const nextSize = Number(event.target.value)
                  setSize(nextSize)
                  if (draftRef.current) updateDraft({ size: nextSize })
                }}
              />
            </label>
            <button type="button" onClick={undo} disabled={!pad.strokes?.length && !draft}>
              Undo
            </button>
            <button
              type="button"
              className="ghost"
              onClick={() => setConfirmAction('clear')}
              disabled={!hasContent}
            >
              Clear
            </button>
          </>
        ) : null}
        {!isSketch && canWrite ? (
          <button
            type="button"
            className="ghost"
            onClick={() => setConfirmAction('clear')}
            disabled={!hasContent}
          >
            Clear
          </button>
        ) : null}
        {canSync && (onSave || onRefresh) ? (
          <div className="sync-action-group pad-base-sync">
            {onSave ? (
              <SyncActionButton
                kind="save"
                className="sync-action-compact"
                idleLabel="Save pad"
                status={saveStatus}
                onClick={onSave}
              />
            ) : null}
            {onRefresh ? (
              <SyncActionButton
                kind="refresh"
                className="sync-action-compact"
                idleLabel="Refresh pad"
                status={refreshStatus}
                onClick={onRefresh}
              />
            ) : null}
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction === 'delete' ? 'Delete pad?' : 'Clear pad?'}
        description={
          confirmAction === 'delete'
            ? `“${pad.title?.trim() || 'This pad'}” will be removed from the page. This can’t be undone.`
            : 'All ink and notes on this pad will be wiped. This can’t be undone.'
        }
        confirmLabel={confirmAction === 'delete' ? 'Delete' : 'Clear'}
        onCancel={() => setConfirmAction(null)}
        onConfirm={runConfirmedAction}
        titleId={`pad-${pad.id}-confirm-title`}
        descriptionId={`pad-${pad.id}-confirm-desc`}
      />
    </article>
  )
}
