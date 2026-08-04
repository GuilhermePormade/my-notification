import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Task } from '@shared/types'
import { cn } from '@/lib/utils'
import { sortTasks } from '@/lib/task-format'
import { Button } from '@/components/ui/button'

export interface CalendarViewProps {
  tasks: Task[]
  onSelectDay: (dateKey: string) => void
  onSelectTask: (task: Task) => void
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function toDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function CalendarView({ tasks, onSelectDay, onSelectTask }: CalendarViewProps) {
  const [cursor, setCursor] = useState(() => new Date())

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>()
    for (const task of [...tasks].sort(sortTasks)) {
      const list = map.get(task.date) ?? []
      list.push(task)
      map.set(task.date, list)
    }
    return map
  }, [tasks])

  const days = useMemo(() => {
    const gridStart = startOfWeek(startOfMonth(cursor), { weekStartsOn: 0 })
    const gridEnd = endOfWeek(endOfMonth(cursor), { weekStartsOn: 0 })
    return eachDayOfInterval({ start: gridStart, end: gridEnd })
  }, [cursor])

  const monthLabel = format(cursor, "MMMM 'de' yyyy", { locale: ptBR })

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight capitalize">{monthLabel}</h2>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>
            Hoje
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCursor((c) => subMonths(c, 1))}
            aria-label="Mês anterior"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCursor((c) => addMonths(c, 1))}
            aria-label="Próximo mês"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px">
        {WEEKDAYS.map((day) => (
          <div key={day} className="text-muted-foreground pb-1 text-center text-xs font-medium">
            {day}
          </div>
        ))}
      </div>

      <motion.div
        key={monthLabel}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
        className="bg-border grid grid-cols-7 gap-px overflow-hidden rounded-xl border"
      >
        {days.map((day) => {
          const key = toDateKey(day)
          const dayTasks = tasksByDate.get(key) ?? []
          const inMonth = isSameMonth(day, cursor)
          const current = isToday(day)

          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDay(key)}
              className={cn(
                'bg-background flex min-h-[92px] flex-col gap-1 p-1.5 text-left transition-colors',
                'hover:bg-accent/50 focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none focus-visible:z-10',
                !inMonth && 'bg-muted/40 text-muted-foreground'
              )}
            >
              <span
                className={cn(
                  'flex size-6 items-center justify-center self-start rounded-full text-xs',
                  current && 'bg-primary text-primary-foreground font-semibold'
                )}
              >
                {day.getDate()}
              </span>

              <div className="flex flex-col gap-0.5">
                {dayTasks.slice(0, 3).map((task) => (
                  <span
                    key={task.id}
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelectTask(task)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.stopPropagation()
                        onSelectTask(task)
                      }
                    }}
                    className={cn(
                      'truncate rounded px-1 py-0.5 text-[11px] leading-tight',
                      task.status === 'done'
                        ? 'bg-muted text-muted-foreground line-through'
                        : 'bg-primary/15 text-primary hover:bg-primary/25'
                    )}
                    title={task.title}
                  >
                    {task.time ? `${task.time} ` : ''}
                    {task.title}
                  </span>
                ))}
                {dayTasks.length > 3 && (
                  <span className="text-muted-foreground px-1 text-[11px]">
                    +{dayTasks.length - 3} mais
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </motion.div>
    </div>
  )
}
