import { powerMonitor } from 'electron'
import { store } from './store'
import { showAndMaximize } from './window'

/** 'unlock-screen' and 'resume' can both fire for one real wake — collapse them. */
const DEBOUNCE_MS = 3000

let lastTriggerAt = 0

export function initUnlockWatcher(): void {
  powerMonitor.on('unlock-screen', () => maybeShowMorningWindow())
  powerMonitor.on('resume', () => maybeShowMorningWindow())
  // Covers boot/login without a lock screen (fast startup, auto-sign-in), which
  // never emits 'unlock-screen' since no session was actually locked.
  maybeShowMorningWindow()
}

export function maybeShowMorningWindow(): void {
  const now = Date.now()
  if (now - lastTriggerAt < DEBOUNCE_MS) return
  lastTriggerAt = now

  const settings = store.getSettings()
  if (!settings.autoShowEnabled) return

  const today = toDateKey(new Date())
  if (settings.lastAutoShownDate === today) return

  if (!isWithinMorningWindow(new Date(), settings.morningWindowStart, settings.morningWindowEnd)) {
    return
  }

  showAndMaximize()
  void store.setSettings({ ...settings, lastAutoShownDate: today })
}

function isWithinMorningWindow(date: Date, start: string, end: string): boolean {
  const minutes = date.getHours() * 60 + date.getMinutes()
  const startMinutes = toMinutes(start)
  const endMinutes = toMinutes(end)
  if (startMinutes === endMinutes) return false
  if (startMinutes < endMinutes) {
    return minutes >= startMinutes && minutes < endMinutes
  }
  // Window wraps past midnight (e.g. 22:00–06:00).
  return minutes >= startMinutes || minutes < endMinutes
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

function toDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
