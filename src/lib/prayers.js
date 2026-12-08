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

export function sortPrayersPrayingFirst(prayers = []) {
  const praying = []
  const rest = []
  for (const prayer of prayers) {
    if (prayer?.status === 'praying') praying.push(prayer)
    else rest.push(prayer)
  }
  return [...praying, ...rest]
}

export function normalizePrayers(raw) {
  const base = blankState()
  if (!raw || typeof raw !== 'object') return base
  return {
    prayers: sortPrayersPrayingFirst(
      (Array.isArray(raw.prayers) ? raw.prayers : []).map(normalizePrayer).filter(Boolean),
    ),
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
  try {
    localStorage.setItem(KEY, JSON.stringify(prayers))
  } catch {
    // ignore quota / private mode
  }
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
    prayers: sortPrayersPrayingFirst([prayer, ...state.prayers]),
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
  const updated = updatePrayer(state, id, next)
  return {
    ...updated,
    prayers: sortPrayersPrayingFirst(updated.prayers),
  }
}

export function bumpPrayerCount(state, id, delta = 1) {
  const prayer = state.prayers.find((item) => item.id === id)
  if (!prayer) return state
  return updatePrayer(state, id, {
    timesPrayed: Math.max(0, prayer.timesPrayed + delta),
  })
}

export function reorderPrayers(state, fromId, toId) {
  if (!fromId || !toId || fromId === toId) return state
  const list = [...(state.prayers || [])]
  const fromIndex = list.findIndex((item) => item.id === fromId)
  const toIndex = list.findIndex((item) => item.id === toId)
  if (fromIndex < 0 || toIndex < 0) return state
  const [item] = list.splice(fromIndex, 1)
  list.splice(toIndex, 0, item)
  return {
    ...state,
    prayers: sortPrayersPrayingFirst(list),
  }
}

export function movePrayer(state, id, direction) {
  const list = sortPrayersPrayingFirst(state.prayers || [])
  const index = list.findIndex((item) => item.id === id)
  const nextIndex = index + direction
  if (index < 0 || nextIndex < 0 || nextIndex >= list.length) return state
  const current = list[index]
  const neighbor = list[nextIndex]
  // Keep praying items ahead of inactive ones.
  if (current.status === 'praying' && neighbor.status !== 'praying' && direction > 0) return state
  if (current.status !== 'praying' && neighbor.status === 'praying' && direction < 0) return state
  const next = [...list]
  const [item] = next.splice(index, 1)
  next.splice(nextIndex, 0, item)
  return {
    ...state,
    prayers: sortPrayersPrayingFirst(next),
  }
}
