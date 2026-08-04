import { join } from 'node:path'
import { BrowserWindow } from 'electron'

// A small, frameless, always-on-top widget that loads the same renderer bundle
// with a "#quick" hash, so the renderer mounts the quick-note UI instead of the
// full app. Reused across toggles; created lazily on first use.
let quickWindow: BrowserWindow | null = null

function createQuickWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 560,
    height: 640,
    show: false,
    frame: false,
    resizable: true,
    minWidth: 380,
    minHeight: 440,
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
    quickWindow = null
  })

  const rendererUrl = process.env['ELECTRON_RENDERER_URL']
  if (rendererUrl) {
    void win.loadURL(`${rendererUrl}#quick`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'quick' })
  }

  return win
}

/** Global-shortcut entry point: show if hidden, hide if already focused. */
export function toggleQuickNote(): void {
  if (!quickWindow) {
    quickWindow = createQuickWindow()
    quickWindow.once('ready-to-show', () => showQuick())
    return
  }
  if (quickWindow.isVisible() && quickWindow.isFocused()) {
    quickWindow.hide()
  } else {
    showQuick()
  }
}

function showQuick(): void {
  if (!quickWindow) return
  quickWindow.show()
  quickWindow.focus()
}

/** Show the notes widget without toggling (used by the Ctrl+B board). */
export function showQuickNote(): void {
  if (!quickWindow) {
    quickWindow = createQuickWindow()
    quickWindow.once('ready-to-show', () => quickWindow?.showInactive())
    return
  }
  quickWindow.showInactive()
}

export function getQuickNoteWindow(): BrowserWindow | null {
  return quickWindow
}

export function hideQuickNote(): void {
  quickWindow?.hide()
}
