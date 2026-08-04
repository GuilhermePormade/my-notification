import { existsSync, mkdirSync } from 'node:fs'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'
import {
  DEFAULT_AUTOMATION_TRIGGER,
  DEFAULT_SETTINGS,
  type ActivityDay,
  type Automation,
  type Note,
  type RecurringTask,
  type Settings,
  type Task,
  type TaskKind,
  type TaskStatus
} from '../shared/types'

/** Coerces a stored (possibly legacy) task into the current shape, backfilling
 * status/kind for tasks saved before those fields existed (old `completed`). */
function normalizeTask(raw: Record<string, unknown>): Task {
  const kind: TaskKind = raw.kind === 'presential' ? 'presential' : 'computer'
  const status: TaskStatus =
    raw.status === 'running' || raw.status === 'paused' || raw.status === 'done'
      ? raw.status
      : raw.completed === true
        ? 'done'
        : 'pending'
  const startedAt = typeof raw.startedAt === 'number' ? raw.startedAt : undefined
  const endedAt = typeof raw.endedAt === 'number' ? raw.endedAt : undefined
  // Backfill accumulated time for tasks saved before the pause feature existed.
  let accumulatedMs = typeof raw.accumulatedMs === 'number' ? raw.accumulatedMs : undefined
  if (accumulatedMs == null && status === 'done' && startedAt != null && endedAt != null) {
    accumulatedMs = Math.max(0, endedAt - startedAt)
  }
  return {
    id: String(raw.id),
    title: typeof raw.title === 'string' ? raw.title : '',
    description: typeof raw.description === 'string' ? raw.description : undefined,
    date: typeof raw.date === 'string' ? raw.date : '',
    time: typeof raw.time === 'string' ? raw.time : undefined,
    reminderMinutesBefore:
      typeof raw.reminderMinutesBefore === 'number' ? raw.reminderMinutesBefore : undefined,
    kind,
    status,
    startedAt: status === 'running' ? startedAt : undefined,
    accumulatedMs,
    endedAt,
    summary: typeof raw.summary === 'string' ? raw.summary : undefined,
    notified: raw.notified === true,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0
  }
}

/** How many days of activity history to keep on disk. */
const ACTIVITY_RETENTION_DAYS = 90

function userDataDir(): string {
  return app.getPath('userData')
}

function tasksFilePath(): string {
  return join(userDataDir(), 'tasks.json')
}

function settingsFilePath(): string {
  return join(userDataDir(), 'settings.json')
}

function activityFilePath(): string {
  return join(userDataDir(), 'activity.json')
}

function notesFilePath(): string {
  return join(userDataDir(), 'notes.json')
}

function automationsFilePath(): string {
  return join(userDataDir(), 'automations.json')
}

function recurringFilePath(): string {
  return join(userDataDir(), 'recurring.json')
}

/** Coerces a stored recurring template into the current shape (defensive against partial data). */
function normalizeRecurring(raw: Record<string, unknown>): RecurringTask {
  return {
    id: String(raw.id),
    title: typeof raw.title === 'string' ? raw.title : '',
    description: typeof raw.description === 'string' ? raw.description : undefined,
    time: typeof raw.time === 'string' ? raw.time : undefined,
    kind: raw.kind === 'presential' ? 'presential' : 'computer',
    reminderMinutesBefore:
      typeof raw.reminderMinutesBefore === 'number' ? raw.reminderMinutesBefore : undefined,
    days: Array.isArray(raw.days) ? (raw.days as number[]) : [],
    enabled: raw.enabled !== false,
    lastMaterializedDate: typeof raw.lastMaterializedDate === 'string' ? raw.lastMaterializedDate : null,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0
  }
}

/** Coerces a stored automation into the current shape (defensive against partial data). */
function normalizeAutomation(raw: Record<string, unknown>): Automation {
  const trigger = (raw.trigger ?? {}) as Record<string, unknown>
  const steps = Array.isArray(raw.steps) ? (raw.steps as Record<string, unknown>[]) : []
  return {
    id: String(raw.id),
    name: typeof raw.name === 'string' ? raw.name : 'Automação',
    steps: steps.map((s) => ({
      id: String(s.id ?? ''),
      name: typeof s.name === 'string' ? s.name : '',
      method: (s.method as Automation['steps'][number]['method']) ?? 'GET',
      url: typeof s.url === 'string' ? s.url : '',
      headers: Array.isArray(s.headers) ? (s.headers as { key: string; value: string }[]) : [],
      bodyType: (s.bodyType as Automation['steps'][number]['bodyType']) ?? 'none',
      body: typeof s.body === 'string' ? s.body : undefined,
      captures: Array.isArray(s.captures) ? (s.captures as { name: string; path: string }[]) : []
    })),
    trigger: {
      enabled: Boolean(trigger.enabled),
      days: Array.isArray(trigger.days) ? (trigger.days as number[]) : DEFAULT_AUTOMATION_TRIGGER.days,
      minTime: typeof trigger.minTime === 'string' ? trigger.minTime : DEFAULT_AUTOMATION_TRIGGER.minTime,
      maxTime: typeof trigger.maxTime === 'string' ? trigger.maxTime : DEFAULT_AUTOMATION_TRIGGER.maxTime
    },
    lastRunAt: typeof raw.lastRunAt === 'number' ? raw.lastRunAt : undefined,
    lastRunStatus: raw.lastRunStatus === 'success' || raw.lastRunStatus === 'error' ? raw.lastRunStatus : undefined,
    lastRunMessage: typeof raw.lastRunMessage === 'string' ? raw.lastRunMessage : undefined,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0
  }
}

function emptyActivityDay(date: string): ActivityDay {
  return {
    date,
    perApp: {},
    activeSeconds: 0,
    productiveSeconds: 0,
    idleSeconds: 0,
    firstActivityAt: null,
    lastActivityAt: null
  }
}

async function readJsonFile<T>(path: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(path, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** Write to a unique temp file then rename over the target — survives a crash mid-write. */
async function writeJsonFileAtomic(path: string, data: unknown): Promise<void> {
  const tmpPath = `${path}.${process.pid}.tmp`
  await writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf-8')
  await rename(tmpPath, path)
}

class Store {
  private tasks: Task[] = []
  private settings: Settings = { ...DEFAULT_SETTINGS }
  private activity: Record<string, ActivityDay> = {}
  private activityDirty = false
  private notes: Note[] = []
  private automations: Automation[] = []
  private recurring: RecurringTask[] = []

  async load(): Promise<void> {
    if (!existsSync(userDataDir())) {
      mkdirSync(userDataDir(), { recursive: true })
    }
    const rawTasks = await readJsonFile<Record<string, unknown>[]>(tasksFilePath(), [])
    this.tasks = rawTasks.map(normalizeTask)
    const savedSettings = await readJsonFile<Partial<Settings>>(settingsFilePath(), {})
    this.settings = { ...DEFAULT_SETTINGS, ...savedSettings }
    // Backfill day-of-week on productive windows saved before that field existed.
    this.settings.productiveWindows = (this.settings.productiveWindows ?? []).map((w) => ({
      start: w.start,
      end: w.end,
      days: Array.isArray(w.days) ? w.days : [0, 1, 2, 3, 4, 5, 6]
    }))
    this.activity = await readJsonFile<Record<string, ActivityDay>>(activityFilePath(), {})
    this.notes = await readJsonFile<Note[]>(notesFilePath(), [])
    const rawAutomations = await readJsonFile<Record<string, unknown>[]>(automationsFilePath(), [])
    this.automations = rawAutomations.map(normalizeAutomation)
    const rawRecurring = await readJsonFile<Record<string, unknown>[]>(recurringFilePath(), [])
    this.recurring = rawRecurring.map(normalizeRecurring)
  }

  getAutomations(): Automation[] {
    return this.automations
  }

  async setAutomations(automations: Automation[]): Promise<void> {
    this.automations = automations
    await writeJsonFileAtomic(automationsFilePath(), automations)
  }

  getRecurring(): RecurringTask[] {
    return this.recurring
  }

  async setRecurring(recurring: RecurringTask[]): Promise<void> {
    this.recurring = recurring
    await writeJsonFileAtomic(recurringFilePath(), recurring)
  }

  getNotes(): Note[] {
    return this.notes
  }

  async setNotes(notes: Note[]): Promise<void> {
    this.notes = notes
    await writeJsonFileAtomic(notesFilePath(), notes)
  }

  getTasks(): Task[] {
    return this.tasks
  }

  async setTasks(tasks: Task[]): Promise<void> {
    this.tasks = tasks
    await writeJsonFileAtomic(tasksFilePath(), tasks)
  }

  getSettings(): Settings {
    return this.settings
  }

  async setSettings(settings: Settings): Promise<void> {
    this.settings = settings
    await writeJsonFileAtomic(settingsFilePath(), settings)
  }

  // --- Activity ---

  getActivityDay(date: string): ActivityDay {
    const stored = this.activity[date]
    // Merge over defaults so days saved before newer fields (e.g. productiveSeconds) are complete.
    return stored ? { ...emptyActivityDay(date), ...stored } : emptyActivityDay(date)
  }

  /** Dates that have recorded data, newest first. */
  getActivityDates(): string[] {
    return Object.keys(this.activity).sort((a, b) => b.localeCompare(a))
  }

  /** Adds active foreground time for an app on a given day (kept in memory; flushed later). */
  addActiveTime(date: string, appName: string, seconds: number, at: number): void {
    if (seconds <= 0) return
    const day = this.activity[date] ?? emptyActivityDay(date)
    day.perApp[appName] = (day.perApp[appName] ?? 0) + seconds
    day.activeSeconds += seconds
    day.firstActivityAt = day.firstActivityAt ?? at
    day.lastActivityAt = at
    this.activity[date] = day
    this.activityDirty = true
  }

  addIdleTime(date: string, seconds: number): void {
    if (seconds <= 0) return
    const day = this.activity[date] ?? emptyActivityDay(date)
    day.idleSeconds += seconds
    this.activity[date] = day
    this.activityDirty = true
  }

  /** Active time that fell within a configured productive window. */
  addProductiveTime(date: string, seconds: number): void {
    if (seconds <= 0) return
    const day = this.activity[date] ?? emptyActivityDay(date)
    day.productiveSeconds = (day.productiveSeconds ?? 0) + seconds
    this.activity[date] = day
    this.activityDirty = true
  }

  /** Persists activity to disk if it changed, pruning anything past the retention window. */
  async flushActivity(): Promise<void> {
    if (!this.activityDirty) return
    this.pruneActivity()
    this.activityDirty = false
    await writeJsonFileAtomic(activityFilePath(), this.activity)
  }

  private pruneActivity(): void {
    const dates = Object.keys(this.activity)
    if (dates.length <= ACTIVITY_RETENTION_DAYS) return
    const keep = new Set(dates.sort((a, b) => b.localeCompare(a)).slice(0, ACTIVITY_RETENTION_DAYS))
    for (const date of dates) {
      if (!keep.has(date)) delete this.activity[date]
    }
  }
}

export const store = new Store()
