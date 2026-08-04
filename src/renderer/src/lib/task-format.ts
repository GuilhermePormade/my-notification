import { format, isPast, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type { Task } from '@shared/types'

export function reminderLabel(minutes: number): string {
  if (minutes === 0) return 'Na hora'
  if (minutes % 60 === 0) {
    const hours = minutes / 60
    return hours === 1 ? '1 hora antes' : `${hours} horas antes`
  }
  return `${minutes} min antes`
}

/** A task's moment as a Date, or null for all-day tasks. */
export function taskDateTime(task: Task): Date | null {
  if (!task.time) return null
  const dt = parseISO(`${task.date}T${task.time}:00`)
  return Number.isNaN(dt.getTime()) ? null : dt
}

export function isTaskOverdue(task: Task): boolean {
  if (task.status !== 'pending') return false
  const dt = taskDateTime(task)
  if (!dt) return false
  return isPast(dt)
}

/** Elapsed ms: accumulated segments plus the open segment while running. */
export function taskElapsedMs(task: Task, now: number): number {
  const base = task.accumulatedMs ?? 0
  if (task.status === 'running' && task.startedAt != null) {
    return base + Math.max(0, now - task.startedAt)
  }
  return base
}

/** "MM:SS" under an hour, "H:MM:SS" beyond. */
export function formatStopwatch(ms: number): string {
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

export function formatDayHeading(dateKey: string): string {
  const date = parseISO(dateKey)
  const label = format(date, "EEEE, d 'de' MMMM", { locale: ptBR })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function sortTasks(a: Task, b: Task): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1
  const at = a.time ?? '99:99'
  const bt = b.time ?? '99:99'
  if (at !== bt) return at < bt ? -1 : 1
  return a.createdAt - b.createdAt
}
