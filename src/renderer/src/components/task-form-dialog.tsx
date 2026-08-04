import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Clock, MapPin, Monitor } from 'lucide-react'
import {
  REMINDER_PRESETS_MINUTES,
  type NewTaskInput,
  type Task,
  type TaskUpdateInput
} from '@shared/types'
import { taskFormSchema, type TaskFormValues } from '@/lib/schemas/task-schema'
import { taskElapsedMs } from '@/lib/task-format'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

const REMINDER_LABELS: Record<number, string> = {
  5: '5 minutos antes',
  10: '10 minutos antes',
  15: '15 minutos antes',
  30: '30 minutos antes',
  60: '1 hora antes',
  120: '2 horas antes'
}

type ReminderChoice = 'none' | 'custom' | `${number}`

export interface TaskFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  task?: Task | null
  defaultDate?: string
  defaultReminderMinutes: number
  onCreate: (input: NewTaskInput) => Promise<unknown>
  onUpdate: (id: string, patch: TaskUpdateInput) => Promise<unknown>
}

function todayKey(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatMinutes(min: number): string {
  const m = Math.max(0, Math.round(min || 0))
  if (m < 60) return `${m}min`
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min`
}

export function TaskFormDialog({
  open,
  onOpenChange,
  task,
  defaultDate,
  defaultReminderMinutes,
  onCreate,
  onUpdate
}: TaskFormDialogProps) {
  const isEditing = Boolean(task)

  const [reminderChoice, setReminderChoice] = useState<ReminderChoice>('none')
  const [customReminder, setCustomReminder] = useState<number>(defaultReminderMinutes)
  const initialDurationRef = useRef(0)

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: '',
      description: '',
      date: defaultDate ?? todayKey(),
      allDay: true,
      time: '',
      reminderMinutesBefore: undefined,
      kind: 'computer',
      durationMinutes: 0,
      summary: ''
    }
  })

  const canEditTiming = Boolean(task && task.status !== 'pending')

  const allDay = form.watch('allDay')

  // Reset the form whenever the dialog opens (for create or a specific task to edit).
  useEffect(() => {
    if (!open) return

    if (task) {
      const durationMinutes = Math.round(taskElapsedMs(task, Date.now()) / 60000)
      initialDurationRef.current = durationMinutes
      form.reset({
        title: task.title,
        description: task.description ?? '',
        date: task.date,
        allDay: !task.time,
        time: task.time ?? '',
        reminderMinutesBefore: task.reminderMinutesBefore,
        kind: task.kind,
        durationMinutes,
        summary: task.summary ?? ''
      })
      if (task.reminderMinutesBefore == null) {
        setReminderChoice('none')
      } else if ((REMINDER_PRESETS_MINUTES as readonly number[]).includes(task.reminderMinutesBefore)) {
        setReminderChoice(`${task.reminderMinutesBefore}`)
      } else {
        setReminderChoice('custom')
        setCustomReminder(task.reminderMinutesBefore)
      }
    } else {
      initialDurationRef.current = 0
      form.reset({
        title: '',
        description: '',
        date: defaultDate ?? todayKey(),
        allDay: true,
        time: '',
        reminderMinutesBefore: undefined,
        kind: 'computer',
        durationMinutes: 0,
        summary: ''
      })
      setReminderChoice(`${defaultReminderMinutes}`)
      setCustomReminder(defaultReminderMinutes)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task, defaultDate, defaultReminderMinutes])

  function resolveReminder(): number | undefined {
    if (allDay) return undefined
    if (reminderChoice === 'none') return undefined
    if (reminderChoice === 'custom') return Math.max(0, Math.round(customReminder || 0))
    return Number(reminderChoice)
  }

  async function onSubmit(values: TaskFormValues) {
    const base: NewTaskInput = {
      title: values.title.trim(),
      description: values.description?.trim() || undefined,
      date: values.date,
      time: values.allDay ? undefined : values.time || undefined,
      reminderMinutesBefore: resolveReminder(),
      kind: values.kind
    }

    if (isEditing && task) {
      const patch: TaskUpdateInput = { ...base }
      if (task.status !== 'pending') {
        // Only touch the recorded time if the user actually changed it.
        const minutes = values.durationMinutes ?? 0
        if (minutes !== initialDurationRef.current) {
          patch.accumulatedMs = Math.max(0, Math.round(minutes * 60_000))
        }
        patch.summary = values.summary?.trim() || undefined
      }
      await onUpdate(task.id, patch)
    } else {
      await onCreate(base)
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Editar tarefa' : 'Nova tarefa'}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? 'Atualize os detalhes da sua tarefa.'
              : 'Registre uma tarefa ou evento do seu dia.'}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Título</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex.: Reunião com o time" autoFocus {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="kind"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo</FormLabel>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant={field.value === 'computer' ? 'default' : 'outline'}
                      onClick={() => field.onChange('computer')}
                    >
                      <Monitor className="size-4" />
                      No computador
                    </Button>
                    <Button
                      type="button"
                      variant={field.value === 'presential' ? 'default' : 'outline'}
                      onClick={() => field.onChange('presential')}
                    >
                      <MapPin className="size-4" />
                      Presencial
                    </Button>
                  </div>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrição (opcional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Detalhes, local, link..."
                      className="min-h-20 resize-none"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Data</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Horário</FormLabel>
                    <FormControl>
                      <Input type="time" disabled={allDay} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="allDay"
              render={({ field }) => (
                <FormItem>
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={field.value}
                      onChange={(e) => {
                        field.onChange(e.target.checked)
                        if (e.target.checked) form.setValue('time', '')
                      }}
                    />
                    Dia inteiro (sem horário e sem lembrete)
                  </label>
                </FormItem>
              )}
            />

            {!allDay && (
              <div className="grid gap-2">
                <Label>Lembrete</Label>
                <Select
                  value={reminderChoice}
                  onValueChange={(v) => setReminderChoice(v as ReminderChoice)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Quando avisar?" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem lembrete</SelectItem>
                    {REMINDER_PRESETS_MINUTES.map((m) => (
                      <SelectItem key={m} value={`${m}`}>
                        {REMINDER_LABELS[m] ?? `${m} minutos antes`}
                      </SelectItem>
                    ))}
                    <SelectItem value="custom">Personalizado...</SelectItem>
                  </SelectContent>
                </Select>

                {reminderChoice === 'custom' && (
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={0}
                      max={10080}
                      value={Number.isFinite(customReminder) ? customReminder : 0}
                      onChange={(e) => setCustomReminder(e.target.valueAsNumber)}
                      className="w-28"
                    />
                    <span className="text-muted-foreground text-sm">minutos antes</span>
                  </div>
                )}
              </div>
            )}

            {canEditTiming && (
              <div className="bg-muted/30 grid gap-3 rounded-md border p-3">
                <div className="flex items-center gap-1.5 text-sm font-medium">
                  <Clock className="size-4" />
                  Tempo e resumo
                </div>
                <FormField
                  control={form.control}
                  name="durationMinutes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tempo gasto (minutos)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          value={Number.isFinite(field.value) ? field.value : 0}
                          onChange={(e) => field.onChange(e.target.valueAsNumber)}
                        />
                      </FormControl>
                      <p className="text-muted-foreground text-xs">
                        {formatMinutes(form.watch('durationMinutes') ?? 0)} — corrija se esqueceu de
                        iniciar/finalizar na hora certa.
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="summary"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Resumo</FormLabel>
                      <FormControl>
                        <Textarea
                          value={field.value ?? ''}
                          onChange={field.onChange}
                          placeholder="O que foi feito…"
                          className="min-h-20 resize-none"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            <DialogFooter className="mt-2">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {isEditing ? 'Salvar' : 'Criar tarefa'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
