import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Inbox } from 'lucide-react'
import type { Task } from '@shared/types'
import { formatDayHeading, sortTasks } from '@/lib/task-format'
import { TaskCard } from '@/components/task-card'
import { Button } from '@/components/ui/button'

export interface CardsViewProps {
  tasks: Task[]
  onStart: (task: Task) => void
  onPause: (task: Task) => void
  onResume: (task: Task) => void
  onFinish: (task: Task, summary?: string) => void
  onEdit: (task: Task) => void
  onRemove: (task: Task) => void
  onCreate: () => void
}

function todayKey(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function CardsView({
  tasks,
  onStart,
  onPause,
  onResume,
  onFinish,
  onEdit,
  onRemove,
  onCreate
}: CardsViewProps) {
  // Tick every second only while a task is running, to drive its live stopwatch.
  const hasRunning = useMemo(() => tasks.some((t) => t.status === 'running'), [tasks])
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!hasRunning) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [hasRunning])

  const groups = useMemo(() => {
    const sorted = [...tasks].sort(sortTasks)
    const byDate = new Map<string, Task[]>()
    for (const task of sorted) {
      const list = byDate.get(task.date) ?? []
      list.push(task)
      byDate.set(task.date, list)
    }
    return [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))
  }, [tasks])

  const today = todayKey()

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
        <div className="bg-muted flex size-16 items-center justify-center rounded-full">
          <Inbox className="text-muted-foreground size-7" />
        </div>
        <div>
          <p className="font-medium">Nenhuma tarefa ainda</p>
          <p className="text-muted-foreground text-sm">
            Comece registrando o que você precisa fazer hoje.
          </p>
        </div>
        <Button onClick={onCreate}>Criar primeira tarefa</Button>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      {groups.map(([dateKey, dayTasks]) => (
        <section key={dateKey} className="flex flex-col gap-3">
          <div className="flex items-baseline gap-2">
            <h2 className="text-sm font-semibold tracking-tight">{formatDayHeading(dateKey)}</h2>
            {dateKey === today && (
              <span className="text-primary text-xs font-medium">Hoje</span>
            )}
            <span className="text-muted-foreground ml-auto text-xs">
              {dayTasks.filter((t) => t.status === 'done').length}/{dayTasks.length}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <AnimatePresence initial={false}>
              {dayTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  now={now}
                  onStart={onStart}
                  onPause={onPause}
                  onResume={onResume}
                  onFinish={onFinish}
                  onEdit={onEdit}
                  onRemove={onRemove}
                />
              ))}
            </AnimatePresence>
          </div>
        </section>
      ))}
    </div>
  )
}
