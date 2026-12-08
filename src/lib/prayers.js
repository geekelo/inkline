import { createPad, createPage } from './storage'

const KEY = 'inkline.prayers.v1'

function blankState() {
  return {
    prayers: [],
  }
}

function normalizePrayer(prayer) {
  if (!prayer || typeof prayer !== 'object') return null
  const status =
    prayer.status === 'praying' || prayer.status === 'done' ? prayer.status : 'idle'
  return {
    id: prayer.id || crypto.randomUUID(),
    title: (prayer.title || '').trim() || 'Untitled prayer',
    status,
    timesPrayed: Math.max(0, Number(prayer.timesPrayed) || 0),
    pageId: prayer.pageId || null,
    padId: prayer.padId || null,
    createdAt: prayer.createdAt || new Date().toISOString(),
    updatedAt: prayer.updatedAt || prayer.createdAt || new Date().toISOString(),
  }
}

export function normalizePrayers(raw) {
  const base = blankState()
  if (!raw || typeof raw !== 'object') return base
  return {
    prayers: (Array.isArray(raw.prayers) ? raw.prayers : []).map(normalizePrayer).filter(Boolean),
  }
}

export function loadPrayers() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return blankState()
    return normalizePrayers(JSON.parse(raw))
  } catch {
    return blankState()
  }
}

export function savePrayers(prayers) {
  localStorage.setItem(KEY, JSON.stringify(prayers))
}

export function ensurePrayersPage(pages) {
  const existing = pages.find((page) => page.prayersPage)
  if (existing) return { pages, page: existing }
  const page = {
    ...createPage('Prayers'),
    prayersPage: true,
    todoDescription: 'A pad for each prayer in your schedule.',
    pads: [],
  }
  return { pages: [page, ...pages], page }
}

export function addPrayerPad(pages, title) {
  const ensured = ensurePrayersPage(pages)
  const label = (title || '').trim() || 'Untitled prayer'
  const pad = {
    ...createPad(),
    title: label,
    description: 'Prayer pad',
    prayerPad: true,
  }
  const page = {
    ...ensured.page,
    updatedAt: new Date().toISOString(),
    pads: [...(ensured.page.pads || []), pad],
  }
  const nextPages = ensured.pages.map((item) => (item.id === page.id ? page : item))
  return { pages: nextPages, page, pad }
}

export function createPrayer({ title, pageId, padId }) {
  return normalizePrayer({
    id: crypto.randomUUID(),
    title,
    status: 'idle',
    timesPrayed: 0,
    pageId,
    padId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  })
}

export function addPrayer(state, input) {
  const prayer = createPrayer(input)
  if (!prayer) return state
  return {
    ...state,
    prayers: [prayer, ...state.prayers],
  }
}

export function updatePrayer(state, id, patch) {
  return {
    ...state,
    prayers: state.prayers.map((prayer) =>
      prayer.id === id
        ? normalizePrayer({
            ...prayer,
            ...patch,
            updatedAt: new Date().toISOString(),
          })
        : prayer,
    ),
  }
}

export function removePrayer(state, id) {
  return {
    ...state,
    prayers: state.prayers.filter((prayer) => prayer.id !== id),
  }
}

export function setPrayerStatus(state, id, status) {
  const prayer = state.prayers.find((item) => item.id === id)
  if (!prayer) return state
  const next = { status }
  if (status === 'done' && prayer.status !== 'done') {
    next.timesPrayed = prayer.timesPrayed + 1
  }
  return updatePrayer(state, id, next)
}

export function bumpPrayerCount(state, id, delta = 1) {
  const prayer = state.prayers.find((item) => item.id === id)
  if (!prayer) return state
  return updatePrayer(state, id, {
    timesPrayed: Math.max(0, prayer.timesPrayed + delta),
  })
}
