import type { Automation, AutomationReminder } from '../shared/types'
import { store } from './store'
import { clearWidgetAutomation, notifyWidgetAutomation } from './widget-window'

/**
 * Reminds the user to run an automation inside its weekly window. Each tick it
 * looks for an enabled automation whose trigger day matches today and whose
 * [minTime, maxTime] window contains "now", that hasn't already run (or been
 * skipped) today and isn't snoozed. Only one reminder shows at a time; it keeps
 * coming back until the user runs it, skips it, or the window closes.
 */

const POLL_MS = 30_000

// automationId -> epoch ms the snooze ends
const snoozeUntil = new Map<string, number>()
// automationId -> "YYYY-MM-DD" the user chose to skip
const skippedOn = new Map<string, string>()
let promptingId: string | null = null

function todayKey(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function nowHhmm(): string {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function ranToday(a: Automation): boolean {
  if (a.lastRunAt == null) return false
  const d = new Date(a.lastRunAt)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}` === todayKey()
}

function isDue(a: Automation): boolean {
  if (!a.trigger.enabled || a.steps.length === 0) return false
  if (!a.trigger.days.includes(new Date().getDay())) return false
  const now = nowHhmm()
  if (now < a.trigger.minTime || now > a.trigger.maxTime) return false
  if (ranToday(a)) return false
  if (skippedOn.get(a.id) === todayKey()) return false
  const snooze = snoozeUntil.get(a.id)
  if (snooze != null && Date.now() < snooze) return false
  return true
}

function tick(): void {
  if (promptingId != null) {
    // If the pending automation is no longer due (ran/skipped/window closed), release it.
    const current = store.getAutomations().find((a) => a.id === promptingId)
    if (!current || !isDue(current)) {
      promptingId = null
      clearWidgetAutomation()
    } else {
      return
    }
  }
  const due = store.getAutomations().find(isDue)
  if (!due) return
  promptingId = due.id
  notifyWidgetAutomation({ id: due.id, name: due.name })
}

export function initAutomationScheduler(): void {
  setInterval(tick, POLL_MS)
}

export function getCurrentAutomationReminder(): AutomationReminder | null {
  if (promptingId == null) return null
  const a = store.getAutomations().find((x) => x.id === promptingId)
  return a ? { id: a.id, name: a.name } : null
}

/** Called after a run finishes (success or not): the user engaged, so stop nagging. */
export function onAutomationRan(id: string): void {
  snoozeUntil.delete(id)
  if (promptingId === id) {
    promptingId = null
    clearWidgetAutomation()
  }
}

export function snoozeAutomationReminder(minutes: number): void {
  if (promptingId == null) return
  snoozeUntil.set(promptingId, Date.now() + Math.max(1, minutes) * 60_000)
  promptingId = null
  clearWidgetAutomation()
}

export function skipAutomationToday(): void {
  if (promptingId == null) return
  skippedOn.set(promptingId, todayKey())
  promptingId = null
  clearWidgetAutomation()
}
