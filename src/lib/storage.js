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

export function normalizePad(pad) {
  if (!pad || typeof pad !== 'object') return null
  return {
    ...pad,
    id: pad.id || crypto.randomUUID(),
    title: pad.title || '',
    description: pad.description || '',
    mode: pad.mode === 'text' ? 'text' : 'sketch',
    noteBody: pad.noteBody || '',
    height: pad.height || DEFAULT_PAD_HEIGHT,
    strokes: Array.isArray(pad.strokes) ? pad.strokes : [],
    preview: pad.preview || null,
    libraryRef: pad.libraryRef || null,
    prayerPad: Boolean(pad.prayerPad),
    createdAt: pad.createdAt || new Date().toISOString(),
  }
}

function normalizeReminderAt(value) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

function normalizeTodo(todo) {
  if (!todo || typeof todo !== 'object') return null
  return {
    ...todo,
    id: todo.id || crypto.randomUUID(),
    text: todo.text || '',
    done: Boolean(todo.done),
    padId: todo.padId || null,
    reminderAt: normalizeReminderAt(todo.reminderAt),
  }
}

export function normalizePage(page) {
  if (!page || typeof page !== 'object') return blankPage('Untitled')
  const pads = (Array.isArray(page.pads) ? page.pads : [])
    .map(normalizePad)
    .filter(Boolean)
  return {
    ...page,
    id: page.id || crypto.randomUUID(),
    title: page.title || 'Untitled',
    pads: pads.length ? pads : [blankPad()],
    todos: (Array.isArray(page.todos) ? page.todos : []).map(normalizeTodo).filter(Boolean),
    todoDescription: page.todoDescription || page.todo_description || '',
    libraryPage: Boolean(page.libraryPage),
    prayersPage: Boolean(page.prayersPage),
    sharedEmails: Array.isArray(page.sharedEmails) ? page.sharedEmails : [],
    ownerEmail: page.ownerEmail || null,
    sharedWithMe: Boolean(page.sharedWithMe),
    createdAt: page.createdAt || new Date().toISOString(),
    updatedAt: page.updatedAt || page.createdAt || new Date().toISOString(),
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
  try {
    localStorage.setItem(KEY, JSON.stringify(pages))
  } catch {
    // Quota / private mode should not blank the app.
  }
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
