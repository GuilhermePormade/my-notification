import { IPC_CHANNELS, type Task } from '../shared/types'
import { broadcast } from './broadcast'
import { store } from './store'

/**
 * Status transitions shared by the IPC handlers and the reminder widget.
 * Time is tracked as `accumulatedMs` (finished segments) + the current running
 * segment (now - startedAt). Pausing folds the current segment into the
 * accumulator; resuming opens a new segment. These mutate the store and notify
 * renderers, but do NOT reschedule reminders — callers do that.
 */

function replace(id: string, patch: Partial<Task>): Task | null {
  const tasks = store.getTasks()
  const index = tasks.findIndex((t) => t.id === id)
  if (index === -1) return null
  const next: Task = { ...tasks[index], ...patch, updatedAt: Date.now() }
  const updated = [...tasks]
  updated[index] = next
  void store.setTasks(updated).then(() => broadcast(IPC_CHANNELS.tasksChanged))
  return next
}

/** ms elapsed so far (accumulator + open segment if running). */
function currentElapsed(task: Task, now: number): number {
  const base = task.accumulatedMs ?? 0
  if (task.status === 'running' && task.startedAt != null) {
    return base + Math.max(0, now - task.startedAt)
  }
  return base
}

export async function startTask(id: string): Promise<Task | null> {
  return replace(id, {
    status: 'running',
    startedAt: Date.now(),
    accumulatedMs: 0,
    endedAt: undefined,
    summary: undefined,
    // The reminder is resolved once the task starts.
    notified: true
  })
}

export async function pauseTask(id: string): Promise<Task | null> {
  const task = store.getTasks().find((t) => t.id === id)
  if (!task) return null
  const now = Date.now()
  return replace(id, {
    status: 'paused',
    accumulatedMs: currentElapsed(task, now),
    startedAt: undefined
  })
}

export async function resumeTask(id: string): Promise<Task | null> {
  return replace(id, { status: 'running', startedAt: Date.now() })
}

export async function finishTask(id: string, summary?: string): Promise<Task | null> {
  const task = store.getTasks().find((t) => t.id === id)
  if (!task) return null
  const now = Date.now()
  const clean = typeof summary === 'string' ? summary.trim().slice(0, 2000) : undefined
  return replace(id, {
    status: 'done',
    accumulatedMs: currentElapsed(task, now),
    startedAt: undefined,
    endedAt: now,
    summary: clean || undefined
  })
}
