import { Menu, Tray, app, nativeImage } from 'electron'
import { focusMainWindow, setQuitting, showAndMaximize } from './window'

// 64x64 flat "planner card" glyph, embedded so the tray icon never depends on
// a resource file being present at runtime (dev vs. packaged paths differ).
const TRAY_ICON_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAB+UlEQVR42u2bQUrDQBSGc58eIjfIITowSMGtKJRKBRddiktRlKoggi4s7rroEbLoFbToapraFGw78soEkhjTJKXJ2Pkf/LuZyf9/LSEh71mMCyuDbMZFh3ExYFyMGBdzxoXUTHPlbaC82lmyrVtQZ1y4GobNKldlyA2gxrjo/+PgcfVVpkwAHMbFZIfCB5qobKkAnB0MHpfzF4Dajv7ySf+EWhKAvgHhw/eECIC6QeED1cMAXAMBuAEA28DwgWxLPTWZCqBjqUdHUwEMLPX8bCqAkaXpi01pL1CWweFXAoBNNu81hDw7/5IXl9OIGvvjyLqjpvdrzTrRnvAZdGZ8DV2bPFQC4Pbel76/lEl1cBg1f9P1Zd6iPeEz6MykIg/kpVQAV9fTVPNlAgiKPJUG4ONzkWqm9zqTzZa30nHbk8Phd24AtIf2BufQmWlFnkoBQGbC9fQ8q1ThIm9bB3ByOolctOq7eLjIGwAAAAAAAAAAQIkA3t4XlapyADoVAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAFgC02p62AMhbKV+HxXipXXjyVPTrcO4mqYdHXzsA5Klok1ShNrmX3kyb8ORlkza5wo2S1MfTvfMr6w2ga8d7iYo0ShrfKmt8s7Tx7fIYmMDIDIamMDaHwUmMzmJ42szx+R9dtkRR151zawAAAABJRU5ErkJggg=='

let tray: Tray | null = null

export function createTray(): Tray {
  const icon = nativeImage
    .createFromDataURL(`data:image/png;base64,${TRAY_ICON_BASE64}`)
    .resize({ width: 32, height: 32 })

  tray = new Tray(icon)
  tray.setToolTip('Tarefas do Dia')
  tray.setContextMenu(buildMenu())
  tray.on('double-click', () => focusMainWindow())

  return tray
}

function buildMenu(): Menu {
  return Menu.buildFromTemplate([
    { label: 'Abrir', click: () => focusMainWindow() },
    { label: 'Mostrar maximizado', click: () => showAndMaximize() },
    { type: 'separator' },
    {
      label: 'Sair',
      click: () => {
        setQuitting(true)
        app.quit()
      }
    }
  ])
}
