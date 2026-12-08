const notified = new Set()

export async function ensureNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

function reminderKey(pageId, todo) {
  return `${pageId}:${todo.id}:${todo.reminderAt}`
}

function showReminderNotification(todo, pageTitle) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const title = todo.text?.trim() || 'To-do reminder'
  const body = pageTitle ? `From ${pageTitle}` : 'Inkline reminder'
  try {
    const notification = new Notification(title, {
      body,
      tag: `inkline-todo-${todo.id}`,
      renotify: true,
    })
    notification.onclick = () => {
      window.focus()
      notification.close()
    }
  } catch {
    // Ignore environments that block Notification construction.
  }
}

export function collectDueReminders(pages = [], now = Date.now()) {
  const due = []
  for (const page of pages) {
    for (const todo of page.todos || []) {
      if (todo.done || !todo.reminderAt) continue
      const at = new Date(todo.reminderAt).getTime()
      if (Number.isNaN(at) || at > now) continue
      const key = reminderKey(page.id, todo)
      if (notified.has(key)) continue
      due.push({ key, todo, page })
    }
  }
  return due
}

export function scheduleTodoReminders(pages = []) {
  const timers = []
  const now = Date.now()

  for (const item of collectDueReminders(pages, now)) {
    notified.add(item.key)
    showReminderNotification(item.todo, item.page.title)
  }

  for (const page of pages) {
    for (const todo of page.todos || []) {
      if (todo.done || !todo.reminderAt) continue
      const at = new Date(todo.reminderAt).getTime()
      if (Number.isNaN(at) || at <= now) continue
      const key = reminderKey(page.id, todo)
      if (notified.has(key)) continue
      const delay = Math.min(at - now, 2147483647)
      const timer = window.setTimeout(() => {
        if (notified.has(key)) return
        notified.add(key)
        showReminderNotification(todo, page.title)
      }, delay)
      timers.push(timer)
    }
  }

  return () => {
    for (const timer of timers) window.clearTimeout(timer)
  }
}
