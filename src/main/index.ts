import { app, globalShortcut, session } from 'electron'
import { IPC_CHANNELS } from '../shared/types'
import { flushActivityNow, initActivityTracker } from './activity-tracker'
import { applyLaunchAtLogin, wasOpenedAtLogin } from './auto-launch'
import { initBreakReminder } from './break-reminder'
import { initWaterReminder } from './water-reminder'
import { initAutomationScheduler } from './automation-scheduler'
import { initRecurringScheduler } from './recurring-scheduler'
import { launchAllStartupApps } from './startup-apps'
import { loadVault } from './vault'
import { broadcast } from './broadcast'
import { registerIpcHandlers } from './ipc'
import { toggleBoard } from './board-window'
import { toggleQuickNote } from './quick-note-window'
import { toggleQuickTask } from './quick-task-window'
import { initScheduler } from './scheduler'
import { store } from './store'
import { createTray } from './tray'
import { initUnlockWatcher } from './unlock-watcher'
import {
  createWidgetWindow,
  hideWidgetWindow,
  notifyWidgetBreak,
  notifyWidgetWater,
  showWidget
} from './widget-window'
import { createMainWindow, focusMainWindow, getMainWindow, setQuitting } from './window'

const QUICK_NOTE_SHORTCUT = 'CommandOrControl+Alt+N'
const QUICK_TASK_SHORTCUT = 'CommandOrControl+Alt+A'
const OPEN_APP_SHORTCUT = 'CommandOrControl+Alt+T'
const BOARD_SHORTCUT = 'CommandOrControl+B'

const APP_ID = 'com.guilherme.tarefasdodia'

const gotSingleInstanceLock = app.requestSingleInstanceLock()

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const win = getMainWindow()
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  })

  app.whenReady().then(async () => {
    app.setAppUserModelId(APP_ID)

    // Lock the renderer down in production. Skipped in dev because Vite's HMR
    // needs inline scripts / eval / a websocket that a strict policy blocks.
    if (app.isPackaged) {
      session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
        callback({
          responseHeaders: {
            ...details.responseHeaders,
            'Content-Security-Policy': [
              "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'"
            ]
          }
        })
      })
    }

    await store.load()
    loadVault()

    registerIpcHandlers()
    const mainWin = createMainWindow()
    createWidgetWindow()
    createTray()

    // The widget is the companion while the app is closed: hide it when the
    // main window opens, bring it back when the main window hides/closes.
    mainWin.on('show', () => hideWidgetWindow())
    mainWin.on('focus', () => hideWidgetWindow())
    mainWin.on('hide', () => showWidget())
    initScheduler(() => broadcast(IPC_CHANNELS.tasksChanged))
    applyLaunchAtLogin(store.getSettings().launchAtLogin)
    initUnlockWatcher()
    initActivityTracker(() => broadcast(IPC_CHANNELS.activityChanged))
    initBreakReminder((restMinutes) => {
      // The break shows inside the always-on-top widget, not the main app.
      notifyWidgetBreak(restMinutes)
    })
    // Hydration reminder — also surfaces inside the widget.
    initWaterReminder(() => notifyWidgetWater())
    // Reminds the user to run their automations inside each configured window.
    initAutomationScheduler()
    // Materializes recurring templates into concrete tasks (at midnight + on startup).
    initRecurringScheduler()

    // Global shortcuts to pop the quick widgets even when the app is in the
    // background/tray. registration can fail if another app already owns it.
    if (!globalShortcut.register(QUICK_NOTE_SHORTCUT, () => toggleQuickNote())) {
      console.warn(`[shortcut] não foi possível registrar ${QUICK_NOTE_SHORTCUT}`)
    }
    if (!globalShortcut.register(QUICK_TASK_SHORTCUT, () => toggleQuickTask())) {
      console.warn(`[shortcut] não foi possível registrar ${QUICK_TASK_SHORTCUT}`)
    }
    if (!globalShortcut.register(OPEN_APP_SHORTCUT, () => focusMainWindow())) {
      console.warn(`[shortcut] não foi possível registrar ${OPEN_APP_SHORTCUT}`)
    }
    if (!globalShortcut.register(BOARD_SHORTCUT, () => toggleBoard())) {
      console.warn(`[shortcut] não foi possível registrar ${BOARD_SHORTCUT}`)
    }

    // Launched by hand (not by Windows startup): show the window right away.
    // A startup launch stays hidden in the tray until the morning auto-show
    // (handled by the unlock watcher) fires.
    if (!wasOpenedAtLogin()) {
      focusMainWindow()
    }

    // On a real computer startup (opened at login), fire the user's chosen
    // startup apps — after a short delay so the desktop has settled.
    if (wasOpenedAtLogin() && store.getSettings().launchAppsAtStartup) {
      setTimeout(() => launchAllStartupApps(), 4000)
    }
  })

  app.on('before-quit', () => {
    setQuitting(true)
    globalShortcut.unregisterAll()
    void flushActivityNow()
  })

  app.on('window-all-closed', () => {
    // No-op: this app is tray-resident by design (Windows-only target), the
    // window hides on close instead of the process quitting.
  })
}
