import type { ThemeChoice } from '@shared/types'
import { api } from '@/lib/api'

/**
 * Applies the chosen theme by stamping `data-theme` on <html>. 'system' removes
 * the attribute so the CSS `prefers-color-scheme` media query takes over. Runs
 * in every window (each loads this bundle), and re-applies whenever settings
 * change in any window.
 */
function apply(theme: ThemeChoice): void {
  const root = document.documentElement
  if (theme === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', theme)
}

export function initTheme(): void {
  void api.settings.get().then((s) => apply(s.theme))
  api.onSettingsChanged(() => {
    void api.settings.get().then((s) => apply(s.theme))
  })
}
