const KEY = 'inkline.pages.v1'

export const DEFAULT_PAD_HEIGHT = 420
export const MIN_PAD_HEIGHT = 240
export const MAX_PAD_HEIGHT = 2400

function blankPad() {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    title: '',
    description: '',
    mode: 'sketch',
    noteBody: '',
    strokes: [],
    preview: null,
    height: DEFAULT_PAD_HEIGHT,
  }
}

function blankTodo(text = '') {
  return {
    id: crypto.randomUUID(),
    text,
    done: false,
    padId: null,
    reminderAt: null,
    createdAt: new Date().toISOString(),
  }
}

function blankPage(title = 'Untitled') {
  return {
    id: crypto.randomUUID(),
    title,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    pads: [blankPad()],
    todos: [],
    todoDescription: '',
  }
}

function normalizePad(pad) {
  return {
    ...pad,
    title: pad.title || '',
    description: pad.description || '',
    mode: pad.mode === 'text' ? 'text' : 'sketch',
    noteBody: pad.noteBody || '',
    height: pad.height || DEFAULT_PAD_HEIGHT,
    strokes: Array.isArray(pad.strokes) ? pad.strokes : [],
    libraryRef: pad.libraryRef || null,
    prayerPad: Boolean(pad.prayerPad),
  }
}

function normalizeReminderAt(value) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

function normalizeTodo(todo) {
  return {
    ...todo,
    text: todo.text || '',
    done: Boolean(todo.done),
    padId: todo.padId || null,
    reminderAt: normalizeReminderAt(todo.reminderAt),
  }
}

function normalizePage(page) {
  return {
    ...page,
    pads: (Array.isArray(page.pads) ? page.pads : [blankPad()]).map(normalizePad),
    todos: (Array.isArray(page.todos) ? page.todos : []).map(normalizeTodo),
    todoDescription: page.todoDescription || '',
    libraryPage: Boolean(page.libraryPage),
    prayersPage: Boolean(page.prayersPage),
  }
}

export function loadPages() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return [blankPage('First page')]
    const pages = JSON.parse(raw)
    if (!Array.isArray(pages) || !pages.length) return [blankPage('First page')]
    return pages.map(normalizePage)
  } catch {
    return [blankPage('First page')]
  }
}

export function savePages(pages) {
  localStorage.setItem(KEY, JSON.stringify(pages))
}

export function createPage(title) {
  return blankPage(title)
}

export function createPad() {
  return blankPad()
}

export function createTodo(text = '') {
  return blankTodo(text)
}

export function padLabel(pad, index = 0) {
  const title = pad?.title?.trim()
  if (title) return title
  return pad?.mode === 'text' ? `Note ${index + 1}` : `Sketch pad ${index + 1}`
}

export function toDatetimeLocalValue(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function fromDatetimeLocalValue(value) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

export function formatReminder(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
