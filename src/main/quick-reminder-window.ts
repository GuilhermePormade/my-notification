import { join } from 'node:path'
import { BrowserWindow, screen } from 'electron'

// Small always-on-top widget shown when a task reminder is due, offering
// "Executar agora" / "Lembrar em 5 min". Loads the renderer with "#reminder".
// The scheduler owns which task it represents (see quick reminder IPC).
// A fresh window is created on every prompt (and destroyed when resolved) so
// its content and visibility are never stale from a previous reminder.
let reminderWindow: BrowserWindow | null = null

function createReminderWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 380,
    height: 260,
    show: false,
    frame: false,
    resizable: false,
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

  win.on('closed', () => {
    reminderWindow = null
  })

  const rendererUrl = process.env['ELECTRON_RENDERER_URL']
  if (rendererUrl) {
    void win.loadURL(`${rendererUrl}#reminder`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'reminder' })
  }

  return win
}

/** Position near the bottom-right of the primary display's work area. */
function placeBottomRight(win: BrowserWindow): void {
  const { workArea } = screen.getPrimaryDisplay()
  const [w, h] = win.getSize()
  const margin = 16
  win.setPosition(workArea.x + workArea.width - w - margin, workArea.y + workArea.height - h - margin)
}

export function showReminder(): void {
  closeReminder()
  const win = createReminderWindow()
  reminderWindow = win
  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return
    placeBottomRight(win)
    win.show()
    win.focus()
  })
}

export function closeReminder(): void {
  const win = reminderWindow
  reminderWindow = null
  if (win && !win.isDestroyed()) win.destroy()
}
