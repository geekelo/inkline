import { useState } from 'react'
import { createTodo, padLabel } from '../lib/storage'

export default function TodoList({
  todos = [],
  description = '',
  pads = [],
  onChange,
  onDescriptionChange,
  onOpenPad,
}) {
  const [pendingDelete, setPendingDelete] = useState(null)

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

  const remaining = todos.filter((todo) => !todo.done).length
  const doneCount = todos.length - remaining
  const percentComplete = todos.length ? Math.round((doneCount / todos.length) * 100) : 0

  return (
    <section className="todo-panel" aria-label="Todo list">
      <div className="todo-heading">
        <h2>To-dos</h2>
        <span>
          {todos.length
            ? `${percentComplete}% complete · ${remaining} open`
            : 'Capture next steps'}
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
            <li key={todo.id} className={`todo-item ${todo.done ? 'is-done' : ''}`}>
              <button
                type="button"
                className="todo-check"
                aria-label={todo.done ? 'Mark as not done' : 'Mark as done'}
                aria-pressed={todo.done}
                onClick={() => patch(todo.id, { done: !todo.done })}
              />
              <div className="todo-main">
                <input
                  className="todo-text"
                  value={todo.text}
                  aria-label="Todo text"
                  onChange={(event) => patch(todo.id, { text: event.target.value })}
                />
                <div className="todo-meta">
                  <label className="todo-pad-link">
                    <span>Sketch pad</span>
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
                  aria-label="Move todo up"
                  disabled={index === 0}
                  onClick={() => move(todo.id, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="ghost"
                  aria-label="Move todo down"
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
