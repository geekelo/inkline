import { biblePassageLabel } from './bible'
import { createPad, createPage } from './storage'

const KEY = 'inkline.library.v1'

function blankEbook() {
  return {
    id: crypto.randomUUID(),
    title: 'Untitled ebook',
    author: '',
    description: '',
    chapters: [
      {
        id: crypto.randomUUID(),
        title: 'Chapter 1',
        body: '',
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

function blankState() {
  return {
    ebooks: [
      {
        id: 'sample-confessions',
        title: 'Reading Journal',
        author: 'You',
        description: 'A place for book notes. Add chapters, then sketch first.',
        chapters: [
          {
            id: 'sample-ch-1',
            title: 'Opening thoughts',
            body: 'Use this chapter to capture first impressions. Sketch before you type.',
          },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
  }
}

export function loadLibrary() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return blankState()
    const parsed = JSON.parse(raw)
    return {
      ebooks: Array.isArray(parsed.ebooks) ? parsed.ebooks : blankState().ebooks,
    }
  } catch {
    return blankState()
  }
}

export function saveLibrary(library) {
  try {
    localStorage.setItem(KEY, JSON.stringify(library))
  } catch {
    // ignore quota / private mode
  }
}

export function createEbook(partial = {}) {
  return {
    ...blankEbook(),
    ...partial,
    chapters: partial.chapters || blankEbook().chapters,
  }
}

export function libraryRefLabel(ref) {
  if (!ref) return ''
  if (ref.kind === 'bible') {
    return biblePassageLabel({
      version: ref.version,
      book: ref.book,
      chapter: ref.chapter,
    })
  }
  if (ref.kind === 'ebook') {
    return `${ref.ebookTitle || 'Ebook'}${ref.chapterTitle ? ` · ${ref.chapterTitle}` : ''}`
  }
  return ref.label || 'Library note'
}

export function refsMatch(a, b) {
  if (!a || !b || a.kind !== b.kind) return false
  if (a.kind === 'bible') {
    return (
      a.version === b.version &&
      a.bookSlug === b.bookSlug &&
      Number(a.chapter) === Number(b.chapter)
    )
  }
  return a.ebookId === b.ebookId && a.chapterId === b.chapterId
}

export function createBibleRef({ version, book, bookSlug, chapter }) {
  return {
    kind: 'bible',
    version,
    book,
    bookSlug,
    chapter: Number(chapter),
    label: biblePassageLabel({ version, book, chapter }),
  }
}

export function createEbookRef({ ebook, chapter }) {
  return {
    kind: 'ebook',
    ebookId: ebook.id,
    ebookTitle: ebook.title,
    chapterId: chapter.id,
    chapterTitle: chapter.title,
    label: `${ebook.title} · ${chapter.title}`,
  }
}

export function findLibrarySketches(pages, ref) {
  const items = []
  pages.forEach((page) => {
    ;(page.pads || []).forEach((pad, index) => {
      if (!refsMatch(pad.libraryRef, ref)) return
      items.push({
        pageId: page.id,
        pageTitle: page.title || 'Untitled',
        pad,
        padIndex: index,
      })
    })
  })
  return items.sort((a, b) => String(b.pad.createdAt).localeCompare(String(a.pad.createdAt)))
}

export function ensureLibraryPage(pages) {
  const existing = pages.find((page) => page.libraryPage)
  if (existing) return { pages, page: existing }
  const page = {
    ...createPage('Library sketches'),
    libraryPage: true,
    todoDescription: 'Sketch-first notes linked to Bible passages and ebooks.',
    pads: [],
  }
  return { pages: [page, ...pages], page }
}

export function addLibrarySketch(pages, ref) {
  const ensured = ensureLibraryPage(pages)
  const pad = {
    ...createPad(),
    title: libraryRefLabel(ref),
    description: 'Sketch-first thoughts',
    libraryRef: ref,
  }
  const page = {
    ...ensured.page,
    updatedAt: new Date().toISOString(),
    pads: [...(ensured.page.pads || []), pad],
  }
  const nextPages = ensured.pages.map((item) => (item.id === page.id ? page : item))
  return { pages: nextPages, page, pad }
}
