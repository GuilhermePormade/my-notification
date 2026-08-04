import { contextBridge, ipcRenderer } from 'electron'
import {
  IPC_CHANNELS,
  type ActivityDay,
  type ActivitySnapshot,
  type Automation,
  type AutomationReminder,
  type AutomationRunResult,
  type AutomationUpdateInput,
  type BreakPrompt,
  type NewAutomationInput,
  type NewNoteInput,
  type NewRecurringInput,
  type NewTaskInput,
  type Note,
  type NoteUpdateInput,
  type RecurringTask,
  type RecurringUpdateInput,
  type Settings,
  type SettingsUpdateInput,
  type Task,
  type TaskUpdateInput,
  type VaultStatus
} from '../shared/types'

type MaybeTask = Task | null

const api = {
  tasks: {
    list: (): Promise<Task[]> => ipcRenderer.invoke(IPC_CHANNELS.tasksList),
    create: (input: NewTaskInput): Promise<Task> =>
      ipcRenderer.invoke(IPC_CHANNELS.tasksCreate, input),
    update: (id: string, patch: TaskUpdateInput): Promise<Task> =>
      ipcRenderer.invoke(IPC_CHANNELS.tasksUpdate, id, patch),
    remove: (id: string): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.tasksRemove, id),
    start: (id: string): Promise<Task> => ipcRenderer.invoke(IPC_CHANNELS.tasksStart, id),
    pause: (id: string): Promise<Task> => ipcRenderer.invoke(IPC_CHANNELS.tasksPause, id),
    resume: (id: string): Promise<Task> => ipcRenderer.invoke(IPC_CHANNELS.tasksResume, id),
    finish: (id: string, summary?: string): Promise<Task> =>
      ipcRenderer.invoke(IPC_CHANNELS.tasksFinish, id, summary)
  },
  reminder: {
    get: (): Promise<MaybeTask> => ipcRenderer.invoke(IPC_CHANNELS.reminderGet),
    execute: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.reminderExecute),
    snooze: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.reminderSnooze),
    onRefresh: (callback: () => void): (() => void) => {
      const listener = (): void => callback()
      ipcRenderer.on(IPC_CHANNELS.reminderRefresh, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.reminderRefresh, listener)
    }
  },
  settings: {
    get: (): Promise<Settings> => ipcRenderer.invoke(IPC_CHANNELS.settingsGet),
    update: (patch: SettingsUpdateInput): Promise<Settings> =>
      ipcRenderer.invoke(IPC_CHANNELS.settingsUpdate, patch)
  },
  activity: {
    get: (date?: string): Promise<ActivitySnapshot> =>
      ipcRenderer.invoke(IPC_CHANNELS.activityGet, date),
    getWeek: (days?: number): Promise<ActivityDay[]> =>
      ipcRenderer.invoke(IPC_CHANNELS.activityWeek, days)
  },
  notes: {
    list: (): Promise<Note[]> => ipcRenderer.invoke(IPC_CHANNELS.notesList),
    create: (input: NewNoteInput): Promise<Note> =>
      ipcRenderer.invoke(IPC_CHANNELS.notesCreate, input),
    update: (id: string, patch: NoteUpdateInput): Promise<Note> =>
      ipcRenderer.invoke(IPC_CHANNELS.notesUpdate, id, patch),
    remove: (id: string): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.notesRemove, id)
  },
  break: {
    done: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.breakDone),
    skip: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.breakSkip),
    snooze: (minutes?: number): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.breakSnooze, minutes),
    onPrompt: (callback: (payload: BreakPrompt) => void): (() => void) => {
      const listener = (_e: unknown, payload: BreakPrompt): void => callback(payload)
      ipcRenderer.on(IPC_CHANNELS.breakPrompt, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.breakPrompt, listener)
    }
  },
  water: {
    done: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.waterDone),
    snooze: (minutes?: number): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.waterSnooze, minutes),
    onPrompt: (callback: () => void): (() => void) => {
      const listener = (): void => callback()
      ipcRenderer.on(IPC_CHANNELS.waterPrompt, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.waterPrompt, listener)
    }
  },
  quickNote: {
    hide: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.quickNoteHide),
    toggle: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.quickNoteToggle)
  },
  quickTask: {
    hide: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.quickTaskHide),
    toggle: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.quickTaskToggle)
  },
  showApp: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.appShow),
  board: {
    hideSelf: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.boardHideSelf)
  },
  widget: {
    setCollapsed: (collapsed: boolean): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.widgetSetCollapsed, collapsed),
    onReminder: (callback: () => void): (() => void) => {
      const listener = (): void => callback()
      ipcRenderer.on(IPC_CHANNELS.widgetReminder, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.widgetReminder, listener)
    },
    onReminderCleared: (callback: () => void): (() => void) => {
      const listener = (): void => callback()
      ipcRenderer.on(IPC_CHANNELS.widgetReminderCleared, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.widgetReminderCleared, listener)
    }
  },
  automations: {
    list: (): Promise<Automation[]> => ipcRenderer.invoke(IPC_CHANNELS.automationsList),
    create: (input: NewAutomationInput): Promise<Automation> =>
      ipcRenderer.invoke(IPC_CHANNELS.automationsCreate, input),
    update: (id: string, patch: AutomationUpdateInput): Promise<Automation> =>
      ipcRenderer.invoke(IPC_CHANNELS.automationsUpdate, id, patch),
    remove: (id: string): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.automationsRemove, id),
    run: (id: string): Promise<AutomationRunResult> =>
      ipcRenderer.invoke(IPC_CHANNELS.automationsRun, id),
    reminderGet: (): Promise<AutomationReminder | null> =>
      ipcRenderer.invoke(IPC_CHANNELS.automationReminderGet),
    reminderSnooze: (minutes?: number): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.automationReminderSnooze, minutes),
    reminderSkip: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.automationReminderSkip),
    onReminder: (callback: (payload: AutomationReminder) => void): (() => void) => {
      const listener = (_e: unknown, payload: AutomationReminder): void => callback(payload)
      ipcRenderer.on(IPC_CHANNELS.automationReminder, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.automationReminder, listener)
    },
    onReminderCleared: (callback: () => void): (() => void) => {
      const listener = (): void => callback()
      ipcRenderer.on(IPC_CHANNELS.automationReminderCleared, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.automationReminderCleared, listener)
    }
  },
  vault: {
    status: (): Promise<VaultStatus> => ipcRenderer.invoke(IPC_CHANNELS.vaultStatus),
    setup: (password: string): Promise<VaultStatus> =>
      ipcRenderer.invoke(IPC_CHANNELS.vaultSetup, password),
    unlock: (password: string): Promise<VaultStatus> =>
      ipcRenderer.invoke(IPC_CHANNELS.vaultUnlock, password),
    lock: (): Promise<VaultStatus> => ipcRenderer.invoke(IPC_CHANNELS.vaultLock),
    setSecret: (key: string, value: string): Promise<VaultStatus> =>
      ipcRenderer.invoke(IPC_CHANNELS.vaultSetSecret, key, value),
    removeSecret: (key: string): Promise<VaultStatus> =>
      ipcRenderer.invoke(IPC_CHANNELS.vaultRemoveSecret, key)
  },
  startup: {
    pickFile: (): Promise<string | null> => ipcRenderer.invoke(IPC_CHANNELS.startupPickFile),
    launchOne: (path: string, args?: string): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.startupLaunchOne, path, args),
    launchAll: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.startupLaunchAll)
  },
  recurring: {
    list: (): Promise<RecurringTask[]> => ipcRenderer.invoke(IPC_CHANNELS.recurringList),
    create: (input: NewRecurringInput): Promise<RecurringTask> =>
      ipcRenderer.invoke(IPC_CHANNELS.recurringCreate, input),
    update: (id: string, patch: RecurringUpdateInput): Promise<RecurringTask> =>
      ipcRenderer.invoke(IPC_CHANNELS.recurringUpdate, id, patch),
    remove: (id: string): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.recurringRemove, id)
  },
  onAutomationsChanged: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on(IPC_CHANNELS.automationsChanged, listener)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.automationsChanged, listener)
  },
  onVaultChanged: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on(IPC_CHANNELS.vaultChanged, listener)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.vaultChanged, listener)
  },
  onRecurringChanged: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on(IPC_CHANNELS.recurringChanged, listener)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.recurringChanged, listener)
  },
  onTasksChanged: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on(IPC_CHANNELS.tasksChanged, listener)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.tasksChanged, listener)
  },
  onSettingsChanged: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on(IPC_CHANNELS.settingsChanged, listener)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.settingsChanged, listener)
  },
  onActivityChanged: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on(IPC_CHANNELS.activityChanged, listener)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.activityChanged, listener)
  },
  onNotesChanged: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on(IPC_CHANNELS.notesChanged, listener)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.notesChanged, listener)
  }
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
