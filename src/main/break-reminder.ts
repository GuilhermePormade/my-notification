import { store } from './store'

/**
 * Tracks accumulated *active* work time and fires a "time to rest" prompt once
 * it reaches the configured work interval. The activity tracker feeds it every
 * tick: confirmed-active time via `noteActiveMs`, and the current continuous
 * idle span via `noteIdle` (a long enough idle span counts as a natural break
 * and resets the counter). While a prompt is showing, work time stops
 * accumulating so we never stack reminders.
 */

let activeMsSinceBreak = 0
let promptActive = false
let onDue: ((restMinutes: number) => void) | null = null

export function initBreakReminder(onBreakDue: (restMinutes: number) => void): void {
  onDue = onBreakDue
}

export function noteActiveMs(ms: number): void {
  const settings = store.getSettings()
  if (!settings.breakReminderEnabled) {
    activeMsSinceBreak = 0
    return
  }
  if (promptActive || ms <= 0) return

  activeMsSinceBreak += ms
  if (activeMsSinceBreak >= settings.workReminderMinutes * 60_000) {
    promptActive = true
    activeMsSinceBreak = 0
    onDue?.(settings.restMinutes)
  }
}

export function noteIdle(idleSeconds: number): void {
  const settings = store.getSettings()
  if (!settings.breakReminderEnabled) return
  // A continuous idle stretch as long as the suggested rest counts as a real
  // break taken on the user's own — reset so we don't nag right after.
  if (idleSeconds >= settings.restMinutes * 60) {
    activeMsSinceBreak = 0
  }
}

/** User finished (or dismissed) the break: start a fresh work cycle. */
export function completeBreak(): void {
  promptActive = false
  activeMsSinceBreak = 0
}

/** User skipped resting: also just restarts the work cycle. */
export function skipBreak(): void {
  promptActive = false
  activeMsSinceBreak = 0
}

/** User postponed: re-arm so the prompt returns after `minutes` more of active work. */
export function snoozeBreak(minutes: number): void {
  promptActive = false
  const settings = store.getSettings()
  const workMs = settings.workReminderMinutes * 60_000
  activeMsSinceBreak = Math.max(0, workMs - minutes * 60_000)
}
