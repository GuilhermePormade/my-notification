import { powerMonitor } from 'electron'
import { noteActiveMs, noteIdle } from './break-reminder'
import { store } from './store'

const POLL_INTERVAL_MS = 2000
const FLUSH_INTERVAL_MS = 30_000
/** Cap the idle chunk credited in one tick, so a sleep/hibernate gap isn't counted whole. */
const MAX_IDLE_STEP_MS = 120_000
/** Bucket for the rare tick where we're active but couldn't read the window. */
const UNKNOWN_APP = 'Desconhecido'

interface GetWindowsModule {
  activeWindow: () => Promise<{ owner?: { name?: string } } | undefined>
}

// get-windows is ESM-only; this indirection performs a real dynamic import at
// runtime that the CJS bundler won't rewrite into require() (which would throw
// ERR_REQUIRE_ESM). Same trick we'd use for any ESM-only dep in the main process.
const dynamicImport = new Function('specifier', 'return import(specifier)') as (
  specifier: string
) => Promise<GetWindowsModule>

let activeWindowFn: GetWindowsModule['activeWindow'] | null = null

async function loadActiveWindow(): Promise<GetWindowsModule['activeWindow'] | null> {
  if (activeWindowFn) return activeWindowFn
  try {
    const mod = await dynamicImport('get-windows')
    activeWindowFn = mod.activeWindow
    return activeWindowFn
  } catch (err) {
    console.error('[activity] falha ao carregar get-windows:', err)
    return null
  }
}

let pollTimer: ReturnType<typeof setInterval> | null = null
let flushTimer: ReturnType<typeof setInterval> | null = null
let onChanged: (() => void) | null = null

/**
 * Epoch ms up to which time has already been accounted for (active or idle).
 * Time between `lastCreditedAt` and the last real input is credited as active;
 * time after the last input stays *pending* — it only becomes work if a new
 * input arrives within the idle threshold, otherwise it's discarded as idle.
 */
let lastCreditedAt = 0

// Live "right now" state, surfaced to the renderer via the IPC snapshot.
let currentApp: string | null = null
let isIdle = false
let currentIdleSeconds = 0

function todayKey(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** While an in-person task runs, being away from the keyboard is expected work. */
function hasRunningPresentialTask(): boolean {
  return store.getTasks().some((t) => t.status === 'running' && t.kind === 'presential')
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

/** Whether the given moment falls within a productive window active on that weekday. */
function isWithinProductiveWindows(date: Date): boolean {
  const minutes = date.getHours() * 60 + date.getMinutes()
  const day = date.getDay()
  return store.getSettings().productiveWindows.some((w) => {
    const start = toMinutes(w.start)
    const end = toMinutes(w.end)
    // Legacy windows saved before day support default to every day.
    const dayOk = Array.isArray(w.days) ? w.days.includes(day) : true
    return dayOk && end > start && minutes >= start && minutes < end
  })
}

export function initActivityTracker(onActivityChanged: () => void): void {
  onChanged = onActivityChanged
  if (store.getSettings().activityTrackingEnabled) start()
}

/** Reconcile the tracker with the latest setting (called from the settings IPC handler). */
export function applyActivityTracking(enabled: boolean): void {
  if (enabled) start()
  else stop()
}

function start(): void {
  if (pollTimer) return
  lastCreditedAt = Date.now()
  pollTimer = setInterval(() => void tick(), POLL_INTERVAL_MS)
  flushTimer = setInterval(() => void store.flushActivity(), FLUSH_INTERVAL_MS)
}

function stop(): void {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
  if (flushTimer) {
    clearInterval(flushTimer)
    flushTimer = null
  }
  currentApp = null
  isIdle = false
  currentIdleSeconds = 0
  void store.flushActivity()
  onChanged?.()
}

async function readActiveApp(): Promise<string> {
  const fn = await loadActiveWindow()
  if (!fn) return UNKNOWN_APP
  try {
    const win = await fn()
    const name = win?.owner?.name?.trim()
    return name || UNKNOWN_APP
  } catch {
    // Transient failures (window transitions, permission blips).
    return UNKNOWN_APP
  }
}

async function tick(): Promise<void> {
  const now = Date.now()
  const idleSec = powerMonitor.getSystemIdleTime()
  currentIdleSeconds = idleSec

  const threshold = store.getSettings().idleThresholdSeconds
  const date = todayKey()
  const lastInputAt = now - idleSec * 1000

  if (idleSec >= threshold) {
    // Idle confirmed. The stretch since the last credit — including the whole
    // tolerance window that was tentatively "in progress" on the previous app —
    // was never credited as work, so nothing to undo: we just book it as idle.
    // Exception: while an in-person task runs, being away is expected work, so
    // we don't book it as idle (nor feed the break reminder).
    const awayOnPresential = hasRunningPresentialTask()
    const idleChunk = Math.min(now - lastCreditedAt, MAX_IDLE_STEP_MS) / 1000
    // Idle only counts during productive hours — being idle outside them is expected,
    // so it isn't booked as idle time.
    if (idleChunk > 0 && !awayOnPresential && isWithinProductiveWindows(new Date(now))) {
      store.addIdleTime(date, idleChunk)
    }
    lastCreditedAt = now
    isIdle = !awayOnPresential
    currentApp = null
    if (!awayOnPresential) noteIdle(idleSec)
  } else {
    isIdle = false
    const app = await readActiveApp()
    currentApp = app === UNKNOWN_APP ? null : app

    // Credit confirmed-active time only up to the last real input. The gap
    // between the last input and now stays uncredited; a later input extends
    // the credit over it (a short pause thus counts as work), while crossing
    // the threshold discards it (handled by the idle branch above).
    const creditUntil = Math.max(lastCreditedAt, lastInputAt)
    const maxActiveMs = (threshold + POLL_INTERVAL_MS / 1000 + 5) * 1000
    const activeChunk = Math.min(creditUntil - lastCreditedAt, maxActiveMs) / 1000
    if (activeChunk > 0) {
      store.addActiveTime(date, app, activeChunk, creditUntil)
      noteActiveMs(activeChunk * 1000)
      // If we're inside a configured productive window, this active time counts as productive.
      if (isWithinProductiveWindows(new Date(creditUntil))) {
        store.addProductiveTime(date, activeChunk)
      }
    }
    lastCreditedAt = creditUntil
  }

  onChanged?.()
}

export async function flushActivityNow(): Promise<void> {
  await store.flushActivity()
}

export function getLiveActivityState(): {
  tracking: boolean
  currentApp: string | null
  isIdle: boolean
  currentIdleSeconds: number
} {
  return {
    tracking: pollTimer !== null,
    currentApp,
    isIdle,
    currentIdleSeconds
  }
}
