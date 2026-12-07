const BIBLE_BOOKS = [
  { name: 'Genesis', chapters: 50 },
  { name: 'Exodus', chapters: 40 },
  { name: 'Leviticus', chapters: 27 },
  { name: 'Numbers', chapters: 36 },
  { name: 'Deuteronomy', chapters: 34 },
  { name: 'Joshua', chapters: 24 },
  { name: 'Judges', chapters: 21 },
  { name: 'Ruth', chapters: 4 },
  { name: '1 Samuel', chapters: 31 },
  { name: '2 Samuel', chapters: 24 },
  { name: '1 Kings', chapters: 22 },
  { name: '2 Kings', chapters: 25 },
  { name: '1 Chronicles', chapters: 29 },
  { name: '2 Chronicles', chapters: 36 },
  { name: 'Ezra', chapters: 10 },
  { name: 'Nehemiah', chapters: 13 },
  { name: 'Esther', chapters: 10 },
  { name: 'Job', chapters: 42 },
  { name: 'Psalms', chapters: 150 },
  { name: 'Proverbs', chapters: 31 },
  { name: 'Ecclesiastes', chapters: 12 },
  { name: 'Song of Solomon', chapters: 8 },
  { name: 'Isaiah', chapters: 66 },
  { name: 'Jeremiah', chapters: 52 },
  { name: 'Lamentations', chapters: 5 },
  { name: 'Ezekiel', chapters: 48 },
  { name: 'Daniel', chapters: 12 },
  { name: 'Hosea', chapters: 14 },
  { name: 'Joel', chapters: 3 },
  { name: 'Amos', chapters: 9 },
  { name: 'Obadiah', chapters: 1 },
  { name: 'Jonah', chapters: 4 },
  { name: 'Micah', chapters: 7 },
  { name: 'Nahum', chapters: 3 },
  { name: 'Habakkuk', chapters: 3 },
  { name: 'Zephaniah', chapters: 3 },
  { name: 'Haggai', chapters: 2 },
  { name: 'Zechariah', chapters: 14 },
  { name: 'Malachi', chapters: 4 },
  { name: 'Matthew', chapters: 28 },
  { name: 'Mark', chapters: 16 },
  { name: 'Luke', chapters: 24 },
  { name: 'John', chapters: 21 },
  { name: 'Acts', chapters: 28 },
  { name: 'Romans', chapters: 16 },
  { name: '1 Corinthians', chapters: 16 },
  { name: '2 Corinthians', chapters: 13 },
  { name: 'Galatians', chapters: 6 },
  { name: 'Ephesians', chapters: 6 },
  { name: 'Philippians', chapters: 4 },
  { name: 'Colossians', chapters: 4 },
  { name: '1 Thessalonians', chapters: 5 },
  { name: '2 Thessalonians', chapters: 3 },
  { name: '1 Timothy', chapters: 6 },
  { name: '2 Timothy', chapters: 4 },
  { name: 'Titus', chapters: 3 },
  { name: 'Philemon', chapters: 1 },
  { name: 'Hebrews', chapters: 13 },
  { name: 'James', chapters: 5 },
  { name: '1 Peter', chapters: 5 },
  { name: '2 Peter', chapters: 3 },
  { name: '1 John', chapters: 5 },
  { name: '2 John', chapters: 1 },
  { name: '3 John', chapters: 1 },
  { name: 'Jude', chapters: 1 },
  { name: 'Revelation', chapters: 22 },
]

const NT_START = BIBLE_BOOKS.findIndex((book) => book.name === 'Matthew')

function flattenChapters(books) {
  const readings = []
  books.forEach((book) => {
    for (let chapter = 1; chapter <= book.chapters; chapter += 1) {
      readings.push({ book: book.name, chapter, label: `${book.name} ${chapter}` })
    }
  })
  return readings
}

function chunkReadings(readings, chaptersPerDay) {
  const days = []
  for (let i = 0; i < readings.length; i += chaptersPerDay) {
    const slice = readings.slice(i, i + chaptersPerDay)
    const first = slice[0]
    const last = slice[slice.length - 1]
    const label =
      slice.length === 1
        ? first.label
        : first.book === last.book
          ? `${first.book} ${first.chapter}–${last.chapter}`
          : `${first.label} → ${last.label}`
    days.push({
      label,
      chapters: slice.length,
      items: slice,
    })
  }
  return days
}

function selectBibleScope(scope) {
  if (scope === 'nt') return BIBLE_BOOKS.slice(NT_START)
  if (scope === 'ot') return BIBLE_BOOKS.slice(0, NT_START)
  if (scope === 'gospels') return BIBLE_BOOKS.slice(NT_START, NT_START + 4)
  if (scope === 'psalms-proverbs') {
    return BIBLE_BOOKS.filter((book) => book.name === 'Psalms' || book.name === 'Proverbs')
  }
  return BIBLE_BOOKS
}

function localBiblePlan({ scope = 'whole', pace = 'steady', minutes = 15 }) {
  const chaptersPerDay = pace === 'light' ? 1 : pace === 'intense' ? 4 : 2
  const books = selectBibleScope(scope)
  const readings = chunkReadings(flattenChapters(books), chaptersPerDay)
  const days = readings.length
  const weeks = Math.ceil(days / 7)
  const scopeLabel =
    {
      whole: 'the whole Bible',
      ot: 'the Old Testament',
      nt: 'the New Testament',
      gospels: 'the Gospels',
      'psalms-proverbs': 'Psalms & Proverbs',
    }[scope] || 'Scripture'

  return {
    kind: 'bible',
    title:
      scope === 'whole'
        ? `Bible in ~${weeks} weeks`
        : `${scopeLabel[0].toUpperCase()}${scopeLabel.slice(1)} reading plan`,
    summary: `About ${chaptersPerDay} chapter${chaptersPerDay === 1 ? '' : 's'} a day (~${minutes} min). Finish ${scopeLabel} in roughly ${weeks} week${weeks === 1 ? '' : 's'} (${days} reading days).`,
    chaptersPerDay,
    minutes,
    scope,
    pace,
    readings,
    tips: [
      'Read at the same time each day so the streak becomes automatic.',
      'If you miss a day, restart with today’s reading—don’t binge-catch-up unless you want to.',
      'Jot one sentence on a sketch pad after reading to lock it in.',
    ],
  }
}

function localBookPlan({ title, pagesTotal, pace = 'steady', minutes = 20 }) {
  const total = Math.max(20, Number(pagesTotal) || 200)
  const dailyPages = pace === 'light' ? 8 : pace === 'intense' ? 25 : 15
  const days = Math.ceil(total / dailyPages)
  const weeks = Math.ceil(days / 7)
  return {
    kind: 'book',
    title: title?.trim() || 'Current book',
    summary: `${dailyPages} pages/day (~${minutes} min) finishes ~${total} pages in about ${weeks} week${weeks === 1 ? '' : 's'}.`,
    pagesTotal: total,
    dailyPages,
    minutes,
    pace,
    days,
    tips: [
      'Park the book where you already pause (bedside, bag, desk).',
      'Log pages even on short days—streaks care about showing up.',
      'Capture quotes or sketches in Inkline while they’re fresh.',
    ],
  }
}

function localProductivityAdvice({ openTodos = 0, bibleStreak = 0, bookCount = 0 }) {
  const goal = openTodos > 8 ? 4 : openTodos > 3 ? 3 : 2
  return {
    kind: 'productivity',
    title: 'Daily focus target',
    summary: `Aim for ${goal} meaningful wins a day: Bible check-in, book progress, and clearing at least one to-do or sketch pad.`,
    productivityGoal: goal,
    tips: [
      bibleStreak > 0
        ? `Protect the ${bibleStreak}-day Bible streak—it is your strongest habit signal.`
        : 'Start the Bible streak with a light plan so momentum sticks.',
      bookCount > 0
        ? 'Keep one active book front-and-center; pause the rest.'
        : 'Add one book streak so reading stays measurable.',
      openTodos > 5
        ? `You have ${openTodos} open to-dos—batch three tiny ones after today’s reading.`
        : 'Use to-dos for follow-up actions from what you read.',
    ],
  }
}

async function askOpenAI(apiKey, prompt) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.4,
      messages: [
        {
          role: 'system',
          content:
            'You help set up Bible reading streaks, book reading streaks, and simple productivity goals. Reply with concise practical plans.',
        },
        { role: 'user', content: prompt },
      ],
    }),
  })

  if (!response.ok) {
    throw new Error('AI request failed')
  }

  const data = await response.json()
  return data.choices?.[0]?.message?.content?.trim() || ''
}

export async function generateCoachPlan(input, { apiKey } = {}) {
  const bible = localBiblePlan(input.bible || {})
  const book = input.book?.title || input.book?.pagesTotal ? localBookPlan(input.book || {}) : null
  const productivity = localProductivityAdvice(input.stats || {})

  let aiNote = ''
  if (apiKey) {
    try {
      aiNote = await askOpenAI(
        apiKey,
        `Create a short motivational setup note (max 90 words) for:
Bible plan: ${bible.title} — ${bible.summary}
Book plan: ${book ? `${book.title} — ${book.summary}` : 'none yet'}
Productivity goal: ${productivity.summary}
Keep it warm, practical, and faith-friendly without being preachy.`,
      )
    } catch {
      aiNote = ''
    }
  }

  return {
    bible,
    book,
    productivity,
    aiNote:
      aiNote ||
      `Here’s a sustainable rhythm: ${bible.summary}${book ? ` For “${book.title}”, ${book.summary}` : ''} ${productivity.summary}`,
    createdAt: new Date().toISOString(),
  }
}

export function applyCoachPlan(habits, plan) {
  const next = {
    ...habits,
    productivityGoal: plan.productivity?.productivityGoal || habits.productivityGoal || 3,
    coachNotes: [
      {
        id: crypto.randomUUID(),
        text: plan.aiNote,
        createdAt: plan.createdAt,
      },
      ...(habits.coachNotes || []),
    ].slice(0, 8),
  }

  if (plan.bible) {
    next.bible = {
      id: crypto.randomUUID(),
      title: plan.bible.title,
      summary: plan.bible.summary,
      plan: {
        scope: plan.bible.scope,
        pace: plan.bible.pace,
        chaptersPerDay: plan.bible.chaptersPerDay,
        readings: plan.bible.readings,
      },
      tips: plan.bible.tips,
      cursor: 0,
      history: [],
      currentStreak: 0,
      longestStreak: 0,
      lastCheckIn: null,
      pageId: habits.bible?.pageId || null,
      padId: habits.bible?.padId || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
  }

  if (plan.book) {
    const existing = (habits.books || []).find((item) => item.title === plan.book.title)
    const book = {
      id: crypto.randomUUID(),
      title: plan.book.title,
      summary: plan.book.summary,
      pagesTotal: plan.book.pagesTotal,
      pagesRead: 0,
      dailyPages: plan.book.dailyPages,
      tips: plan.book.tips,
      history: [],
      currentStreak: 0,
      longestStreak: 0,
      lastCheckIn: null,
      pageId: existing?.pageId || null,
      padId: existing?.padId || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    next.books = [book, ...(habits.books || []).filter((item) => item.title !== book.title)]
  }

  return next
}

export { BIBLE_BOOKS }
