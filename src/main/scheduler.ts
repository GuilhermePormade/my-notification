import { type Task } from '../shared/types'
import { showTaskNotification } from './notifications'
import { clearWidgetReminder, notifyWidgetReminder } from './widget-window'
import { store } from './store'
import { startTask } from './task-actions'

/** Re-check periodically in case the system clock/sleep desyncs a long-armed timer. */
const SAFETY_TICK_MS = 5 * 60 * 1000
/** Node/Chromium clamp timeouts longer than this (~24.8 days). */
const MAX_TIMEOUT_MS = 2 ** 31 - 1
const SNOOZE_MS = 5 * 60 * 1000
/** Minimum spare time before the task to still offer the "remind in 5 min" widget. */
const SPARE_MS = 5 * 60 * 1000

let armedTimer: ReturnType<typeof setTimeout> | null = null
let onTasksChanged: (() => void) | null = null

// A snoozed task's next prompt time; a task switched to "notify at exact time".
const snoozeUntil = new Map<string, number>()
const exactMode = new Set<string>()
// The task whose reminder widget is currently open (only one prompt at a time).
let promptingTaskId: string | null = null

export function initScheduler(onChanged: () => void): void {
  onTasksChanged = onChanged
  armTimer()
  setInterval(armTimer, SAFETY_TICK_MS)
}

/** Call after any task create/update/delete so the next reminder reflects the latest data. */
export function rescheduleNext(): void {
  armTimer()
}

/** Drop any snooze/exact/prompt state for a task (e.g. it was edited or removed). */
export function clearReminderState(taskId: string): void {
  snoozeUntil.delete(taskId)
  exactMode.delete(taskId)
  if (promptingTaskId === taskId) {
    promptingTaskId = null
    // If its reminder is still showing (e.g. the task was just edited), clear it.
    clearWidgetReminder()
  }
}

function isEligible(task: Task): boolean {
  return (
    task.status === 'pending' &&
    !!task.time &&
    task.reminderMinutesBefore != null &&
    !task.notified
  )
}

function taskMoment(task: Task): number | null {
  const t = new Date(`${task.date}T${task.time}:00`).getTime()
  return Number.isNaN(t) ? null : t
}

function dueAt(task: Task): number | null {
  const moment = taskMoment(task)
  if (moment == null) return null
  if (exactMode.has(task.id)) return moment
  const snoozed = snoozeUntil.get(task.id)
  if (snoozed != null) return snoozed
  return moment - (task.reminderMinutesBefore ?? 0) * 60_000
}

function findNext(): { task: Task; at: number } | null {
  // While a reminder widget is open, hold everything until the user resolves it.
  if (promptingTaskId != null) return null
  let best: { task: Task; at: number } | null = null
  for (const task of store.getTasks()) {
    if (!isEligible(task)) continue
    const at = dueAt(task)
    if (at == null) continue
    if (!best || at < best.at) best = { task, at }
  }
  return best
}

function armTimer(): void {
  if (armedTimer) {
    clearTimeout(armedTimer)
    armedTimer = null
  }
  const next = findNext()
  if (!next) return
  const delay = Math.min(Math.max(next.at - Date.now(), 0), MAX_TIMEOUT_MS)
  const id = next.task.id
  armedTimer = setTimeout(() => {
    armedTimer = null
    void onFire(id)
  }, delay)
}

async function markNotified(id: string): Promise<void> {
  const tasks = store.getTasks()
  const index = tasks.findIndex((t) => t.id === id)
  if (index === -1) return
  const updated = [...tasks]
  updated[index] = { ...tasks[index], notified: true, updatedAt: Date.now() }
  await store.setTasks(updated)
  onTasksChanged?.()
}

async function onFire(id: string): Promise<void> {
  const task = store.getTasks().find((t) => t.id === id)
  if (!task || !isEligible(task)) {
    clearReminderState(id)
    armTimer()
    return
  }
  const moment = taskMoment(task)
  if (moment == null) {
    clearReminderState(id)
    armTimer()
    return
  }

  const msUntil = moment - Date.now()

  // Already in exact-time mode: just fire the native notification.
  if (exactMode.has(id)) {
    showTaskNotification(task)
    await markNotified(id)
    clearReminderState(id)
    armTimer()
    return
  }

  if (msUntil > SPARE_MS) {
    // Enough spare → show the confirm prompt in the widget (execute / snooze).
    promptingTaskId = id
    notifyWidgetReminder()
    return // excluded from scheduling until the widget resolves
  }

  // Less than 5 min of spare → notify at the exact task time instead of prompting.
  if (msUntil <= 0) {
    showTaskNotification(task)
    await markNotified(id)
    clearReminderState(id)
  } else {
    exactMode.add(id) // dueAt now resolves to the exact task moment
  }
  armTimer()
}

// --- Reminder widget actions (called from the IPC layer) ---

export function getCurrentReminderTask(): Task | null {
  if (promptingTaskId == null) return null
  return store.getTasks().find((t) => t.id === promptingTaskId) ?? null
}

export async function reminderExecute(): Promise<void> {
  const id = promptingTaskId
  promptingTaskId = null
  clearWidgetReminder()
  if (id == null) return
  await startTask(id) // running + startedAt + notified, broadcasts tasksChanged
  clearReminderState(id)
  armTimer()
}

export function reminderSnooze(): void {
  const id = promptingTaskId
  promptingTaskId = null
  clearWidgetReminder()
  if (id == null) return

  const task = store.getTasks().find((t) => t.id === id)
  const moment = task ? taskMoment(task) : null
  const nextPrompt = Date.now() + SNOOZE_MS

  // If 5 min would overshoot the task, don't push past it — switch to notifying
  // at the exact task time instead (per the "less than 5 min of spare" rule).
  if (moment != null && nextPrompt >= moment) {
    exactMode.add(id)
  } else {
    snoozeUntil.set(id, nextPrompt)
  }
  armTimer()
}
