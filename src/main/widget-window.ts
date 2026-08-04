import { join } from 'node:path'
import { BrowserWindow, screen } from 'electron'
import { IPC_CHANNELS, type AutomationReminder, type BreakPrompt } from '../shared/types'
import { store } from './store'
import { getIsQuitting, getMainWindow } from './window'

// A persistent, always-on-top companion widget (Notion-style). It can be
// dragged and resized, and minimized to a small pill. It cannot be closed by
// the user; instead it auto-hides while the main app is open and comes back
// when the app is closed. Task reminders and the "time to rest" prompt surface
// inside it.
let widgetWindow: BrowserWindow | null = null
let suppressBoundsSave = false
let collapsed = false
let expandedSize: { w: number; h: number } | null = null

const MARGIN = 16
const COLLAPSED_SIZE = 56
const DEFAULT_W = 320
const DEFAULT_H = 150
const MIN_W = 220
const MIN_H = 96

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max))
}

function persistedSize(): { w: number; h: number } {
  const s = store.getSettings()
  return {
    w: s.widgetW != null ? Math.max(MIN_W, s.widgetW) : DEFAULT_W,
    h: s.widgetH != null ? Math.max(MIN_H, s.widgetH) : DEFAULT_H
  }
}

export function createWidgetWindow(): BrowserWindow {
  const size = persistedSize()
  const win = new BrowserWindow({
    width: size.w,
    height: size.h,
    minWidth: MIN_W,
    minHeight: MIN_H,
    show: false,
    frame: false,
    resizable: true,
    movable: true,
    minimizable: false,
    maximizable: false,
    closable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    fullscreenable: false,
    backgroundColor: '#0b0b0f',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  })

  widgetWindow = win
  win.setAlwaysOnTop(true, 'screen-saver')

  win.on('close', (event) => {
    if (!getIsQuitting()) event.preventDefault()
  })
  win.on('closed', () => {
    widgetWindow = null
  })

  win.on('moved', () => {
    if (suppressBoundsSave || !widgetWindow) return
    const [x, y] = widgetWindow.getPosition()
    void store.setSettings({ ...store.getSettings(), widgetX: x, widgetY: y })
  })
  win.on('resize', () => {
    if (suppressBoundsSave || collapsed || !widgetWindow) return
    const [w, h] = widgetWindow.getSize()
    void store.setSettings({ ...store.getSettings(), widgetW: w, widgetH: h })
  })

  const rendererUrl = process.env['ELECTRON_RENDERER_URL']
  if (rendererUrl) {
    void win.loadURL(`${rendererUrl}#widget`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'widget' })
  }

  win.once('ready-to-show', () => {
    positionWidget()
    // Only surface if the main app isn't open (the two are mutually exclusive).
    if (!getMainWindow()?.isVisible()) win.showInactive()
  })

  return win
}

/** Places the widget at its saved position (clamped on-screen), or bottom-right by default. */
function positionWidget(): void {
  if (!widgetWindow) return
  const { workArea } = screen.getPrimaryDisplay()
  const [w, h] = widgetWindow.getSize()
  const settings = store.getSettings()

  let x: number
  let y: number
  if (settings.widgetX != null && settings.widgetY != null) {
    x = clamp(settings.widgetX, workArea.x, workArea.x + workArea.width - w)
    y = clamp(settings.widgetY, workArea.y, workArea.y + workArea.height - h)
  } else {
    x = workArea.x + workArea.width - w - MARGIN
    y = workArea.y + workArea.height - h - MARGIN
  }

  suppressBoundsSave = true
  widgetWindow.setPosition(Math.round(x), Math.round(y))
  setTimeout(() => {
    suppressBoundsSave = false
  }, 120)
}

function setSizeSuppressed(w: number, h: number): void {
  if (!widgetWindow) return
  suppressBoundsSave = true
  widgetWindow.setSize(Math.round(w), Math.round(h))
  positionWidget()
  setTimeout(() => {
    suppressBoundsSave = false
  }, 150)
}

/** Collapse to a small pill, or restore to the persisted/expanded size. */
export function setWidgetCollapsed(value: boolean): void {
  if (!widgetWindow || value === collapsed) return
  collapsed = value
  if (value) {
    const [w, h] = widgetWindow.getSize()
    expandedSize = { w, h }
    widgetWindow.setResizable(false)
    setSizeSuppressed(COLLAPSED_SIZE, COLLAPSED_SIZE)
  } else {
    widgetWindow.setResizable(true)
    const s = expandedSize ?? persistedSize()
    setSizeSuppressed(s.w, s.h)
  }
}

function surface(): void {
  if (!widgetWindow) return
  positionWidget()
  widgetWindow.setAlwaysOnTop(true, 'screen-saver')
  widgetWindow.showInactive()
  widgetWindow.moveTop()
}

/** Show the widget (used when the main app is closed/hidden). */
export function showWidget(): void {
  if (!widgetWindow || widgetWindow.isDestroyed()) return
  positionWidget()
  widgetWindow.showInactive()
}

/** Hide the widget (used when the main app is opened). */
export function hideWidgetWindow(): void {
  widgetWindow?.hide()
}

export function notifyWidgetBreak(restMinutes: number): void {
  if (!widgetWindow) return
  widgetWindow.webContents.send(IPC_CHANNELS.breakPrompt, { restMinutes } satisfies BreakPrompt)
  surface()
}

export function notifyWidgetWater(): void {
  if (!widgetWindow) return
  widgetWindow.webContents.send(IPC_CHANNELS.waterPrompt)
  surface()
}

export function notifyWidgetReminder(): void {
  if (!widgetWindow) return
  widgetWindow.webContents.send(IPC_CHANNELS.widgetReminder)
  surface()
}

export function clearWidgetReminder(): void {
  widgetWindow?.webContents.send(IPC_CHANNELS.widgetReminderCleared)
}

export function notifyWidgetAutomation(reminder: AutomationReminder): void {
  if (!widgetWindow) return
  widgetWindow.webContents.send(IPC_CHANNELS.automationReminder, reminder)
  surface()
}

export function clearWidgetAutomation(): void {
  widgetWindow?.webContents.send(IPC_CHANNELS.automationReminderCleared)
}
