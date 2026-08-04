import { useState } from 'react'
import { motion } from 'motion/react'
import { Bell, Check, Clock, MapPin, Monitor, Pause, Pencil, Play, Square, Trash2 } from 'lucide-react'
import type { Task, TaskStatus } from '@shared/types'
import { cn } from '@/lib/utils'
import { formatStopwatch, isTaskOverdue, reminderLabel, taskElapsedMs } from '@/lib/task-format'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'

export interface TaskCardProps {
  task: Task
  now: number
  onStart: (task: Task) => void
  onPause: (task: Task) => void
  onResume: (task: Task) => void
  onFinish: (task: Task, summary?: string) => void
  onEdit: (task: Task) => void
  onRemove: (task: Task) => void
}

export function TaskCard({
  task,
  now,
  onStart,
  onPause,
  onResume,
  onFinish,
  onEdit,
  onRemove
}: TaskCardProps) {
  const overdue = isTaskOverdue(task)
  const done = task.status === 'done'
  const running = task.status === 'running'
  const paused = task.status === 'paused'
  const elapsed = taskElapsedMs(task, now)

  const [finishOpen, setFinishOpen] = useState(false)
  const [summary, setSummary] = useState('')

  function confirmFinish() {
    onFinish(task, summary.trim() || undefined)
    setFinishOpen(false)
    setSummary('')
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className={cn(
        'group bg-card flex items-start gap-3 rounded-xl border p-3.5 shadow-sm transition-colors',
        done && 'opacity-60',
        running && 'border-primary/50',
        paused && 'border-amber-500/50',
        overdue && 'border-destructive/40'
      )}
    >
      <div className="mt-0.5">
        <StatusDot status={task.status} />
      </div>

      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'text-sm font-medium break-words',
            done && 'text-muted-foreground line-through'
          )}
        >
          {task.title}
        </p>

        {task.description && (
          <p className="text-muted-foreground mt-0.5 text-xs break-words whitespace-pre-line">
            {task.description}
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="text-muted-foreground gap-1 font-normal">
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
          </Badge>

          {task.time ? (
            <Badge variant="secondary" className="gap-1 font-normal">
              <Clock className="size-3" />
              {task.time}
            </Badge>
          ) : (
            <Badge variant="outline" className="font-normal">
              Dia inteiro
            </Badge>
          )}

          {task.reminderMinutesBefore != null && (
            <Badge variant="outline" className="text-muted-foreground gap-1 font-normal">
              <Bell className="size-3" />
              {reminderLabel(task.reminderMinutesBefore)}
            </Badge>
          )}

          {overdue && (
            <Badge variant="destructive" className="font-normal">
              Atrasada
            </Badge>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {task.status === 'pending' && (
            <Button size="sm" onClick={() => onStart(task)}>
              <Play className="size-4" />
              Executar
            </Button>
          )}

          {(running || paused) && (
            <>
              <span
                className={cn(
                  'text-sm font-semibold tabular-nums',
                  running ? 'text-primary' : 'text-amber-500'
                )}
              >
                {formatStopwatch(elapsed)}
              </span>
              {running ? (
                <Button size="sm" variant="secondary" onClick={() => onPause(task)}>
                  <Pause className="size-3.5" />
                  Pausar
                </Button>
              ) : (
                <Button size="sm" variant="secondary" onClick={() => onResume(task)}>
                  <Play className="size-3.5" />
                  Retomar
                </Button>
              )}
              <Button size="sm" onClick={() => setFinishOpen(true)}>
                <Square className="size-3.5" />
                Finalizar
              </Button>
            </>
          )}

          {done && (
            <span className="text-muted-foreground text-xs">
              Executada · durou {formatStopwatch(elapsed)}
            </span>
          )}
        </div>

        {done && task.summary && (
          <p className="text-muted-foreground bg-muted/50 mt-2 rounded-md px-2 py-1.5 text-xs break-words whitespace-pre-line">
            {task.summary}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          onClick={() => onEdit(task)}
          aria-label="Editar tarefa"
        >
          <Pencil className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-destructive size-8"
          onClick={() => onRemove(task)}
          aria-label="Excluir tarefa"
        >
          <Trash2 className="size-4" />
        </Button>
      </div>

      <Dialog open={finishOpen} onOpenChange={setFinishOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Finalizar tarefa</DialogTitle>
            <DialogDescription>
              Levou {formatStopwatch(elapsed)}. Quer deixar um resumo do que foi feito?
            </DialogDescription>
          </DialogHeader>
          <Textarea
            autoFocus
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Resumo (opcional)…"
            className="min-h-24 resize-none"
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setFinishOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={confirmFinish}>Finalizar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}

function StatusDot({ status }: { status: TaskStatus }) {
  if (status === 'done') {
    return (
      <span className="bg-primary text-primary-foreground grid size-4 place-items-center rounded-full">
        <Check className="size-2.5" />
      </span>
    )
  }
  if (status === 'running') {
    return (
      <span className="relative flex size-4 items-center justify-center">
        <span className="absolute inline-flex size-3 animate-ping rounded-full bg-emerald-500 opacity-70" />
        <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
      </span>
    )
  }
  if (status === 'paused') {
    return (
      <span className="flex size-4 items-center justify-center">
        <span className="inline-flex size-2.5 rounded-full bg-amber-500" />
      </span>
    )
  }
  return <span className="border-muted-foreground/50 block size-4 rounded-full border-2" />
}
