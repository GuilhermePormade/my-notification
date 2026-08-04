import { app } from 'electron'

/**
 * Reconciles Windows' "start with Windows" registration with the desired
 * state. Called on every startup (not just on toggle) because
 * setLoginItemSettings isn't always reliably sticky across installs/updates,
 * and because in dev (`npm run dev`) process.execPath points at the Electron
 * binary itself, so it only really takes effect once the app is packaged.
 */
/** Passed to the login-item registration so we can tell a login-launch from a manual one. */
export const OPENED_AT_LOGIN_FLAG = '--opened-at-login'

export function applyLaunchAtLogin(enabled: boolean): void {
  app.setLoginItemSettings({
    openAtLogin: enabled,
    path: process.execPath,
    args: [OPENED_AT_LOGIN_FLAG]
  })
}

export function wasOpenedAtLogin(): boolean {
  return (
    app.getLoginItemSettings().wasOpenedAtLogin ||
    process.argv.includes(OPENED_AT_LOGIN_FLAG)
  )
}
