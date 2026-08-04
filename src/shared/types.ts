/** Lifecycle: pending → running (Executar) ⇄ paused (Pausar) → done (Finalizar). */
export type TaskStatus = 'pending' | 'running' | 'paused' | 'done'

/** Onde a tarefa acontece. Presencial em execução não conta como ociosidade. */
export type TaskKind = 'computer' | 'presential'

export interface Task {
  id: string
  title: string
  description?: string
  /** "YYYY-MM-DD" */
  date: string
  /** "HH:mm" — absent means an all-day task with no reminder */
  time?: string
  reminderMinutesBefore?: number
  kind: TaskKind
  status: TaskStatus
  /** epoch ms the current running segment started (undefined while paused/pending) */
  startedAt?: number
  /** ms accumulated from finished running segments (before the current one) */
  accumulatedMs?: number
  /** epoch ms when "Finalizar" was clicked (status → done) */
  endedAt?: number
  /** optional wrap-up note entered on finish */
  summary?: string
  notified: boolean
  createdAt: number
  updatedAt: number
}

export type NewTaskInput = Pick<Task, 'title' | 'date'> &
  Partial<Pick<Task, 'description' | 'time' | 'reminderMinutesBefore' | 'kind'>>

export type TaskUpdateInput = Partial<
  Pick<
    Task,
    | 'title'
    | 'description'
    | 'date'
    | 'time'
    | 'reminderMinutesBefore'
    | 'kind'
    | 'accumulatedMs'
    | 'summary'
  >
>

/** A weekly-recurring task template. Concrete tasks are materialized from it at midnight. */
export interface RecurringTask {
  id: string
  title: string
  description?: string
  /** "HH:mm" */
  time?: string
  kind: TaskKind
  reminderMinutesBefore?: number
  /** weekdays 0..6 (0 = domingo), matching Date.getDay() */
  days: number[]
  enabled: boolean
  /** "YYYY-MM-DD" of the last day a task was created from this template (dedupes materialization). */
  lastMaterializedDate: string | null
  createdAt: number
  updatedAt: number
}

export type NewRecurringInput = Pick<RecurringTask, 'title'> &
  Partial<
    Pick<RecurringTask, 'description' | 'time' | 'kind' | 'reminderMinutesBefore' | 'days' | 'enabled'>
  >

export type RecurringUpdateInput = Partial<
  Pick<RecurringTask, 'title' | 'description' | 'time' | 'kind' | 'reminderMinutesBefore' | 'days' | 'enabled'>
>

export type NoteColor = 'default' | 'amber' | 'green' | 'blue' | 'pink' | 'purple'

export const NOTE_COLORS: NoteColor[] = ['default', 'amber', 'green', 'blue', 'pink', 'purple']

export interface Note {
  id: string
  content: string
  color: NoteColor
  /** Free-form tags (lowercased), space-separated on input. */
  categories: string[]
  createdAt: number
  updatedAt: number
}

export type NewNoteInput = Partial<Pick<Note, 'content' | 'color' | 'categories'>>

export type NoteUpdateInput = Partial<Pick<Note, 'content' | 'color' | 'categories'>>

/** A program/shortcut/URL the user wants launched on computer startup. */
export interface StartupApp {
  id: string
  name: string
  /** Full path to an .exe/.lnk/document, or an http(s) URL. */
  path: string
  /** Optional command-line arguments (space-separated, quotes respected). */
  args?: string
  enabled: boolean
}

export interface Settings {
  /** "HH:mm" */
  morningWindowStart: string
  /** "HH:mm" */
  morningWindowEnd: string
  autoShowEnabled: boolean
  /** "YYYY-MM-DD", null before the first auto-show ever happens */
  lastAutoShownDate: string | null
  defaultReminderMinutes: number
  launchAtLogin: boolean
  /** Whether the foreground/idle activity tracker runs. */
  activityTrackingEnabled: boolean
  /**
   * The "debounce": only after this many seconds without any mouse/keyboard
   * input do we start counting time as idle. Below it, you still count as
   * working even while not touching anything.
   */
  idleThresholdSeconds: number
  /** Whether the "time to rest" break reminder runs. */
  breakReminderEnabled: boolean
  /** Minutes of *active* work before the break reminder pops up. */
  workReminderMinutes: number
  /** Minutes the break reminder suggests resting. */
  restMinutes: number
  /** Whether the "drink water" reminder runs. */
  waterReminderEnabled: boolean
  /** Wall-clock minutes between "drink water" reminders. */
  waterReminderMinutes: number
  /** UI theme: follow the OS, or force light/dark. */
  theme: ThemeChoice
  /** Daily schedule that counts as "productive"; active time inside it is productive. */
  productiveWindows: ProductiveWindow[]
  /** Launch the chosen apps when the app starts at Windows login (computer startup). */
  launchAppsAtStartup: boolean
  /** Apps the user wants opened automatically on computer startup. */
  startupApps: StartupApp[]
  /** Persisted position of the dock widget (null = default bottom-right). */
  widgetX: number | null
  widgetY: number | null
  /** Persisted size of the dock widget (null = default). */
  widgetW: number | null
  widgetH: number | null
}

export type ThemeChoice = 'system' | 'light' | 'dark'

/** A productive time range, "HH:mm"–"HH:mm", limited to certain weekdays. */
export interface ProductiveWindow {
  start: string
  end: string
  /** weekdays this range applies to: 0..6 (0 = domingo), matching Date.getDay(). */
  days: number[]
}

export type SettingsUpdateInput = Partial<Omit<Settings, 'lastAutoShownDate'>>

export const REMINDER_PRESETS_MINUTES = [5, 10, 15, 30, 60, 120] as const

export const DEFAULT_SETTINGS: Settings = {
  morningWindowStart: '05:00',
  morningWindowEnd: '12:00',
  autoShowEnabled: true,
  lastAutoShownDate: null,
  defaultReminderMinutes: 30,
  launchAtLogin: true,
  activityTrackingEnabled: true,
  idleThresholdSeconds: 60,
  breakReminderEnabled: true,
  workReminderMinutes: 20,
  restMinutes: 5,
  waterReminderEnabled: true,
  waterReminderMinutes: 60,
  theme: 'system',
  productiveWindows: [
    { start: '07:30', end: '09:00', days: [1, 2, 3, 4, 5] },
    { start: '09:15', end: '12:00', days: [1, 2, 3, 4, 5] },
    { start: '13:30', end: '15:30', days: [1, 2, 3, 4, 5] },
    { start: '15:35', end: '18:00', days: [1, 2, 3, 4, 5] }
  ],
  launchAppsAtStartup: true,
  startupApps: [],
  widgetX: null,
  widgetY: null,
  widgetW: null,
  widgetH: null
}

/** Aggregated foreground/activity usage for a single calendar day. */
export interface ActivityDay {
  /** "YYYY-MM-DD" */
  date: string
  /** appName -> active seconds spent with that app in foreground */
  perApp: Record<string, number>
  /** total seconds counted as active (across all apps) */
  activeSeconds: number
  /** active seconds that fell within a configured productive window */
  productiveSeconds: number
  /** total seconds counted as idle while tracking was on */
  idleSeconds: number
  /** epoch ms of the first/last active sample of the day, or null */
  firstActivityAt: number | null
  lastActivityAt: number | null
}

/** What the renderer reads: a given day plus the live "right now" state. */
export interface ActivitySnapshot {
  day: ActivityDay
  /** dates ("YYYY-MM-DD") that have recorded data, newest first */
  availableDates: string[]
  /** whether tracking is currently enabled */
  tracking: boolean
  /** app in foreground right now, or null if idle/disabled */
  currentApp: string | null
  /** whether the user is currently considered idle */
  isIdle: boolean
  /** seconds since the last input right now */
  currentIdleSeconds: number
  /** the configured idle debounce, echoed for the UI */
  idleThresholdSeconds: number
}

/** Payload the main process sends when a break is due. */
export interface BreakPrompt {
  restMinutes: number
}

// --- Automations (user-defined HTTP sequences) & credential vault ---

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type HttpBodyType = 'none' | 'json' | 'form' | 'text'

export interface HttpHeader {
  key: string
  value: string
}

/** Pulls a value out of a step's response so later steps can reuse it as {{name}}. */
export interface CaptureRule {
  /** variable name, usable as {{name}} in any later step */
  name: string
  /** dotted JSON path ("access_token", "data.id"), or "header:Nome", or "status" */
  path: string
}

/** One HTTP request in an automation. Strings may contain {{cofre.X}} / {{captured}}. */
export interface HttpStep {
  id: string
  name: string
  method: HttpMethod
  url: string
  headers: HttpHeader[]
  bodyType: HttpBodyType
  body?: string
  captures: CaptureRule[]
}

/** When to remind the user to run an automation. */
export interface AutomationTrigger {
  enabled: boolean
  /** weekdays 0..6 (0 = domingo), matching Date.getDay() */
  days: number[]
  /** "HH:mm" — start reminding at/after this time */
  minTime: string
  /** "HH:mm" — stop reminding after this time */
  maxTime: string
}

export type RunStatus = 'success' | 'error'

export interface Automation {
  id: string
  name: string
  steps: HttpStep[]
  trigger: AutomationTrigger
  lastRunAt?: number
  lastRunStatus?: RunStatus
  lastRunMessage?: string
  createdAt: number
  updatedAt: number
}

export type NewAutomationInput = Pick<Automation, 'name'> &
  Partial<Pick<Automation, 'steps' | 'trigger'>>
export type AutomationUpdateInput = Partial<Pick<Automation, 'name' | 'steps' | 'trigger'>>

export interface StepResult {
  name: string
  ok: boolean
  status?: number
  error?: string
}

export interface AutomationRunResult {
  ok: boolean
  message: string
  steps: StepResult[]
}

/** Widget payload when an automation is due to be run. */
export interface AutomationReminder {
  id: string
  name: string
}

/** Vault (cofre) state for the renderer — never carries secret values. */
export interface VaultStatus {
  initialized: boolean
  unlocked: boolean
  keys: string[]
}

export const DEFAULT_AUTOMATION_TRIGGER: AutomationTrigger = {
  enabled: false,
  days: [1, 2, 3, 4, 5],
  minTime: '11:00',
  maxTime: '13:00'
}

export const IPC_CHANNELS = {
  tasksList: 'tasks:list',
  tasksCreate: 'tasks:create',
  tasksUpdate: 'tasks:update',
  tasksRemove: 'tasks:remove',
  tasksStart: 'tasks:start',
  tasksPause: 'tasks:pause',
  tasksResume: 'tasks:resume',
  tasksFinish: 'tasks:finish',
  reminderGet: 'reminder:get',
  reminderExecute: 'reminder:execute',
  reminderSnooze: 'reminder:snooze',
  reminderRefresh: 'reminder:refresh',
  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',
  tasksChanged: 'tasks:changed',
  settingsChanged: 'settings:changed',
  activityGet: 'activity:get',
  activityWeek: 'activity:week',
  activityChanged: 'activity:changed',
  notesList: 'notes:list',
  notesCreate: 'notes:create',
  notesUpdate: 'notes:update',
  notesRemove: 'notes:remove',
  notesChanged: 'notes:changed',
  breakPrompt: 'break:prompt',
  breakSnooze: 'break:snooze',
  breakSkip: 'break:skip',
  breakDone: 'break:done',
  waterPrompt: 'water:prompt',
  waterSnooze: 'water:snooze',
  waterDone: 'water:done',
  quickNoteHide: 'quicknote:hide',
  quickNoteToggle: 'quicknote:toggle',
  quickTaskHide: 'quicktask:hide',
  quickTaskToggle: 'quicktask:toggle',
  widgetResize: 'widget:resize',
  widgetReminder: 'widget:reminder',
  widgetReminderCleared: 'widget:reminder-cleared',
  appShow: 'app:show',
  boardHideSelf: 'board:hide-self',
  widgetSetCollapsed: 'widget:set-collapsed',
  automationsList: 'automations:list',
  automationsCreate: 'automations:create',
  automationsUpdate: 'automations:update',
  automationsRemove: 'automations:remove',
  automationsRun: 'automations:run',
  automationsChanged: 'automations:changed',
  automationReminder: 'automation:reminder',
  automationReminderCleared: 'automation:reminder-cleared',
  automationReminderGet: 'automation:reminder-get',
  automationReminderSnooze: 'automation:reminder-snooze',
  automationReminderSkip: 'automation:reminder-skip',
  vaultStatus: 'vault:status',
  vaultSetup: 'vault:setup',
  vaultUnlock: 'vault:unlock',
  vaultLock: 'vault:lock',
  vaultSetSecret: 'vault:set-secret',
  vaultRemoveSecret: 'vault:remove-secret',
  vaultChanged: 'vault:changed',
  startupPickFile: 'startup:pick-file',
  startupLaunchOne: 'startup:launch-one',
  startupLaunchAll: 'startup:launch-all',
  recurringList: 'recurring:list',
  recurringCreate: 'recurring:create',
  recurringUpdate: 'recurring:update',
  recurringRemove: 'recurring:remove',
  recurringChanged: 'recurring:changed'
} as const
