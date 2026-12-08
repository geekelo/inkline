const KEY = 'inkline.expenses.v1'

const DEFAULT_CATEGORIES = [
  'Food',
  'Transport',
  'Housing',
  'Utilities',
  'Health',
  'Work',
  'Fun',
  'Shopping',
  'Giving',
  'Other',
]

function blankState() {
  return {
    currency: 'NGN',
    entries: [],
    budgets: {
      day: null,
      month: null,
      year: null,
    },
    categories: [...DEFAULT_CATEGORIES],
  }
}

function normalizeEntry(entry) {
  if (!entry || typeof entry !== 'object') return null
  const type = entry.type === 'inflow' ? 'inflow' : 'outflow'
  const amount = Math.max(0, Number(entry.amount) || 0)
  if (!amount) return null
  const pageId = entry.pageId || null
  const padId = pageId ? entry.padId || null : null
  return {
    id: entry.id || crypto.randomUUID(),
    type,
    amount,
    source: (entry.source || '').trim(),
    category: (entry.category || 'Other').trim() || 'Other',
    note: (entry.note || '').trim(),
    date: (entry.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
    pageId,
    padId,
    createdAt: entry.createdAt || new Date().toISOString(),
  }
}

export function normalizeExpenses(raw) {
  const base = blankState()
  if (!raw || typeof raw !== 'object') return base
  const budgets = raw.budgets && typeof raw.budgets === 'object' ? raw.budgets : {}
  return {
    // Prefer Naira; migrate older USD defaults.
    currency: !raw.currency || raw.currency === 'USD' ? 'NGN' : raw.currency,
    entries: (Array.isArray(raw.entries) ? raw.entries : []).map(normalizeEntry).filter(Boolean),
    budgets: {
      day: budgets.day === null || budgets.day === '' ? null : Math.max(0, Number(budgets.day) || 0),
      month: budgets.month === null || budgets.month === '' ? null : Math.max(0, Number(budgets.month) || 0),
      year: budgets.year === null || budgets.year === '' ? null : Math.max(0, Number(budgets.year) || 0),
    },
    categories:
      Array.isArray(raw.categories) && raw.categories.length
        ? [...new Set(raw.categories.map((item) => String(item).trim()).filter(Boolean))]
        : [...DEFAULT_CATEGORIES],
  }
}

export function loadExpenses() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return blankState()
    return normalizeExpenses(JSON.parse(raw))
  } catch {
    return blankState()
  }
}

export function saveExpenses(expenses) {
  try {
    localStorage.setItem(KEY, JSON.stringify(expenses))
  } catch {
    // ignore quota / private mode
  }
}

export function createEntry({ type, amount, source, category, note, date, pageId, padId }) {
  return normalizeEntry({
    id: crypto.randomUUID(),
    type,
    amount,
    source,
    category,
    note,
    date,
    pageId,
    padId,
    createdAt: new Date().toISOString(),
  })
}

export function pageMoneyTotals(expenses, pageId) {
  const currency = expenses?.currency || 'NGN'
  const entries = (expenses?.entries || []).filter((entry) => entry.pageId === pageId)
  let inflow = 0
  let outflow = 0
  for (const entry of entries) {
    if (entry.type === 'inflow') inflow += entry.amount
    else outflow += entry.amount
  }
  return {
    currency,
    inflow,
    outflow,
    net: inflow - outflow,
    count: entries.length,
  }
}

export function padMoneyTotals(expenses, pageId, padId) {
  const currency = expenses?.currency || 'NGN'
  const entries = (expenses?.entries || []).filter(
    (entry) => entry.pageId === pageId && entry.padId === padId,
  )
  let inflow = 0
  let outflow = 0
  for (const entry of entries) {
    if (entry.type === 'inflow') inflow += entry.amount
    else outflow += entry.amount
  }
  return {
    currency,
    inflow,
    outflow,
    net: inflow - outflow,
    count: entries.length,
  }
}

export function addEntry(expenses, input) {
  const entry = createEntry(input)
  if (!entry) return expenses
  const categories =
    entry.type === 'outflow' && entry.category && !expenses.categories.includes(entry.category)
      ? [...expenses.categories, entry.category]
      : expenses.categories
  return {
    ...expenses,
    categories,
    entries: [entry, ...expenses.entries],
  }
}

export function removeEntry(expenses, id) {
  return {
    ...expenses,
    entries: expenses.entries.filter((entry) => entry.id !== id),
  }
}

export function updateBudgets(expenses, budgets) {
  return normalizeExpenses({
    ...expenses,
    budgets: {
      ...expenses.budgets,
      ...budgets,
    },
  })
}

function inRange(dateKey, startKey, endKey) {
  return dateKey >= startKey && dateKey <= endKey
}

export function periodKeys(anchor = new Date()) {
  const year = anchor.getFullYear()
  const month = anchor.getMonth()
  const day = anchor.getDate()
  const pad = (value) => String(value).padStart(2, '0')
  const dayKey = `${year}-${pad(month + 1)}-${pad(day)}`
  const monthStart = `${year}-${pad(month + 1)}-01`
  const monthEndDate = new Date(year, month + 1, 0).getDate()
  const monthEnd = `${year}-${pad(month + 1)}-${pad(monthEndDate)}`
  const yearStart = `${year}-01-01`
  const yearEnd = `${year}-12-31`

  const prevMonthDate = new Date(year, month - 1, 1)
  const prevYear = prevMonthDate.getFullYear()
  const prevMonth = prevMonthDate.getMonth()
  const prevMonthStart = `${prevYear}-${pad(prevMonth + 1)}-01`
  const prevMonthEndDay = new Date(prevYear, prevMonth + 1, 0).getDate()
  const prevMonthEnd = `${prevYear}-${pad(prevMonth + 1)}-${pad(prevMonthEndDay)}`

  const prevYearStart = `${year - 1}-01-01`
  const prevYearEnd = `${year - 1}-12-31`

  return {
    dayKey,
    monthStart,
    monthEnd,
    yearStart,
    yearEnd,
    prevMonthStart,
    prevMonthEnd,
    prevYearStart,
    prevYearEnd,
    labelMonth: anchor.toLocaleString(undefined, { month: 'long', year: 'numeric' }),
    labelYear: String(year),
  }
}

function sumEntries(entries, type) {
  return entries.filter((entry) => entry.type === type).reduce((sum, entry) => sum + entry.amount, 0)
}

function groupBy(entries, field) {
  const map = new Map()
  for (const entry of entries) {
    const key = (entry[field] || (field === 'source' ? 'Unspecified' : 'Other')).trim() || 'Other'
    map.set(key, (map.get(key) || 0) + entry.amount)
  }
  return [...map.entries()]
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)
}

function growth(current, previous) {
  if (!previous && !current) return { delta: 0, percent: null }
  if (!previous) return { delta: current, percent: null }
  return {
    delta: current - previous,
    percent: ((current - previous) / previous) * 100,
  }
}

export function formatMoney(amount, currency = 'NGN') {
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'NGN' ? 0 : 2,
    }).format(amount || 0)
  } catch {
    const value = currency === 'NGN' ? Math.round(amount || 0) : (amount || 0).toFixed(2)
    return currency === 'NGN' ? `₦${value}` : `${value} ${currency}`
  }
}

export function buildExpenseOverview(expenses, anchor = new Date()) {
  const periods = periodKeys(anchor)
  const { entries, budgets, currency } = expenses

  const dayEntries = entries.filter((entry) => entry.date === periods.dayKey)
  const monthEntries = entries.filter((entry) => inRange(entry.date, periods.monthStart, periods.monthEnd))
  const yearEntries = entries.filter((entry) => inRange(entry.date, periods.yearStart, periods.yearEnd))
  const prevMonthEntries = entries.filter((entry) =>
    inRange(entry.date, periods.prevMonthStart, periods.prevMonthEnd),
  )
  const prevYearEntries = entries.filter((entry) =>
    inRange(entry.date, periods.prevYearStart, periods.prevYearEnd),
  )

  const monthIn = sumEntries(monthEntries, 'inflow')
  const monthOut = sumEntries(monthEntries, 'outflow')
  const yearIn = sumEntries(yearEntries, 'inflow')
  const yearOut = sumEntries(yearEntries, 'outflow')
  const dayOut = sumEntries(dayEntries, 'outflow')
  const prevMonthIn = sumEntries(prevMonthEntries, 'inflow')
  const prevYearIn = sumEntries(prevYearEntries, 'inflow')

  const monthIncomeSources = groupBy(
    monthEntries.filter((entry) => entry.type === 'inflow'),
    'source',
  )
  const prevMonthIncomeMap = new Map(
    groupBy(
      prevMonthEntries.filter((entry) => entry.type === 'inflow'),
      'source',
    ).map((item) => [item.name, item.amount]),
  )
  const incomeSources = monthIncomeSources.map((item) => {
    const previous = prevMonthIncomeMap.get(item.name) || 0
    return {
      ...item,
      previous,
      ...growth(item.amount, previous),
    }
  })

  const spendByCategory = groupBy(
    monthEntries.filter((entry) => entry.type === 'outflow'),
    'category',
  )

  function budgetStatus(limit, spent, label) {
    if (limit == null) return { label, limit: null, spent, remaining: null, percent: null, over: false }
    const percent = limit > 0 ? Math.min(999, (spent / limit) * 100) : spent > 0 ? 100 : 0
    return {
      label,
      limit,
      spent,
      remaining: limit - spent,
      percent,
      over: spent > limit,
    }
  }

  return {
    currency,
    periods,
    day: {
      outflow: dayOut,
      inflow: sumEntries(dayEntries, 'inflow'),
      net: sumEntries(dayEntries, 'inflow') - dayOut,
    },
    month: {
      inflow: monthIn,
      outflow: monthOut,
      net: monthIn - monthOut,
      incomeGrowth: growth(monthIn, prevMonthIn),
      previousInflow: prevMonthIn,
    },
    year: {
      inflow: yearIn,
      outflow: yearOut,
      net: yearIn - yearOut,
      incomeGrowth: growth(yearIn, prevYearIn),
      previousInflow: prevYearIn,
    },
    incomeSources,
    spendByCategory,
    budgets: {
      day: budgetStatus(budgets.day, dayOut, 'Today'),
      month: budgetStatus(budgets.month, monthOut, periods.labelMonth),
      year: budgetStatus(budgets.year, yearOut, periods.labelYear),
    },
    recent: [...entries].sort((a, b) => {
      if (a.date === b.date) return (b.createdAt || '').localeCompare(a.createdAt || '')
      return b.date.localeCompare(a.date)
    }),
  }
}
