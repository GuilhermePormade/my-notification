import { join } from 'node:path'
import { BrowserWindow } from 'electron'

// Frameless, always-on-top widget for quickly creating an activity (task). Loads
// the same renderer bundle with a "#quick-task" hash so the renderer mounts the
// quick-task form. Reused across toggles; created lazily on first use.
let quickTaskWindow: BrowserWindow | null = null

function createQuickTaskWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 460,
    height: 600,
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
    quickTaskWindow = null
  })

  const rendererUrl = process.env['ELECTRON_RENDERER_URL']
  if (rendererUrl) {
    void win.loadURL(`${rendererUrl}#quick-task`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'quick-task' })
  }

  return win
}

/** Global-shortcut entry point: show if hidden, hide if already focused. */
export function toggleQuickTask(): void {
  if (!quickTaskWindow) {
    quickTaskWindow = createQuickTaskWindow()
    quickTaskWindow.once('ready-to-show', () => showQuickTask())
    return
  }
  if (quickTaskWindow.isVisible() && quickTaskWindow.isFocused()) {
    quickTaskWindow.hide()
  } else {
    showQuickTask()
  }
}

function showQuickTask(): void {
  if (!quickTaskWindow) return
  quickTaskWindow.show()
  quickTaskWindow.focus()
}

export function hideQuickTask(): void {
  quickTaskWindow?.hide()
}
