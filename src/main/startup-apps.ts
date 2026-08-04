import { spawn } from 'node:child_process'
import { shell } from 'electron'
import { store } from './store'

/**
 * Launches user-defined programs on computer startup. Executables (.exe/.bat/…)
 * are spawned detached so they outlive our app; shortcuts/documents/folders go
 * through the shell; http(s) targets open in the default browser.
 */

function parseArgs(args?: string): string[] {
  if (!args) return []
  // Split on spaces but keep "quoted segments" together.
  const matches = args.match(/"[^"]*"|\S+/g) ?? []
  return matches.map((a) => a.replace(/^"|"$/g, ''))
}

export function launchApp(path: string, args?: string): void {
  const target = (path ?? '').trim()
  if (!target) return

  if (/^https?:\/\//i.test(target)) {
    void shell.openExternal(target)
    return
  }

  const lower = target.toLowerCase()
  const isExecutable =
    lower.endsWith('.exe') ||
    lower.endsWith('.bat') ||
    lower.endsWith('.cmd') ||
    lower.endsWith('.com')
  const argv = parseArgs(args)

  if (isExecutable || argv.length > 0) {
    try {
      const child = spawn(target, argv, { detached: true, stdio: 'ignore' })
      child.on('error', (err) => {
        console.error('[startup] falha ao iniciar', target, err)
        void shell.openPath(target) // fallback (e.g. a .lnk that can't be spawned)
      })
      child.unref()
    } catch (err) {
      console.error('[startup] erro ao iniciar', target, err)
      void shell.openPath(target)
    }
  } else {
    // .lnk, documents, folders, etc.
    void shell.openPath(target)
  }
}

/** Launch every enabled startup app (called on computer startup and by "Iniciar todos"). */
export function launchAllStartupApps(): void {
  const apps = store.getSettings().startupApps ?? []
  for (const app of apps) {
    if (app.enabled) launchApp(app.path, app.args)
  }
}
