import {
  DEFAULT_AUTOMATION_TRIGGER,
  DEFAULT_SETTINGS,
  type ActivityDay,
  type Automation,
  type Note,
  type RecurringTask,
  type Settings,
  type Task
} from '@shared/types'

/**
 * Same shape as the preload's `window.api` (see src/preload/index.d.ts). When
 * running outside Electron — i.e. this renderer opened directly in a regular
 * browser tab during development — `window.api` doesn't exist, so we fall
 * back to a localStorage-backed mock with an identical interface. That lets
 * the UI be built and visually checked in a normal browser tab.
 */
type Api = Window['api']

function createBrowserMockApi(): Api {
  const TASKS_KEY = 'mock:tasks'
  const SETTINGS_KEY = 'mock:settings'
  const NOTES_KEY = 'mock:notes'
  const AUTOMATIONS_KEY = 'mock:automations'
  const VAULT_KEY = 'mock:vault'
  const RECURRING_KEY = 'mock:recurring'
  const tasksListeners = new Set<() => void>()
  const settingsListeners = new Set<() => void>()
  const notesListeners = new Set<() => void>()
  const automationsListeners = new Set<() => void>()
  const vaultListeners = new Set<() => void>()
  const recurringListeners = new Set<() => void>()
  let vaultUnlocked = false

  function readNotes(): Note[] {
    try {
      const raw = localStorage.getItem(NOTES_KEY)
      return raw ? (JSON.parse(raw) as Note[]) : []
    } catch {
      return []
    }
  }

  function writeNotes(notes: Note[]): void {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes))
    notesListeners.forEach((cb) => cb())
  }

  function readTasks(): Task[] {
    try {
      const raw = localStorage.getItem(TASKS_KEY)
      return raw ? (JSON.parse(raw) as Task[]) : []
    } catch {
      return []
    }
  }

  function writeTasks(tasks: Task[]): void {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks))
    tasksListeners.forEach((cb) => cb())
  }

  function mockElapsed(task: Task): number {
    const base = task.accumulatedMs ?? 0
    if (task.status === 'running' && task.startedAt != null) {
      return base + Math.max(0, Date.now() - task.startedAt)
    }
    return base
  }

  function mutateTask(id: string, patch: (task: Task) => Partial<Task>): Task {
    const tasks = readTasks()
    const index = tasks.findIndex((t) => t.id === id)
    if (index === -1) throw new Error('Tarefa não encontrada.')
    const next: Task = { ...tasks[index], ...patch(tasks[index]), updatedAt: Date.now() }
    const updated = [...tasks]
    updated[index] = next
    writeTasks(updated)
    return next
  }

  function readSettings(): Settings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY)
      return raw
        ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) }
        : { ...DEFAULT_SETTINGS }
    } catch {
      return { ...DEFAULT_SETTINGS }
    }
  }

  function writeSettings(settings: Settings): void {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    settingsListeners.forEach((cb) => cb())
  }

  function generateId(): string {
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`
  }

  function readAutomations(): Automation[] {
    try {
      const raw = localStorage.getItem(AUTOMATIONS_KEY)
      return raw ? (JSON.parse(raw) as Automation[]) : []
    } catch {
      return []
    }
  }

  function writeAutomations(list: Automation[]): void {
    localStorage.setItem(AUTOMATIONS_KEY, JSON.stringify(list))
    automationsListeners.forEach((cb) => cb())
  }

  interface MockVault {
    initialized: boolean
    keys: string[]
  }
  function readVault(): MockVault {
    try {
      const raw = localStorage.getItem(VAULT_KEY)
      return raw ? (JSON.parse(raw) as MockVault) : { initialized: false, keys: [] }
    } catch {
      return { initialized: false, keys: [] }
    }
  }
  function writeVault(v: MockVault): void {
    localStorage.setItem(VAULT_KEY, JSON.stringify(v))
    vaultListeners.forEach((cb) => cb())
  }

  function readRecurring(): RecurringTask[] {
    try {
      const raw = localStorage.getItem(RECURRING_KEY)
      return raw ? (JSON.parse(raw) as RecurringTask[]) : []
    } catch {
      return []
    }
  }
  function writeRecurring(list: RecurringTask[]): void {
    localStorage.setItem(RECURRING_KEY, JSON.stringify(list))
    recurringListeners.forEach((cb) => cb())
  }

  return {
    tasks: {
      list: async () => readTasks(),
      create: async (input) => {
        const now = Date.now()
        const task: Task = {
          id: generateId(),
          title: input.title,
          description: input.description,
          date: input.date,
          time: input.time,
          reminderMinutesBefore: input.reminderMinutesBefore,
          kind: input.kind ?? 'computer',
          status: 'pending',
          notified: false,
          createdAt: now,
          updatedAt: now
        }
        writeTasks([...readTasks(), task])
        return task
      },
      update: async (id, patch) => {
        const tasks = readTasks()
        const index = tasks.findIndex((t) => t.id === id)
        if (index === -1) throw new Error('Tarefa não encontrada.')
        const next: Task = { ...tasks[index], ...patch, updatedAt: Date.now() }
        // Re-base a running task when its total is corrected, matching the main process.
        if ('accumulatedMs' in patch && next.status === 'running') next.startedAt = Date.now()
        const updated = [...tasks]
        updated[index] = next
        writeTasks(updated)
        return next
      },
      remove: async (id) => {
        writeTasks(readTasks().filter((t) => t.id !== id))
      },
      start: async (id) => mutateTask(id, () => ({
        status: 'running',
        startedAt: Date.now(),
        accumulatedMs: 0,
        endedAt: undefined,
        summary: undefined,
        notified: true
      })),
      pause: async (id) =>
        mutateTask(id, (t) => ({
          status: 'paused',
          accumulatedMs: mockElapsed(t),
          startedAt: undefined
        })),
      resume: async (id) => mutateTask(id, () => ({ status: 'running', startedAt: Date.now() })),
      finish: async (id, summary) =>
        mutateTask(id, (t) => ({
          status: 'done',
          accumulatedMs: mockElapsed(t),
          startedAt: undefined,
          endedAt: Date.now(),
          summary: summary?.trim() || undefined
        }))
    },
    reminder: {
      get: async () => null,
      execute: async () => {},
      snooze: async () => {},
      onRefresh: () => () => {}
    },
    settings: {
      get: async () => readSettings(),
      update: async (patch) => {
        const next = { ...readSettings(), ...patch }
        writeSettings(next)
        return next
      }
    },
    activity: {
      get: async () => buildMockActivity(),
      getWeek: async () => buildMockWeek()
    },
    notes: {
      list: async () => readNotes(),
      create: async (input) => {
        const now = Date.now()
        const note: Note = {
          id: generateId(),
          content: input.content ?? '',
          color: input.color ?? 'default',
          categories: input.categories ?? [],
          createdAt: now,
          updatedAt: now
        }
        writeNotes([note, ...readNotes()])
        return note
      },
      update: async (id, patch) => {
        const notes = readNotes()
        const index = notes.findIndex((n) => n.id === id)
        if (index === -1) throw new Error('Nota não encontrada.')
        const next: Note = {
          ...notes[index],
          ...patch,
          categories: patch.categories ?? notes[index].categories ?? [],
          updatedAt: Date.now()
        }
        const updated = [...notes]
        updated[index] = next
        writeNotes(updated)
        return next
      },
      remove: async (id) => {
        writeNotes(readNotes().filter((n) => n.id !== id))
      }
    },
    break: {
      done: async () => {},
      skip: async () => {},
      snooze: async () => {},
      onPrompt: () => () => {}
    },
    water: {
      done: async () => {},
      snooze: async () => {},
      onPrompt: () => () => {}
    },
    quickNote: {
      hide: async () => {},
      toggle: async () => {}
    },
    quickTask: {
      hide: async () => {},
      toggle: async () => {}
    },
    showApp: async () => {},
    board: {
      hideSelf: async () => {}
    },
    widget: {
      setCollapsed: async () => {},
      onReminder: () => () => {},
      onReminderCleared: () => () => {}
    },
    automations: {
      list: async () => readAutomations(),
      create: async (input) => {
        const now = Date.now()
        const automation: Automation = {
          id: generateId(),
          name: input.name,
          steps: input.steps ?? [],
          trigger: input.trigger ?? { ...DEFAULT_AUTOMATION_TRIGGER },
          createdAt: now,
          updatedAt: now
        }
        writeAutomations([...readAutomations(), automation])
        return automation
      },
      update: async (id, patch) => {
        const list = readAutomations()
        const index = list.findIndex((a) => a.id === id)
        if (index === -1) throw new Error('Automação não encontrada.')
        const next: Automation = { ...list[index], ...patch, updatedAt: Date.now() }
        const updated = [...list]
        updated[index] = next
        writeAutomations(updated)
        return next
      },
      remove: async (id) => {
        writeAutomations(readAutomations().filter((a) => a.id !== id))
      },
      run: async (id) => {
        const list = readAutomations()
        const index = list.findIndex((a) => a.id === id)
        if (index !== -1) {
          const updated = [...list]
          updated[index] = {
            ...list[index],
            lastRunAt: Date.now(),
            lastRunStatus: 'success',
            lastRunMessage: 'Simulado no navegador',
            updatedAt: Date.now()
          }
          writeAutomations(updated)
        }
        return { ok: true, message: 'Simulado no navegador (sem chamada real).', steps: [] }
      },
      reminderGet: async () => null,
      reminderSnooze: async () => {},
      reminderSkip: async () => {},
      onReminder: () => () => {},
      onReminderCleared: () => () => {}
    },
    vault: {
      status: async () => ({ ...readVault(), unlocked: vaultUnlocked }),
      setup: async () => {
        const v = { initialized: true, keys: [] as string[] }
        writeVault(v)
        vaultUnlocked = true
        return { ...v, unlocked: true }
      },
      unlock: async () => {
        vaultUnlocked = true
        const v = readVault()
        return { ...v, unlocked: true }
      },
      lock: async () => {
        vaultUnlocked = false
        const v = readVault()
        return { ...v, unlocked: false }
      },
      setSecret: async (key) => {
        const v = readVault()
        if (!v.keys.includes(key)) v.keys = [...v.keys, key].sort()
        writeVault(v)
        return { ...v, unlocked: vaultUnlocked }
      },
      removeSecret: async (key) => {
        const v = readVault()
        v.keys = v.keys.filter((k) => k !== key)
        writeVault(v)
        return { ...v, unlocked: vaultUnlocked }
      }
    },
    startup: {
      pickFile: async () => null,
      launchOne: async () => {},
      launchAll: async () => {}
    },
    recurring: {
      list: async () => readRecurring(),
      create: async (input) => {
        const now = Date.now()
        const nowDate = new Date()
        const today = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`
        const r: RecurringTask = {
          id: generateId(),
          title: input.title,
          description: input.description,
          time: input.time,
          kind: input.kind ?? 'computer',
          reminderMinutesBefore: input.reminderMinutesBefore,
          days: input.days ?? [],
          enabled: input.enabled !== false,
          lastMaterializedDate: null,
          createdAt: now,
          updatedAt: now
        }
        // Mirror the main process: create today's instance immediately if it applies.
        if (r.enabled && r.days.includes(nowDate.getDay())) {
          writeTasks([
            ...readTasks(),
            {
              id: generateId(),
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
            }
          ])
          r.lastMaterializedDate = today
        }
        writeRecurring([...readRecurring(), r])
        return r
      },
      update: async (id, patch) => {
        const list = readRecurring()
        const index = list.findIndex((r) => r.id === id)
        if (index === -1) throw new Error('Recorrência não encontrada.')
        const next: RecurringTask = { ...list[index], ...patch, updatedAt: Date.now() }
        const updated = [...list]
        updated[index] = next
        writeRecurring(updated)
        return next
      },
      remove: async (id) => {
        writeRecurring(readRecurring().filter((r) => r.id !== id))
      }
    },
    onAutomationsChanged: (callback) => {
      automationsListeners.add(callback)
      return () => automationsListeners.delete(callback)
    },
    onVaultChanged: (callback) => {
      vaultListeners.add(callback)
      return () => vaultListeners.delete(callback)
    },
    onRecurringChanged: (callback) => {
      recurringListeners.add(callback)
      return () => recurringListeners.delete(callback)
    },
    onTasksChanged: (callback) => {
      tasksListeners.add(callback)
      return () => tasksListeners.delete(callback)
    },
    onSettingsChanged: (callback) => {
      settingsListeners.add(callback)
      return () => settingsListeners.delete(callback)
    },
    onActivityChanged: () => {
      // The mock has no live ticker; nothing to subscribe to in the browser.
      return () => {}
    },
    onNotesChanged: (callback) => {
      notesListeners.add(callback)
      return () => notesListeners.delete(callback)
    }
  }
}

/** Plausible fake data so the Activity tab can be designed/checked in a plain browser. */
function buildMockActivity(): Awaited<ReturnType<Api['activity']['get']>> {
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`
  const perApp: Record<string, number> = {
    'Visual Studio Code': 8160,
    'Google Chrome': 5430,
    Slack: 1770,
    Figma: 1260,
    Spotify: 900,
    Terminal: 540,
    Notion: 450
  }
  const activeSeconds = Object.values(perApp).reduce((sum, s) => sum + s, 0)
  return {
    day: {
      date: today,
      perApp,
      activeSeconds,
      productiveSeconds: 12960,
      idleSeconds: 3720,
      firstActivityAt: now.getTime() - activeSeconds * 1000,
      lastActivityAt: now.getTime()
    },
    availableDates: [today],
    tracking: true,
    currentApp: 'Visual Studio Code',
    isIdle: false,
    currentIdleSeconds: 8,
    idleThresholdSeconds: 300
  }
}

/** Fake 7-day history so the weekly chart can be designed/checked in a browser. */
function buildMockWeek(): ActivityDay[] {
  const apps = ['Visual Studio Code', 'Google Chrome', 'Slack', 'Figma', 'Spotify']
  const now = new Date()
  const days: ActivityDay[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(now.getDate() - i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`
    const weekend = d.getDay() === 0 || d.getDay() === 6
    const scale = weekend ? 0.35 : 1
    const perApp: Record<string, number> = {}
    apps.forEach((app, idx) => {
      // Deterministic-ish spread, lighter on weekends. Varies by day index.
      const base = [7200, 4800, 1800, 1500, 900][idx] ?? 600
      perApp[app] = Math.round(base * scale * (0.7 + ((i + idx) % 3) * 0.2))
    })
    const activeSeconds = Object.values(perApp).reduce((s, v) => s + v, 0)
    days.push({
      date: key,
      perApp,
      activeSeconds,
      productiveSeconds: Math.round(activeSeconds * 0.6),
      idleSeconds: Math.round(activeSeconds * 0.2),
      firstActivityAt: d.getTime(),
      lastActivityAt: d.getTime()
    })
  }
  return days
}

export const api: Api =
  typeof window !== 'undefined' && window.api ? window.api : createBrowserMockApi()
