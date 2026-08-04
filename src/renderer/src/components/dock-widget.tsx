import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { motion } from 'motion/react'
import {
  AlarmClock,
  Clock,
  Coffee,
  GlassWater,
  ListChecks,
  Loader2,
  MapPin,
  Maximize2,
  Minus,
  Monitor,
  Play,
  Plus,
  StickyNote,
  Zap
} from 'lucide-react'
import type { AutomationReminder, Task } from '@shared/types'
import { formatStopwatch, taskElapsedMs } from '@/lib/task-format'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'

type Mode = 'idle' | 'break' | 'water' | 'reminder' | 'automation'

const SNOOZE_MINUTES = 5
const DRAG: CSSProperties = { WebkitAppRegion: 'drag' } as CSSProperties
const NO_DRAG: CSSProperties = { WebkitAppRegion: 'no-drag' } as CSSProperties

export function DockWidget() {
  const [mode, setMode] = useState<Mode>('idle')
  const [restMinutes, setRestMinutes] = useState(5)
  const [autoReminder, setAutoReminder] = useState<AutomationReminder | null>(null)
  const [collapsed, setCollapsed] = useState(false)

  function expand(): void {
    setCollapsed(false)
    void api.widget.setCollapsed(false)
  }
  function collapse(): void {
    setCollapsed(true)
    void api.widget.setCollapsed(true)
  }

  useEffect(() => {
    // A due notification must be visible — expand if minimized.
    const offBreak = api.break.onPrompt(({ restMinutes: m }) => {
      setRestMinutes(m)
      setMode('break')
      setCollapsed(false)
      void api.widget.setCollapsed(false)
    })
    const offWater = api.water.onPrompt(() => {
      setMode('water')
      setCollapsed(false)
      void api.widget.setCollapsed(false)
    })
    const offReminder = api.widget.onReminder(() => {
      setMode('reminder')
      setCollapsed(false)
      void api.widget.setCollapsed(false)
    })
    const offAutomation = api.automations.onReminder((payload) => {
      setAutoReminder(payload)
      setMode('automation')
      setCollapsed(false)
      void api.widget.setCollapsed(false)
    })
    const offAutomationCleared = api.automations.onReminderCleared(() => setMode('idle'))
    const offCleared = api.widget.onReminderCleared(() => setMode('idle'))
    return () => {
      offBreak()
      offWater()
      offReminder()
      offAutomation()
      offAutomationCleared()
      offCleared()
    }
  }, [])

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={expand}
        className="bg-primary text-primary-foreground flex h-screen w-screen items-center justify-center"
        aria-label="Expandir widget"
      >
        <ListChecks className="size-6" />
      </button>
    )
  }

  return (
    <div className="bg-background text-foreground flex h-screen flex-col overflow-hidden">
      <div
        style={DRAG}
        className="flex h-6 shrink-0 cursor-grab items-center justify-between pr-1 pl-2"
      >
        <div className="bg-muted-foreground/30 h-1 w-8 rounded-full" />
        <button
          type="button"
          style={NO_DRAG}
          onClick={collapse}
          className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-5 place-items-center rounded"
          aria-label="Minimizar"
        >
          <Minus className="size-3.5" />
        </button>
      </div>
      <motion.div
        key={mode}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.14, ease: 'easeOut' }}
        className="min-h-0 flex-1"
      >
        {mode === 'break' ? (
          <BreakPane restMinutes={restMinutes} onResolved={() => setMode('idle')} />
        ) : mode === 'water' ? (
          <WaterPane onResolved={() => setMode('idle')} />
        ) : mode === 'automation' ? (
          <AutomationPane reminder={autoReminder} onResolved={() => setMode('idle')} />
        ) : mode === 'reminder' ? (
          <ReminderPane onResolved={() => setMode('idle')} />
        ) : (
          <IdlePane />
        )}
      </motion.div>
    </div>
  )
}

function IdlePane() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const load = () => api.tasks.list().then(setTasks)
    void load()
    const unsubscribe = api.onTasksChanged(() => void load())
    return unsubscribe
  }, [])

  const running = useMemo(() => tasks.find((t) => t.status === 'running'), [tasks])
  const next = useMemo(() => {
    return tasks
      .filter((t) => t.status === 'pending')
      .sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? -1 : 1
        return (a.time ?? '99:99') < (b.time ?? '99:99') ? -1 : 1
      })[0]
  }, [tasks])

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [running])

  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="bg-primary flex size-5 items-center justify-center rounded">
            <ListChecks className="text-primary-foreground size-3" />
          </span>
          <span className="text-xs font-semibold tracking-tight">Tarefas do Dia</span>
        </div>
        <button
          type="button"
          onClick={() => void api.showApp()}
          className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-6 place-items-center rounded"
          aria-label="Abrir aplicativo"
        >
          <Maximize2 className="size-3.5" />
        </button>
      </div>

      <div className="bg-muted/40 flex-1 rounded-md px-2.5 py-2 text-xs">
        {running ? (
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground flex items-center gap-1">
              <span className="inline-flex size-1.5 rounded-full bg-emerald-500" />
              Em andamento
            </span>
            <span className="truncate font-medium">{running.title}</span>
            <span className="text-primary font-semibold tabular-nums">
              {formatStopwatch(taskElapsedMs(running, now))}
            </span>
          </div>
        ) : next ? (
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground">A seguir</span>
            <span className="truncate font-medium">
              {next.time ? `${next.time} · ` : ''}
              {next.title}
            </span>
          </div>
        ) : (
          <span className="text-muted-foreground">Nenhuma tarefa pendente 🎉</span>
        )}
      </div>

      <div className="flex gap-1.5">
        <Button size="sm" variant="secondary" className="h-7 flex-1 text-xs" onClick={() => void api.quickTask.toggle()}>
          <Plus className="size-3.5" />
          Atividade
        </Button>
        <Button size="sm" variant="secondary" className="h-7 flex-1 text-xs" onClick={() => void api.quickNote.toggle()}>
          <StickyNote className="size-3.5" />
          Notas
        </Button>
      </div>
    </div>
  )
}

function BreakPane({ restMinutes, onResolved }: { restMinutes: number; onResolved: () => void }) {
  const [remaining, setRemaining] = useState(() => Math.max(1, Math.round(restMinutes * 60)))

  useEffect(() => {
    const total = Math.max(1, Math.round(restMinutes * 60))
    setRemaining(total)
  }, [restMinutes])

  useEffect(() => {
    const id = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(id)
          void api.break.done()
          onResolved()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function finish() {
    void api.break.done()
    onResolved()
  }
  function snooze() {
    void api.break.snooze(SNOOZE_MINUTES)
    onResolved()
  }
  function skip() {
    void api.break.skip()
    onResolved()
  }

  return (
    <div className="flex h-full flex-col items-center gap-2 p-3 text-center">
      <div className="bg-primary/10 text-primary grid size-9 place-items-center rounded-full">
        <Coffee className="size-5" />
      </div>
      <p className="text-sm font-semibold">Hora de descansar!</p>
      <span className="text-3xl font-semibold tabular-nums tracking-tight">
        {formatStopwatch(remaining * 1000)}
      </span>
      <div className="mt-auto grid w-full grid-cols-3 gap-1.5">
        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={skip}>
          Pular
        </Button>
        <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={snooze}>
          +{SNOOZE_MINUTES} min
        </Button>
        <Button size="sm" className="h-7 text-xs" onClick={finish}>
          Descansei
        </Button>
      </div>
    </div>
  )
}

function WaterPane({ onResolved }: { onResolved: () => void }) {
  function drank() {
    void api.water.done()
    onResolved()
  }
  function snooze() {
    void api.water.snooze(SNOOZE_MINUTES)
    onResolved()
  }

  return (
    <div className="flex h-full flex-col items-center gap-2 p-3 text-center">
      <div className="grid size-9 place-items-center rounded-full bg-sky-500/10 text-sky-500">
        <GlassWater className="size-5" />
      </div>
      <p className="text-sm font-semibold">Hora de beber água!</p>
      <p className="text-muted-foreground text-xs">Faça uma pausa rápida pra se hidratar 💧</p>
      <div className="mt-auto grid w-full grid-cols-2 gap-1.5">
        <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={snooze}>
          +{SNOOZE_MINUTES} min
        </Button>
        <Button size="sm" className="h-7 text-xs" onClick={drank}>
          Bebi 💧
        </Button>
      </div>
    </div>
  )
}

function AutomationPane({
  reminder,
  onResolved
}: {
  reminder: AutomationReminder | null
  onResolved: () => void
}) {
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function runNow() {
    if (!reminder) return onResolved()
    setRunning(true)
    setError(null)
    try {
      const result = await api.automations.run(reminder.id)
      if (result.ok) onResolved()
      else setError(result.message)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <div className="flex items-center gap-2 text-xs font-medium">
        <Zap className="text-primary size-4" />
        Hora de rodar
      </div>
      <div className="bg-muted/40 flex-1 rounded-md px-2.5 py-2">
        <p className="truncate text-sm font-semibold">{reminder?.name ?? 'Automação'}</p>
        {error && <p className="text-destructive mt-1 line-clamp-3 text-[11px]">{error}</p>}
      </div>
      <Button size="sm" className="h-7 text-xs" disabled={running} onClick={() => void runNow()}>
        {running ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
        Rodar agora
      </Button>
      <div className="grid grid-cols-2 gap-1.5">
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs"
          onClick={() => {
            void api.automations.reminderSkip()
            onResolved()
          }}
        >
          Pular hoje
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="h-7 text-xs"
          onClick={() => {
            void api.automations.reminderSnooze(5)
            onResolved()
          }}
        >
          +5 min
        </Button>
      </div>
    </div>
  )
}

function ReminderPane({ onResolved }: { onResolved: () => void }) {
  const [task, setTask] = useState<Task | null>(null)

  useEffect(() => {
    void api.reminder.get().then(setTask)
  }, [])

  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <div className="flex items-center gap-2 text-xs font-medium">
        <AlarmClock className="text-primary size-4" />
        Lembrete de tarefa
      </div>
      <div className="bg-muted/40 flex-1 rounded-md px-2.5 py-2">
        <p className="truncate text-sm font-semibold">{task?.title ?? 'Tarefa'}</p>
        <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-3 text-[11px]">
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
                  No PC
                </>
              )}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Button
          size="sm"
          className="h-7 text-xs"
          onClick={() => {
            void api.reminder.execute()
            onResolved()
          }}
        >
          <Play className="size-3.5" />
          Executar agora
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-xs"
          onClick={() => {
            void api.reminder.snooze()
            onResolved()
          }}
        >
          Lembrar em {SNOOZE_MINUTES} min
        </Button>
      </div>
    </div>
  )
}
