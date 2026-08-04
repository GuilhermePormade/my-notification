import { store } from './store'

/**
 * A simple wall-clock "drink water" reminder. Every `waterReminderMinutes` it
 * fires a prompt (surfaced inside the always-on-top dock widget). Unlike the
 * break reminder, it isn't tied to *active* work — hydration is a clock thing —
 * so it runs on a plain self-rearming timer. It keeps its cadence even if a
 * prompt goes unanswered; drinking or snoozing just restarts the countdown.
 */

let timer: ReturnType<typeof setTimeout> | null = null
let onDue: (() => void) | null = null

function clearTimer(): void {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}

function arm(delayMs: number): void {
  clearTimer()
  timer = setTimeout(fire, Math.max(1000, delayMs))
}

function fire(): void {
  timer = null
  const settings = store.getSettings()
  if (!settings.waterReminderEnabled) return
  onDue?.()
  // Keep the cadence going even if this reminder is ignored.
  arm(settings.waterReminderMinutes * 60_000)
}

export function initWaterReminder(onWaterDue: () => void): void {
  onDue = onWaterDue
  rescheduleWaterReminder()
}

/** (Re)start the countdown from now, honoring the enabled flag + interval. */
export function rescheduleWaterReminder(): void {
  const settings = store.getSettings()
  if (!settings.waterReminderEnabled) {
    clearTimer()
    return
  }
  arm(settings.waterReminderMinutes * 60_000)
}

/** User drank (or dismissed): begin a fresh full interval. */
export function completeWater(): void {
  rescheduleWaterReminder()
}

/** User postponed: bring the next reminder in `minutes`. */
export function snoozeWater(minutes: number): void {
  arm(Math.max(1, minutes) * 60_000)
}
