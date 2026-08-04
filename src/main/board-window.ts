import { join } from 'node:path'
import { BrowserWindow, screen } from 'electron'
import { getQuickNoteWindow, hideQuickNote, showQuickNote } from './quick-note-window'

// The Ctrl+B "board" (Xbox Game Bar-style): shows all widgets at once —
// the Activity and Settings widgets plus the Notes widget — tiled on screen.
// Pressing again hides them. Each widget is frameless, draggable and on top.
let activityWin: BrowserWindow | null = null
let settingsWin: BrowserWindow | null = null

function createBoardWindow(hash: string, width: number, height: number): BrowserWindow {
  const win = new BrowserWindow({
    width,
    height,
    show: false,
    frame: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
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
  win.setAlwaysOnTop(true, 'screen-saver')

  const rendererUrl = process.env['ELECTRON_RENDERER_URL']
  if (rendererUrl) {
    void win.loadURL(`${rendererUrl}#${hash}`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'), { hash })
  }
  return win
}

function ensureActivity(): BrowserWindow {
  if (!activityWin || activityWin.isDestroyed()) {
    activityWin = createBoardWindow('widget-activity', 340, 440)
    activityWin.on('closed', () => (activityWin = null))
  }
  return activityWin
}

function ensureSettings(): BrowserWindow {
  if (!settingsWin || settingsWin.isDestroyed()) {
    settingsWin = createBoardWindow('widget-settings', 320, 420)
    settingsWin.on('closed', () => (settingsWin = null))
  }
  return settingsWin
}

/** Lay windows out as a centered horizontal row, each vertically centered. */
function tile(wins: BrowserWindow[]): void {
  const { workArea } = screen.getPrimaryDisplay()
  const gap = 16
  const sizes = wins.map((w) => w.getSize())
  const totalW = sizes.reduce((sum, [w]) => sum + w, 0) + gap * (wins.length - 1)
  let x = workArea.x + Math.max(16, Math.round((workArea.width - totalW) / 2))
  wins.forEach((win, i) => {
    const [w, h] = sizes[i]
    const y = workArea.y + Math.max(8, Math.round((workArea.height - h) / 2))
    win.setPosition(Math.round(x), y)
    x += w + gap
  })
}

function boardWindows(): BrowserWindow[] {
  return [activityWin, settingsWin, getQuickNoteWindow()].filter(
    (w): w is BrowserWindow => !!w && !w.isDestroyed()
  )
}

export function toggleBoard(): void {
  const anyVisible = boardWindows().some((w) => w.isVisible())
  if (anyVisible) {
    activityWin?.hide()
    settingsWin?.hide()
    hideQuickNote()
    return
  }

  const activity = ensureActivity()
  const settings = ensureSettings()
  showQuickNote()

  // Position + surface once each window is ready to paint.
  const surface = (): void => {
    tile(boardWindows())
    boardWindows().forEach((w) => {
      w.setAlwaysOnTop(true, 'screen-saver')
      w.showInactive()
    })
  }
  // Newly-created windows need a beat before show; existing ones surface now.
  setTimeout(surface, 60)
  void activity
  void settings
}
