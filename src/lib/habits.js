const KEY = 'inkline.habits.v1'

function todayKey(date = new Date()) {
  return date.toISOString().slice(0, 10)
}

function daysBetween(a, b) {
  const start = new Date(`${a}T12:00:00`)
  const end = new Date(`${b}T12:00:00`)
  return Math.round((end - start) / 86400000)
}

function blankState() {
  return {
    bible: null,
    books: [],
    checkIns: {},
    productivityGoal: 3,
    aiKey: '',
    coachNotes: [],
  }
}

function normalizeLink(item) {
  if (!item || typeof item !== 'object') return item
  return {
    ...item,
    pageId: item.pageId || null,
    padId: item.padId || null,
  }
}

function normalizeState(raw) {
  const base = blankState()
  if (!raw || typeof raw !== 'object') return base
  return {
    ...base,
    ...raw,
    bible: raw.bible ? normalizeLink(raw.bible) : null,
    books: (Array.isArray(raw.books) ? raw.books : []).map(normalizeLink),
    checkIns: raw.checkIns && typeof raw.checkIns === 'object' ? raw.checkIns : {},
    coachNotes: Array.isArray(raw.coachNotes) ? raw.coachNotes : [],
    productivityGoal: Number(raw.productivityGoal) || 3,
    aiKey: raw.aiKey || '',
  }
}

export function setStreakLink(habits, target, link) {
  const nextLink = {
    pageId: link?.pageId || null,
    padId: link?.padId || null,
  }

  if (target === 'bible') {
    if (!habits.bible) return habits
    return { ...habits, bible: { ...habits.bible, ...nextLink } }
  }

  return {
    ...habits,
    books: habits.books.map((book) => (book.id === target ? { ...book, ...nextLink } : book)),
  }
}

export function loadHabits() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return blankState()
    return normalizeState(JSON.parse(raw))
  } catch {
    return blankState()
  }
}

export function saveHabits(habits) {
  try {
    localStorage.setItem(KEY, JSON.stringify(habits))
  } catch {
    // ignore quota / private mode
  }
}

export function computeStreak(history = []) {
  if (!history.length) return { current: 0, longest: 0, lastDate: null }
  const days = [...new Set(history.map((item) => item.date))].sort()
  let longest = 1
  let run = 1
  for (let i = 1; i < days.length; i += 1) {
    if (daysBetween(days[i - 1], days[i]) === 1) {
      run += 1
      longest = Math.max(longest, run)
    } else {
      run = 1
    }
  }

  const today = todayKey()
  const yesterday = todayKey(new Date(Date.now() - 86400000))
  const lastDate = days[days.length - 1]
  let current = 0
  if (lastDate === today || lastDate === yesterday) {
    current = 1
    for (let i = days.length - 1; i > 0; i -= 1) {
      if (daysBetween(days[i - 1], days[i]) === 1) current += 1
      else break
    }
  }

  return { current, longest: Math.max(longest, current), lastDate }
}

export function hasCheckedIn(habits, type, id, date = todayKey()) {
  const key = type === 'bible' ? `bible:${date}` : `book:${id}:${date}`
  return Boolean(habits.checkIns[key])
}

export function checkInBible(habits, reading) {
  const date = todayKey()
  const key = `bible:${date}`
  if (habits.checkIns[key] || !habits.bible) return habits

  const history = [...(habits.bible.history || []), { date, ...reading }]
  const streak = computeStreak(history)
  const nextIndex = Math.min(
    (habits.bible.cursor || 0) + (reading.chapters || 1),
    (habits.bible.plan?.readings?.length || 1) - 1,
  )

  return {
    ...habits,
    checkIns: { ...habits.checkIns, [key]: true },
    bible: {
      ...habits.bible,
      history,
      cursor: nextIndex,
      currentStreak: streak.current,
      longestStreak: Math.max(habits.bible.longestStreak || 0, streak.longest),
      lastCheckIn: date,
      updatedAt: new Date().toISOString(),
    },
  }
}

export function checkInBook(habits, bookId, pages = 0) {
  const date = todayKey()
  const key = `book:${bookId}:${date}`
  if (habits.checkIns[key]) return habits

  return {
    ...habits,
    checkIns: { ...habits.checkIns, [key]: true },
    books: habits.books.map((book) => {
      if (book.id !== bookId) return book
      const pagesRead = Math.min(book.pagesTotal || 0, (book.pagesRead || 0) + Math.max(1, pages || book.dailyPages || 1))
      const history = [...(book.history || []), { date, pages: pagesRead - (book.pagesRead || 0) }]
      const streak = computeStreak(history)
      return {
        ...book,
        pagesRead,
        history,
        currentStreak: streak.current,
        longestStreak: Math.max(book.longestStreak || 0, streak.longest),
        lastCheckIn: date,
        updatedAt: new Date().toISOString(),
      }
    }),
  }
}

export function measureProductivity(habits, pages = []) {
  const today = todayKey()
  const weekStart = todayKey(new Date(Date.now() - 6 * 86400000))

  const bibleToday = hasCheckedIn(habits, 'bible')
  const booksToday = (habits.books || []).filter((book) => hasCheckedIn(habits, 'book', book.id)).length
  const todosDoneToday = pages.reduce((count, page) => {
    const done = (page.todos || []).filter((todo) => {
      if (!todo.done) return false
      const stamp = todo.updatedAt || todo.createdAt
      return stamp && stamp.slice(0, 10) === today
    }).length
    return count + done
  }, 0)

  const padsTouchedToday = pages.reduce((count, page) => {
    const touched = (page.pads || []).filter((pad) => (pad.updatedAt || '').slice(0, 10) === today).length
    return count + touched
  }, 0)

  const weekCheckIns = Object.keys(habits.checkIns || {}).filter((key) => {
    const date = key.split(':').pop()
    return date >= weekStart
  }).length

  const openTodos = pages.reduce((count, page) => count + (page.todos || []).filter((todo) => !todo.done).length, 0)
  const scoreParts = [
    bibleToday ? 34 : 0,
    booksToday ? Math.min(33, booksToday * 16) : 0,
    Math.min(33, todosDoneToday * 11 + padsTouchedToday * 6),
  ]
  const score = Math.min(100, scoreParts.reduce((a, b) => a + b, 0))

  const bibleStreak = habits.bible?.currentStreak || 0
  const bestBookStreak = Math.max(0, ...(habits.books || []).map((book) => book.currentStreak || 0))

  return {
    today,
    score,
    bibleToday,
    booksToday,
    todosDoneToday,
    padsTouchedToday,
    weekCheckIns,
    openTodos,
    bibleStreak,
    bestBookStreak,
    goal: habits.productivityGoal || 3,
    goalMet: bibleToday + booksToday + (todosDoneToday > 0 ? 1 : 0) >= (habits.productivityGoal || 3),
  }
}

export { todayKey }
