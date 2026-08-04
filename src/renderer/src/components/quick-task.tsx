import { useEffect, useState, type CSSProperties } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CalendarPlus, MapPin, Monitor, X } from 'lucide-react'
import { REMINDER_PRESETS_MINUTES, type NewTaskInput } from '@shared/types'
import { taskFormSchema, type TaskFormValues } from '@/lib/schemas/task-schema'
import { api } from '@/lib/api'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

const DRAG: CSSProperties = { WebkitAppRegion: 'drag' } as CSSProperties
const NO_DRAG: CSSProperties = { WebkitAppRegion: 'no-drag' } as CSSProperties

const REMINDER_LABELS: Record<number, string> = {
  5: '5 minutos antes',
  10: '10 minutos antes',
  15: '15 minutos antes',
  30: '30 minutos antes',
  60: '1 hora antes',
  120: '2 horas antes'
}

type ReminderChoice = 'none' | 'custom' | `${number}`

function todayKey(): string {
  const now = new Date()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${m}-${d}`
}

export function QuickTask() {
  const [reminderChoice, setReminderChoice] = useState<ReminderChoice>('none')
  const [customReminder, setCustomReminder] = useState<number>(30)

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: '',
      description: '',
      date: todayKey(),
      allDay: true,
      time: '',
      reminderMinutesBefore: undefined,
      kind: 'computer'
    }
  })

  const allDay = form.watch('allDay')

  // Seed the default reminder from settings.
  useEffect(() => {
    let active = true
    api.settings.get().then((s) => {
      if (!active) return
      setCustomReminder(s.defaultReminderMinutes)
      setReminderChoice(`${s.defaultReminderMinutes}`)
    })
    return () => {
      active = false
    }
  }, [])

  // Esc closes the widget.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') void api.quickTask.hide()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function resolveReminder(): number | undefined {
    if (allDay) return undefined
    if (reminderChoice === 'none') return undefined
    if (reminderChoice === 'custom') return Math.max(0, Math.round(customReminder || 0))
    return Number(reminderChoice)
  }

  async function onSubmit(values: TaskFormValues) {
    const input: NewTaskInput = {
      title: values.title.trim(),
      description: values.description?.trim() || undefined,
      date: values.date,
      time: values.allDay ? undefined : values.time || undefined,
      reminderMinutesBefore: resolveReminder(),
      kind: values.kind
    }
    await api.tasks.create(input)
    // Created → the widget's job is done, so close it (as requested).
    await api.quickTask.hide()
  }

  return (
    <div className="bg-background text-foreground flex h-screen flex-col">
      <header
        style={DRAG}
        className="flex h-10 shrink-0 items-center justify-between border-b px-3"
      >
        <div className="flex items-center gap-2 text-sm font-medium">
          <CalendarPlus className="text-primary size-4" />
          Nova atividade
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-[11px]">Esc fecha</span>
          <button
            type="button"
            style={NO_DRAG}
            onClick={() => void api.quickTask.hide()}
            className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-6 place-items-center rounded"
            aria-label="Fechar"
          >
            <X className="size-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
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
                      className="accent-primary size-4"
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
                    <SelectItem value="custom">Personalizado…</SelectItem>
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

            <div className="mt-1 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => void api.quickTask.hide()}>
                Cancelar
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                Criar atividade
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  )
}
