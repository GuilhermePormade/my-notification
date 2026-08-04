import { randomUUID } from 'node:crypto'
import { IPC_CHANNELS, type Task } from '../shared/types'
import { store } from './store'
import { broadcast } from './broadcast'
import { rescheduleNext } from './scheduler'

/**
 * Turns weekly-recurring templates into concrete tasks. To avoid cluttering the
 * system with future instances, a template only ever materializes the *current
 * day's* task — right after midnight, on app startup, and whenever a template is
 * created/edited. `lastMaterializedDate` on each template dedupes so a given day
 * is only created once (deleting that day's task won't resurrect it same-day).
 */

let midnightTimer: ReturnType<typeof setTimeout> | null = null

function todayKey(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** Create today's task for every enabled template whose weekday matches and that
 *  hasn't been materialized today yet. Idempotent. */
export function materializeDueRecurring(): void {
  const today = todayKey()
  const weekday = new Date().getDay()
  const recurring = store.getRecurring()

  const created: Task[] = []
  const nextRecurring = recurring.map((r) => {
    if (!r.enabled) return r
    if (!r.days.includes(weekday)) return r
    if (r.lastMaterializedDate === today) return r
    const now = Date.now()
    created.push({
      id: randomUUID(),
      title: r.title,
      description: r.description,
      date: today,
      time: r.time,
      reminderMinutesBefore: r.reminderMinutesBefore,
      kind: r.kind,
      status: 'pending',
      notified: false,
      createdAt: now,
      updatedAt: now
    })
    return { ...r, lastMaterializedDate: today, updatedAt: now }
  })

  if (created.length === 0) return

  void store.setTasks([...store.getTasks(), ...created])
  void store.setRecurring(nextRecurring)
  rescheduleNext()
  broadcast(IPC_CHANNELS.tasksChanged)
}

function msUntilNextMidnight(): number {
  const now = new Date()
  // A few seconds past midnight, so the local date has definitely rolled over.
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5)
  return Math.max(1000, next.getTime() - now.getTime())
}

function armMidnight(): void {
  if (midnightTimer) clearTimeout(midnightTimer)
  midnightTimer = setTimeout(() => {
    materializeDueRecurring()
    armMidnight()
  }, msUntilNextMidnight())
}

export function initRecurringScheduler(): void {
  materializeDueRecurring() // catch up "today" on startup
  armMidnight()
  // Safety net: a long sleep/hibernate can make the midnight timer fire late or
  // not at all, so re-check periodically (idempotent).
  setInterval(materializeDueRecurring, 30 * 60 * 1000)
}
