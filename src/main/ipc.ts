import { randomUUID } from 'node:crypto'
import { BrowserWindow, dialog, ipcMain, type OpenDialogOptions } from 'electron'
import {
  DEFAULT_AUTOMATION_TRIGGER,
  IPC_CHANNELS,
  NOTE_COLORS,
  type ActivityDay,
  type ActivitySnapshot,
  type Automation,
  type AutomationTrigger,
  type AutomationUpdateInput,
  type CaptureRule,
  type HttpBodyType,
  type HttpHeader,
  type HttpMethod,
  type HttpStep,
  type NewAutomationInput,
  type NewNoteInput,
  type NewRecurringInput,
  type NewTaskInput,
  type Note,
  type NoteColor,
  type NoteUpdateInput,
  type ProductiveWindow,
  type RecurringTask,
  type RecurringUpdateInput,
  type Settings,
  type SettingsUpdateInput,
  type StartupApp,
  type Task,
  type TaskKind,
  type TaskUpdateInput
} from '../shared/types'
import { applyActivityTracking, getLiveActivityState } from './activity-tracker'
import { applyLaunchAtLogin } from './auto-launch'
import { completeBreak, skipBreak, snoozeBreak } from './break-reminder'
import { completeWater, rescheduleWaterReminder, snoozeWater } from './water-reminder'
import { runAutomation, runStatusOf } from './automation-runner'
import { launchAllStartupApps, launchApp } from './startup-apps'
import { materializeDueRecurring } from './recurring-scheduler'
import {
  getCurrentAutomationReminder,
  onAutomationRan,
  skipAutomationToday,
  snoozeAutomationReminder
} from './automation-scheduler'
import {
  getVaultStatus,
  lockVault,
  removeSecret,
  setSecret,
  setupVault,
  unlockVault
} from './vault'
import { broadcast } from './broadcast'
import {
  clearReminderState,
  getCurrentReminderTask,
  reminderExecute,
  reminderSnooze,
  rescheduleNext
} from './scheduler'
import { store } from './store'
import { finishTask, pauseTask, resumeTask, startTask } from './task-actions'
import { focusMainWindow, getMainWindow } from './window'
import { hideQuickNote, toggleQuickNote } from './quick-note-window'
import { hideQuickTask, toggleQuickTask } from './quick-task-window'
import { setWidgetCollapsed } from './widget-window'

function sanitizeKind(kind: unknown): TaskKind {
  return kind === 'presential' ? 'presential' : 'computer'
}

function sanitizeNoteColor(color: unknown): NoteColor {
  return typeof color === 'string' && (NOTE_COLORS as string[]).includes(color)
    ? (color as NoteColor)
    : 'default'
}

function sanitizeNoteContent(content: unknown): string {
  if (typeof content !== 'string') return ''
  return content.slice(0, 10_000)
}

function sanitizeCategories(categories: unknown): string[] {
  if (!Array.isArray(categories)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of categories) {
    if (typeof raw !== 'string') continue
    const value = raw.trim().toLowerCase().slice(0, 40)
    if (value && !seen.has(value)) {
      seen.add(value)
      out.push(value)
    }
  }
  return out.slice(0, 20)
}

function sanitizeTitle(title: unknown): string {
  if (typeof title !== 'string') return ''
  return title.trim().slice(0, 200)
}

function sanitizeDate(date: unknown): string | null {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  return date
}

function sanitizeTime(time: unknown): string | undefined {
  if (typeof time !== 'string' || !/^\d{2}:\d{2}$/.test(time)) return undefined
  return time
}

function sanitizeReminder(minutes: unknown): number | undefined {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 0) return undefined
  return Math.round(minutes)
}

function sanitizeDays(value: unknown): number[] {
  if (!Array.isArray(value)) return []
  const set = new Set<number>()
  for (const d of value) {
    const n = typeof d === 'number' ? Math.trunc(d) : NaN
    if (n >= 0 && n <= 6) set.add(n)
  }
  return [...set].sort((a, b) => a - b)
}

function sanitizeProductiveWindows(value: unknown): ProductiveWindow[] | null {
  if (!Array.isArray(value)) return null
  const out: ProductiveWindow[] = []
  for (const raw of value) {
    const start = sanitizeTime((raw as ProductiveWindow)?.start)
    const end = sanitizeTime((raw as ProductiveWindow)?.end)
    if (start && end) out.push({ start, end, days: sanitizeDays((raw as ProductiveWindow)?.days) })
  }
  return out.slice(0, 20)
}

const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
const BODY_TYPES: HttpBodyType[] = ['none', 'json', 'form', 'text']

function sanitizeHeaders(value: unknown): HttpHeader[] {
  if (!Array.isArray(value)) return []
  const out: HttpHeader[] = []
  for (const raw of value) {
    const key = typeof (raw as HttpHeader)?.key === 'string' ? (raw as HttpHeader).key.trim().slice(0, 200) : ''
    const val = typeof (raw as HttpHeader)?.value === 'string' ? (raw as HttpHeader).value.slice(0, 2000) : ''
    if (key) out.push({ key, value: val })
  }
  return out.slice(0, 30)
}

function sanitizeCaptures(value: unknown): CaptureRule[] {
  if (!Array.isArray(value)) return []
  const out: CaptureRule[] = []
  for (const raw of value) {
    const name = typeof (raw as CaptureRule)?.name === 'string' ? (raw as CaptureRule).name.trim().slice(0, 80) : ''
    const path = typeof (raw as CaptureRule)?.path === 'string' ? (raw as CaptureRule).path.trim().slice(0, 200) : ''
    if (name && path) out.push({ name, path })
  }
  return out.slice(0, 20)
}

function sanitizeSteps(value: unknown): HttpStep[] {
  if (!Array.isArray(value)) return []
  const out: HttpStep[] = []
  for (const raw of value as Record<string, unknown>[]) {
    out.push({
      id: typeof raw?.id === 'string' && raw.id ? raw.id : randomUUID(),
      name: typeof raw?.name === 'string' ? raw.name.trim().slice(0, 100) : '',
      method: HTTP_METHODS.includes(raw?.method as HttpMethod) ? (raw.method as HttpMethod) : 'GET',
      url: typeof raw?.url === 'string' ? raw.url.trim().slice(0, 2000) : '',
      headers: sanitizeHeaders(raw?.headers),
      bodyType: BODY_TYPES.includes(raw?.bodyType as HttpBodyType) ? (raw.bodyType as HttpBodyType) : 'none',
      body: typeof raw?.body === 'string' ? raw.body.slice(0, 20_000) : undefined,
      captures: sanitizeCaptures(raw?.captures)
    })
  }
  return out.slice(0, 25)
}

function sanitizeTrigger(value: unknown): AutomationTrigger {
  const t = (value ?? {}) as Record<string, unknown>
  return {
    enabled: Boolean(t.enabled),
    days: sanitizeDays(t.days),
    minTime: sanitizeTime(t.minTime) ?? DEFAULT_AUTOMATION_TRIGGER.minTime,
    maxTime: sanitizeTime(t.maxTime) ?? DEFAULT_AUTOMATION_TRIGGER.maxTime
  }
}

function sanitizeStartupApps(value: unknown): StartupApp[] {
  if (!Array.isArray(value)) return []
  const out: StartupApp[] = []
  for (const raw of value as Record<string, unknown>[]) {
    const path = typeof raw?.path === 'string' ? raw.path.trim().slice(0, 1000) : ''
    if (!path) continue
    const args = typeof raw?.args === 'string' && raw.args.trim() ? raw.args.slice(0, 1000) : undefined
    out.push({
      id: typeof raw?.id === 'string' && raw.id ? raw.id : randomUUID(),
      name: typeof raw?.name === 'string' ? raw.name.trim().slice(0, 100) : '',
      path,
      args,
      enabled: raw?.enabled !== false
    })
  }
  return out.slice(0, 50)
}

export function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.tasksList, () => store.getTasks())

  ipcMain.handle(IPC_CHANNELS.tasksCreate, async (_event, input: NewTaskInput) => {
    const title = sanitizeTitle(input?.title)
    const date = sanitizeDate(input?.date)
    if (!title || !date) {
      throw new Error('Tarefa inválida: título e data são obrigatórios.')
    }

    const now = Date.now()
    const task: Task = {
      id: randomUUID(),
      title,
      description: input.description?.trim() || undefined,
      date,
      time: sanitizeTime(input.time),
      reminderMinutesBefore: sanitizeReminder(input.reminderMinutesBefore),
      kind: sanitizeKind(input.kind),
      status: 'pending',
      notified: false,
      createdAt: now,
      updatedAt: now
    }

    await store.setTasks([...store.getTasks(), task])
    rescheduleNext()
    broadcast(IPC_CHANNELS.tasksChanged)
    return task
  })

  ipcMain.handle(IPC_CHANNELS.tasksUpdate, async (_event, id: string, patch: TaskUpdateInput) => {
    const tasks = store.getTasks()
    const index = tasks.findIndex((t) => t.id === id)
    if (index === -1) {
      throw new Error('Tarefa não encontrada.')
    }

    const existing = tasks[index]
    const next: Task = { ...existing, updatedAt: Date.now() }

    if ('title' in patch) next.title = sanitizeTitle(patch.title) || existing.title
    if ('description' in patch) next.description = patch.description?.trim() || undefined
    if ('date' in patch) next.date = sanitizeDate(patch.date) || existing.date
    if ('time' in patch) next.time = sanitizeTime(patch.time)
    if ('reminderMinutesBefore' in patch) {
      next.reminderMinutesBefore = sanitizeReminder(patch.reminderMinutesBefore)
    }
    if ('kind' in patch) next.kind = sanitizeKind(patch.kind)
    if ('accumulatedMs' in patch) {
      const value = patch.accumulatedMs
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
        next.accumulatedMs = Math.round(value)
        // Re-base a running task so the corrected total is exact and keeps counting.
        if (next.status === 'running') next.startedAt = Date.now()
      }
    }
    if ('summary' in patch) {
      const s = typeof patch.summary === 'string' ? patch.summary.trim() : ''
      next.summary = s ? s.slice(0, 2000) : undefined
    }

    // Anything that changes timing makes the reminder eligible to fire again;
    // reset its notified flag and drop any snooze/exact/prompt state.
    const timingChanged = 'date' in patch || 'time' in patch || 'reminderMinutesBefore' in patch
    if (timingChanged) {
      next.notified = false
      clearReminderState(id)
    }

    const updated = [...tasks]
    updated[index] = next
    await store.setTasks(updated)
    rescheduleNext()
    broadcast(IPC_CHANNELS.tasksChanged)
    return next
  })

  ipcMain.handle(IPC_CHANNELS.tasksStart, async (_event, id: string) => {
    const task = await startTask(id)
    if (!task) throw new Error('Tarefa não encontrada.')
    clearReminderState(id)
    rescheduleNext()
    return task
  })

  ipcMain.handle(IPC_CHANNELS.tasksPause, async (_event, id: string) => {
    const task = await pauseTask(id)
    if (!task) throw new Error('Tarefa não encontrada.')
    return task
  })

  ipcMain.handle(IPC_CHANNELS.tasksResume, async (_event, id: string) => {
    const task = await resumeTask(id)
    if (!task) throw new Error('Tarefa não encontrada.')
    return task
  })

  ipcMain.handle(IPC_CHANNELS.tasksFinish, async (_event, id: string, summary?: string) => {
    const task = await finishTask(id, typeof summary === 'string' ? summary : undefined)
    if (!task) throw new Error('Tarefa não encontrada.')
    rescheduleNext()
    return task
  })

  ipcMain.handle(IPC_CHANNELS.tasksRemove, async (_event, id: string) => {
    const remaining = store.getTasks().filter((t) => t.id !== id)
    await store.setTasks(remaining)
    clearReminderState(id)
    rescheduleNext()
    broadcast(IPC_CHANNELS.tasksChanged)
  })

  ipcMain.handle(IPC_CHANNELS.settingsGet, () => store.getSettings())

  ipcMain.handle(IPC_CHANNELS.settingsUpdate, async (_event, patch: SettingsUpdateInput) => {
    const current = store.getSettings()
    const next: Settings = { ...current }

    if (patch.morningWindowStart !== undefined) {
      next.morningWindowStart = sanitizeTime(patch.morningWindowStart) || current.morningWindowStart
    }
    if (patch.morningWindowEnd !== undefined) {
      next.morningWindowEnd = sanitizeTime(patch.morningWindowEnd) || current.morningWindowEnd
    }
    if (patch.autoShowEnabled !== undefined) {
      next.autoShowEnabled = Boolean(patch.autoShowEnabled)
    }
    if (patch.defaultReminderMinutes !== undefined) {
      next.defaultReminderMinutes =
        sanitizeReminder(patch.defaultReminderMinutes) ?? current.defaultReminderMinutes
    }
    if (patch.launchAtLogin !== undefined) {
      next.launchAtLogin = Boolean(patch.launchAtLogin)
    }
    if (patch.activityTrackingEnabled !== undefined) {
      next.activityTrackingEnabled = Boolean(patch.activityTrackingEnabled)
    }
    if (patch.idleThresholdSeconds !== undefined) {
      const value = sanitizeReminder(patch.idleThresholdSeconds)
      next.idleThresholdSeconds =
        value === undefined ? current.idleThresholdSeconds : Math.min(Math.max(value, 5), 3600)
    }
    if (patch.breakReminderEnabled !== undefined) {
      next.breakReminderEnabled = Boolean(patch.breakReminderEnabled)
    }
    if (patch.workReminderMinutes !== undefined) {
      const value = sanitizeReminder(patch.workReminderMinutes)
      next.workReminderMinutes =
        value === undefined ? current.workReminderMinutes : Math.min(Math.max(value, 1), 480)
    }
    if (patch.restMinutes !== undefined) {
      const value = sanitizeReminder(patch.restMinutes)
      next.restMinutes = value === undefined ? current.restMinutes : Math.min(Math.max(value, 1), 120)
    }
    if (patch.waterReminderEnabled !== undefined) {
      next.waterReminderEnabled = Boolean(patch.waterReminderEnabled)
    }
    if (patch.waterReminderMinutes !== undefined) {
      const value = sanitizeReminder(patch.waterReminderMinutes)
      next.waterReminderMinutes =
        value === undefined ? current.waterReminderMinutes : Math.min(Math.max(value, 1), 480)
    }
    if (patch.theme !== undefined) {
      next.theme = patch.theme === 'light' || patch.theme === 'dark' ? patch.theme : 'system'
    }
    if (patch.productiveWindows !== undefined) {
      const windows = sanitizeProductiveWindows(patch.productiveWindows)
      if (windows) next.productiveWindows = windows
    }
    if (patch.launchAppsAtStartup !== undefined) {
      next.launchAppsAtStartup = Boolean(patch.launchAppsAtStartup)
    }
    if (patch.startupApps !== undefined) {
      next.startupApps = sanitizeStartupApps(patch.startupApps)
    }

    await store.setSettings(next)

    if (patch.launchAtLogin !== undefined) {
      applyLaunchAtLogin(next.launchAtLogin)
    }
    if (patch.activityTrackingEnabled !== undefined) {
      applyActivityTracking(next.activityTrackingEnabled)
    }
    if (patch.waterReminderEnabled !== undefined || patch.waterReminderMinutes !== undefined) {
      rescheduleWaterReminder()
    }

    broadcast(IPC_CHANNELS.settingsChanged)
    return next
  })

  ipcMain.handle(IPC_CHANNELS.activityGet, (_event, date?: string) => {
    const settings = store.getSettings()
    const targetDate = sanitizeDate(date) ?? todayKey()
    const live = getLiveActivityState()
    const snapshot: ActivitySnapshot = {
      day: store.getActivityDay(targetDate),
      availableDates: store.getActivityDates(),
      tracking: live.tracking,
      currentApp: live.currentApp,
      isIdle: live.isIdle,
      currentIdleSeconds: live.currentIdleSeconds,
      idleThresholdSeconds: settings.idleThresholdSeconds
    }
    return snapshot
  })

  // Last `days` calendar days (oldest→newest), including empty days, for charts.
  ipcMain.handle(IPC_CHANNELS.activityWeek, (_event, days?: number): ActivityDay[] => {
    const count = typeof days === 'number' && days > 0 && days <= 31 ? Math.round(days) : 7
    return lastNDateKeys(count).map((key) => store.getActivityDay(key))
  })

  // --- Notes ---

  ipcMain.handle(IPC_CHANNELS.notesList, () => store.getNotes())

  ipcMain.handle(IPC_CHANNELS.notesCreate, async (_event, input: NewNoteInput) => {
    const now = Date.now()
    const note: Note = {
      id: randomUUID(),
      content: sanitizeNoteContent(input?.content),
      color: sanitizeNoteColor(input?.color),
      categories: sanitizeCategories(input?.categories),
      createdAt: now,
      updatedAt: now
    }
    await store.setNotes([note, ...store.getNotes()])
    broadcast(IPC_CHANNELS.notesChanged)
    return note
  })

  ipcMain.handle(IPC_CHANNELS.notesUpdate, async (_event, id: string, patch: NoteUpdateInput) => {
    const notes = store.getNotes()
    const index = notes.findIndex((n) => n.id === id)
    if (index === -1) throw new Error('Nota não encontrada.')
    const next: Note = { ...notes[index], updatedAt: Date.now() }
    if ('content' in patch) next.content = sanitizeNoteContent(patch.content)
    if ('color' in patch) next.color = sanitizeNoteColor(patch.color)
    // Normalize categories on any update (also backfills notes saved before the field existed).
    next.categories = sanitizeCategories('categories' in patch ? patch.categories : notes[index].categories)
    const updated = [...notes]
    updated[index] = next
    await store.setNotes(updated)
    broadcast(IPC_CHANNELS.notesChanged)
    return next
  })

  ipcMain.handle(IPC_CHANNELS.notesRemove, async (_event, id: string) => {
    await store.setNotes(store.getNotes().filter((n) => n.id !== id))
    broadcast(IPC_CHANNELS.notesChanged)
  })

  // --- Break reminder controls (from the renderer's break dialog) ---

  ipcMain.handle(IPC_CHANNELS.breakDone, () => completeBreak())
  ipcMain.handle(IPC_CHANNELS.breakSkip, () => skipBreak())
  ipcMain.handle(IPC_CHANNELS.breakSnooze, (_event, minutes?: number) => {
    const value = typeof minutes === 'number' && minutes > 0 ? Math.round(minutes) : 5
    snoozeBreak(value)
  })

  // --- Water reminder controls ---

  ipcMain.handle(IPC_CHANNELS.waterDone, () => completeWater())
  ipcMain.handle(IPC_CHANNELS.waterSnooze, (_event, minutes?: number) => {
    const value = typeof minutes === 'number' && minutes > 0 ? Math.round(minutes) : 5
    snoozeWater(value)
  })

  // --- Quick note window ---

  ipcMain.handle(IPC_CHANNELS.quickNoteHide, () => hideQuickNote())
  ipcMain.handle(IPC_CHANNELS.quickNoteToggle, () => toggleQuickNote())
  ipcMain.handle(IPC_CHANNELS.quickTaskHide, () => hideQuickTask())
  ipcMain.handle(IPC_CHANNELS.quickTaskToggle, () => toggleQuickTask())

  // --- Reminder / dock widget ---

  ipcMain.handle(IPC_CHANNELS.reminderGet, () => getCurrentReminderTask())
  ipcMain.handle(IPC_CHANNELS.reminderExecute, () => reminderExecute())
  ipcMain.handle(IPC_CHANNELS.reminderSnooze, () => reminderSnooze())
  ipcMain.handle(IPC_CHANNELS.widgetSetCollapsed, (_event, collapsed: boolean) =>
    setWidgetCollapsed(Boolean(collapsed))
  )
  ipcMain.handle(IPC_CHANNELS.appShow, () => focusMainWindow())
  ipcMain.handle(IPC_CHANNELS.boardHideSelf, (event) => {
    BrowserWindow.fromWebContents(event.sender)?.hide()
  })

  // --- Automations ---

  ipcMain.handle(IPC_CHANNELS.automationsList, () => store.getAutomations())

  ipcMain.handle(IPC_CHANNELS.automationsCreate, async (_event, input: NewAutomationInput) => {
    const now = Date.now()
    const automation: Automation = {
      id: randomUUID(),
      name: sanitizeTitle(input?.name) || 'Automação',
      steps: sanitizeSteps(input?.steps),
      trigger: input?.trigger ? sanitizeTrigger(input.trigger) : { ...DEFAULT_AUTOMATION_TRIGGER },
      createdAt: now,
      updatedAt: now
    }
    await store.setAutomations([...store.getAutomations(), automation])
    broadcast(IPC_CHANNELS.automationsChanged)
    return automation
  })

  ipcMain.handle(
    IPC_CHANNELS.automationsUpdate,
    async (_event, id: string, patch: AutomationUpdateInput) => {
      const list = store.getAutomations()
      const index = list.findIndex((a) => a.id === id)
      if (index === -1) throw new Error('Automação não encontrada.')
      const next: Automation = { ...list[index], updatedAt: Date.now() }
      if ('name' in patch) next.name = sanitizeTitle(patch.name) || list[index].name
      if ('steps' in patch) next.steps = sanitizeSteps(patch.steps)
      if ('trigger' in patch) next.trigger = sanitizeTrigger(patch.trigger)
      const updated = [...list]
      updated[index] = next
      await store.setAutomations(updated)
      broadcast(IPC_CHANNELS.automationsChanged)
      return next
    }
  )

  ipcMain.handle(IPC_CHANNELS.automationsRemove, async (_event, id: string) => {
    await store.setAutomations(store.getAutomations().filter((a) => a.id !== id))
    broadcast(IPC_CHANNELS.automationsChanged)
  })

  ipcMain.handle(IPC_CHANNELS.automationsRun, async (_event, id: string) => {
    const automation = store.getAutomations().find((a) => a.id === id)
    if (!automation) throw new Error('Automação não encontrada.')
    const result = await runAutomation(automation)
    const list = store.getAutomations()
    const index = list.findIndex((a) => a.id === id)
    if (index !== -1) {
      const updated = [...list]
      updated[index] = {
        ...list[index],
        lastRunAt: Date.now(),
        lastRunStatus: runStatusOf(result),
        lastRunMessage: result.message,
        updatedAt: Date.now()
      }
      await store.setAutomations(updated)
    }
    onAutomationRan(id)
    broadcast(IPC_CHANNELS.automationsChanged)
    return result
  })

  ipcMain.handle(IPC_CHANNELS.automationReminderGet, () => getCurrentAutomationReminder())
  ipcMain.handle(IPC_CHANNELS.automationReminderSnooze, (_event, minutes?: number) => {
    const value = typeof minutes === 'number' && minutes > 0 ? Math.round(minutes) : 5
    snoozeAutomationReminder(value)
  })
  ipcMain.handle(IPC_CHANNELS.automationReminderSkip, () => skipAutomationToday())

  // --- Vault (cofre) ---

  ipcMain.handle(IPC_CHANNELS.vaultStatus, () => getVaultStatus())
  ipcMain.handle(IPC_CHANNELS.vaultSetup, (_event, password: string) => {
    const status = setupVault(String(password ?? ''))
    broadcast(IPC_CHANNELS.vaultChanged)
    return status
  })
  ipcMain.handle(IPC_CHANNELS.vaultUnlock, (_event, password: string) => {
    const status = unlockVault(String(password ?? ''))
    broadcast(IPC_CHANNELS.vaultChanged)
    return status
  })
  ipcMain.handle(IPC_CHANNELS.vaultLock, () => {
    const status = lockVault()
    broadcast(IPC_CHANNELS.vaultChanged)
    return status
  })
  ipcMain.handle(IPC_CHANNELS.vaultSetSecret, (_event, key: string, value: string) => {
    const status = setSecret(String(key ?? ''), String(value ?? ''))
    broadcast(IPC_CHANNELS.vaultChanged)
    return status
  })
  ipcMain.handle(IPC_CHANNELS.vaultRemoveSecret, (_event, key: string) => {
    const status = removeSecret(String(key ?? ''))
    broadcast(IPC_CHANNELS.vaultChanged)
    return status
  })

  // --- Startup apps ---

  ipcMain.handle(IPC_CHANNELS.startupPickFile, async () => {
    const win = getMainWindow()
    const opts: OpenDialogOptions = {
      title: 'Escolha um programa',
      properties: ['openFile'],
      filters: [
        { name: 'Programas e atalhos', extensions: ['exe', 'lnk', 'bat', 'cmd', 'com'] },
        { name: 'Todos os arquivos', extensions: ['*'] }
      ]
    }
    const result = win
      ? await dialog.showOpenDialog(win, opts)
      : await dialog.showOpenDialog(opts)
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle(IPC_CHANNELS.startupLaunchOne, (_event, path: string, args?: string) => {
    launchApp(String(path ?? ''), typeof args === 'string' ? args : undefined)
  })

  ipcMain.handle(IPC_CHANNELS.startupLaunchAll, () => launchAllStartupApps())

  // --- Recurring tasks ---

  ipcMain.handle(IPC_CHANNELS.recurringList, () => store.getRecurring())

  ipcMain.handle(IPC_CHANNELS.recurringCreate, async (_event, input: NewRecurringInput) => {
    const title = sanitizeTitle(input?.title)
    if (!title) throw new Error('Título é obrigatório.')
    const now = Date.now()
    const recurring: RecurringTask = {
      id: randomUUID(),
      title,
      description: input.description?.trim() || undefined,
      time: sanitizeTime(input.time),
      kind: sanitizeKind(input.kind),
      reminderMinutesBefore: sanitizeReminder(input.reminderMinutesBefore),
      days: sanitizeDays(input.days),
      enabled: input.enabled !== false,
      lastMaterializedDate: null,
      createdAt: now,
      updatedAt: now
    }
    await store.setRecurring([...store.getRecurring(), recurring])
    materializeDueRecurring() // create today's instance now if it applies
    broadcast(IPC_CHANNELS.recurringChanged)
    return recurring
  })

  ipcMain.handle(
    IPC_CHANNELS.recurringUpdate,
    async (_event, id: string, patch: RecurringUpdateInput) => {
      const list = store.getRecurring()
      const index = list.findIndex((r) => r.id === id)
      if (index === -1) throw new Error('Recorrência não encontrada.')
      const next: RecurringTask = { ...list[index], updatedAt: Date.now() }
      if ('title' in patch) next.title = sanitizeTitle(patch.title) || list[index].title
      if ('description' in patch) next.description = patch.description?.trim() || undefined
      if ('time' in patch) next.time = sanitizeTime(patch.time)
      if ('kind' in patch) next.kind = sanitizeKind(patch.kind)
      if ('reminderMinutesBefore' in patch) {
        next.reminderMinutesBefore = sanitizeReminder(patch.reminderMinutesBefore)
      }
      if ('days' in patch) next.days = sanitizeDays(patch.days)
      if ('enabled' in patch) next.enabled = Boolean(patch.enabled)
      const updated = [...list]
      updated[index] = next
      await store.setRecurring(updated)
      materializeDueRecurring()
      broadcast(IPC_CHANNELS.recurringChanged)
      return next
    }
  )

  ipcMain.handle(IPC_CHANNELS.recurringRemove, async (_event, id: string) => {
    await store.setRecurring(store.getRecurring().filter((r) => r.id !== id))
    broadcast(IPC_CHANNELS.recurringChanged)
  })
}

function lastNDateKeys(count: number): string[] {
  const keys: string[] = []
  const base = new Date()
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(base)
    d.setDate(base.getDate() - i)
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    keys.push(`${d.getFullYear()}-${m}-${day}`)
  }
  return keys
}

function todayKey(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}
