import { useEffect, useState, type CSSProperties } from 'react'
import { AlarmClock, Clock, MapPin, Monitor } from 'lucide-react'
import type { Task } from '@shared/types'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'

const DRAG: CSSProperties = { WebkitAppRegion: 'drag' } as CSSProperties
const NO_DRAG: CSSProperties = { WebkitAppRegion: 'no-drag' } as CSSProperties

export function ReminderWidget() {
  const [task, setTask] = useState<Task | null>(null)

  useEffect(() => {
    const load = () => api.reminder.get().then(setTask)
    void load()
    const unsubscribe = api.reminder.onRefresh(() => void load())
    function onKeyDown(e: KeyboardEvent) {
      // Dismissing without deciding = snooze (never silently lose the reminder).
      if (e.key === 'Escape') void api.reminder.snooze()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      unsubscribe()
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  return (
    <div className="bg-background text-foreground flex h-screen flex-col">
      <header
        style={DRAG}
        className="flex h-9 shrink-0 items-center gap-2 border-b px-3 text-sm font-medium"
      >
        <AlarmClock className="text-primary size-4" />
        Lembrete de tarefa
      </header>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <p className="text-sm font-semibold break-words">{task?.title ?? 'Tarefa'}</p>
          <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-3 text-xs">
            {task?.time && (
              <span className="flex items-center gap-1">
                <Clock className="size-3" />
                {task.time}
              </span>
            )}
            {task && (
              <span className="flex items-center gap-1">
                {task.kind === 'presential' ? (
                  <>
                    <MapPin className="size-3" />
                    Presencial
                  </>
                ) : (
                  <>
                    <Monitor className="size-3" />
                    No computador
                  </>
                )}
              </span>
            )}
          </div>
        </div>

        <p className="text-muted-foreground text-xs">Já vai executar agora?</p>

        <div className="mt-auto flex flex-col gap-2" style={NO_DRAG}>
          <Button onClick={() => void api.reminder.execute()}>Executar agora</Button>
          <Button variant="outline" onClick={() => void api.reminder.snooze()}>
            Lembrar em 5 min
          </Button>
        </div>
      </div>
    </div>
  )
}
