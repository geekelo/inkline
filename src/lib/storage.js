const KEY = 'inkline.pages.v1'

function blankPad() {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    strokes: [],
    preview: null,
  }
}

function blankPage(title = 'Untitled') {
  return {
    id: crypto.randomUUID(),
    title,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    pads: [blankPad()],
  }
}

export function loadPages() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return [blankPage('First page')]
    const pages = JSON.parse(raw)
    return Array.isArray(pages) && pages.length ? pages : [blankPage('First page')]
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
