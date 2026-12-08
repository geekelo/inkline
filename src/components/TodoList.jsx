import { useRef, useState } from 'react'
import { ensureNotificationPermission } from '../lib/reminders'
import {
  createTodo,
  formatReminder,
  fromDatetimeLocalValue,
  padLabel,
  toDatetimeLocalValue,
} from '../lib/storage'

export default function TodoList({
  todos = [],
  description = '',
  pads = [],
  onChange,
  onDescriptionChange,
  onOpenPad,
}) {
  const [pendingDelete, setPendingDelete] = useState(null)
  const [draggingId, setDraggingId] = useState(null)
  const [dragOverId, setDragOverId] = useState(null)
  const dragRef = useRef(null)
  const dragOverRef = useRef(null)

  function update(next) {
    onChange(next)
  }

  function addTodo(event) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const value = data.get('todo')?.toString().trim()
    if (!value) return
    const padId = data.get('padId')?.toString() || null
    update([...todos, { ...createTodo(value), padId: padId || null }])
    form.reset()
  }

  function patch(id, changes) {
    update(
      todos.map((todo) =>
        todo.id === id
          ? { ...todo, ...changes, updatedAt: new Date().toISOString() }
          : todo,
      ),
    )
  }

  async function setReminder(id, value) {
    const reminderAt = fromDatetimeLocalValue(value)
    if (reminderAt) await ensureNotificationPermission()
    patch(id, { reminderAt })
  }

  function requestRemove(todo) {
    setPendingDelete({
      id: todo.id,
      title: todo.text || 'Untitled to-do',
    })
  }

  function confirmRemove() {
    if (!pendingDelete) return
    const id = pendingDelete.id
    setPendingDelete(null)
    update(todos.filter((todo) => todo.id !== id))
  }

  function cancelRemove() {
    setPendingDelete(null)
  }

  function move(id, direction) {
    const index = todos.findIndex((todo) => todo.id === id)
    const nextIndex = index + direction
    if (index < 0 || nextIndex < 0 || nextIndex >= todos.length) return
    const next = [...todos]
    const [item] = next.splice(index, 1)
    next.splice(nextIndex, 0, item)
    update(next)
  }

  function reorder(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return
    const fromIndex = todos.findIndex((todo) => todo.id === fromId)
    const toIndex = todos.findIndex((todo) => todo.id === toId)
    if (fromIndex < 0 || toIndex < 0) return
    const next = [...todos]
    const [item] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, item)
    update(next)
  }

  function beginDrag(event, todoId) {
    event.preventDefault()
    event.stopPropagation()
    dragRef.current = { id: todoId }
    dragOverRef.current = todoId
    setDraggingId(todoId)
    setDragOverId(todoId)

    function onMove(moveEvent) {
      const el = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)
      const item = el?.closest?.('[data-todo-id]')
      if (!item?.dataset.todoId) return
      dragOverRef.current = item.dataset.todoId
      setDragOverId(item.dataset.todoId)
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
      reorder(fromId, toId)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const remaining = todos.filter((todo) => !todo.done).length
  const doneCount = todos.length - remaining
  const percentComplete = todos.length ? Math.round((doneCount / todos.length) * 100) : 0

  return (
    <section className="todo-panel" aria-label="Todo list">
      <div className="todo-heading">
        <h2>To-dos</h2>
        <span>
          {todos.length
            ? `${percentComplete}% complete · ${remaining} open · top is highest priority`
            : 'Capture next steps · drag to set priority'}
        </span>
      </div>

      {todos.length ? (
        <div className="todo-progress" aria-label={`${percentComplete}% complete`}>
          <div className="progress-track" aria-hidden="true">
            <span style={{ width: `${percentComplete}%` }} />
          </div>
          <span>
            {doneCount}/{todos.length} done
          </span>
        </div>
      ) : null}

      <textarea
        className="todo-list-description"
        value={description}
        placeholder="Optional description for this list"
        aria-label="Todo list description"
        rows={2}
        onChange={(event) => onDescriptionChange?.(event.target.value)}
      />

      <ul className="todo-list">
        {todos.map((todo, index) => {
          const linkedPad = pads.find((pad) => pad.id === todo.padId)
          const linkedIndex = pads.findIndex((pad) => pad.id === todo.padId)
          return (
            <li
              key={todo.id}
              data-todo-id={todo.id}
              className={`todo-item ${todo.done ? 'is-done' : ''} ${
                draggingId === todo.id ? 'is-dragging' : ''
              } ${dragOverId === todo.id && draggingId !== todo.id ? 'is-drop-target' : ''}`}
            >
              <button
                type="button"
                className="todo-move"
                aria-label="Drag to change priority"
                title="Drag to reorder · top is highest priority"
                onPointerDown={(event) => beginDrag(event, todo.id)}
              >
                <span aria-hidden="true" />
                <span aria-hidden="true" />
                <span aria-hidden="true" />
              </button>
              <button
                type="button"
                className="todo-check"
                aria-label={todo.done ? 'Mark as not done' : 'Mark as done'}
                aria-pressed={todo.done}
                onClick={() => patch(todo.id, { done: !todo.done })}
              />
              <div className="todo-main">
                <div className="todo-priority-row">
                  <span className="todo-priority" aria-label={`Priority ${index + 1}`}>
                    P{index + 1}
                  </span>
                  <input
                    className="todo-text"
                    value={todo.text}
                    aria-label="Todo text"
                    onChange={(event) => patch(todo.id, { text: event.target.value })}
                  />
                </div>
                <div className="todo-meta">
                  <label className="todo-pad-link">
                    <span>Pad</span>
                    <select
                      value={todo.padId || ''}
                      aria-label="Linked sketch pad"
                      onChange={(event) => patch(todo.id, { padId: event.target.value || null })}
                    >
                      <option value="">None</option>
                      {pads.map((pad, padIndex) => (
                        <option key={pad.id} value={pad.id}>
                          {padLabel(pad, padIndex)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="todo-reminder">
                    <span>Reminder</span>
                    <input
                      type="datetime-local"
                      value={toDatetimeLocalValue(todo.reminderAt)}
                      aria-label="Optional reminder"
                      onChange={(event) => setReminder(todo.id, event.target.value)}
                    />
                  </label>
                  {todo.reminderAt ? (
                    <button
                      type="button"
                      className="ghost todo-jump"
                      onClick={() => patch(todo.id, { reminderAt: null })}
                    >
                      Clear · {formatReminder(todo.reminderAt)}
                    </button>
                  ) : (
                    <span className="todo-reminder-hint">Optional</span>
                  )}
                  {linkedPad && onOpenPad ? (
                    <button type="button" className="ghost todo-jump" onClick={() => onOpenPad(todo.padId)}>
                      Open {padLabel(linkedPad, linkedIndex)}
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="todo-actions">
                <button
                  type="button"
                  className="ghost"
                  aria-label="Raise priority"
                  disabled={index === 0}
                  onClick={() => move(todo.id, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="ghost"
                  aria-label="Lower priority"
                  disabled={index === todos.length - 1}
                  onClick={() => move(todo.id, 1)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="delete todo-delete"
                  aria-label="Delete todo"
                  onClick={() => requestRemove(todo)}
                >
                  Delete
                </button>
              </div>
            </li>
          )
        })}
      </ul>

      <form className="todo-add" onSubmit={addTodo}>
        <input name="todo" placeholder="Add a to-do" aria-label="New to-do" autoComplete="off" />
        <select name="padId" aria-label="Link to sketch pad" defaultValue="">
          <option value="">No pad</option>
          {pads.map((pad, padIndex) => (
            <option key={pad.id} value={pad.id}>
              {padLabel(pad, padIndex)}
            </option>
          ))}
        </select>
        <button type="submit" className="primary">
          Add
        </button>
      </form>

      {pendingDelete ? (
        <div
          className="confirm-backdrop"
          role="presentation"
          onClick={cancelRemove}
          onKeyDown={(event) => {
            if (event.key === 'Escape') cancelRemove()
          }}
        >
          <div
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-todo-title"
            aria-describedby="delete-todo-desc"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="delete-todo-title">Delete to-do?</h2>
            <p id="delete-todo-desc">
              “{pendingDelete.title}” will be removed. This can’t be undone.
            </p>
            <div className="confirm-actions">
              <button type="button" className="ghost" onClick={cancelRemove}>
                Cancel
              </button>
              <button type="button" className="confirm-danger" onClick={confirmRemove}>
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
