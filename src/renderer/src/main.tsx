import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './app'
import { QuickNote } from './components/quick-note'
import { QuickTask } from './components/quick-task'
import { DockWidget } from './components/dock-widget'
import { DockActivity } from './components/dock-activity'
import { DockSettings } from './components/dock-settings'
import { initTheme } from './lib/theme'
import './styles/globals.css'

const container = document.getElementById('root')
if (!container) throw new Error('Elemento #root não encontrado')

// Apply the saved theme (light/dark/system) to this window before rendering.
initTheme()

// The widget windows load this same bundle with a hash marker. Check the more
// specific "#quick-task" before "#quick" (both share the "quick" prefix).
const hash = window.location.hash.replace('#', '')
function pickRoot(): ReactNode {
  if (hash.startsWith('quick-task')) return <QuickTask />
  if (hash.startsWith('quick')) return <QuickNote />
  if (hash.startsWith('widget-activity')) return <DockActivity />
  if (hash.startsWith('widget-settings')) return <DockSettings />
  if (hash.startsWith('widget')) return <DockWidget />
  return <App />
}

createRoot(container).render(<StrictMode>{pickRoot()}</StrictMode>)
