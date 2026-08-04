import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { MapPin, Monitor } from 'lucide-react'
import type { NewRecurringInput, RecurringTask, RecurringUpdateInput } from '@shared/types'
import { recurringFormSchema, type RecurringFormValues } from '@/lib/schemas/recurring-schema'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { DayOfWeekPicker } from '@/components/day-of-week-picker'

export interface RecurringEditorProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  recurring?: RecurringTask | null
  onCreate: (input: NewRecurringInput) => Promise<unknown>
  onUpdate: (id: string, patch: RecurringUpdateInput) => Promise<unknown>
}

const EMPTY: RecurringFormValues = {
  title: '',
  description: '',
  time: '09:00',
  kind: 'computer',
  reminderMinutesBefore: 30,
  days: [1, 2, 3, 4, 5],
  enabled: true
}

function toFormValues(r: RecurringTask): RecurringFormValues {
  return {
    title: r.title,
    description: r.description ?? '',
    time: r.time ?? '09:00',
    kind: r.kind,
    reminderMinutesBefore: r.reminderMinutesBefore ?? 0,
    days: r.days,
    enabled: r.enabled
  }
}

export function RecurringEditor({
  open,
  onOpenChange,
  recurring,
  onCreate,
  onUpdate
}: RecurringEditorProps) {
  const isEditing = Boolean(recurring)

  const form = useForm<RecurringFormValues>({
    resolver: zodResolver(recurringFormSchema),
    defaultValues: EMPTY
  })

  useEffect(() => {
    if (!open) return
    form.reset(recurring ? toFormValues(recurring) : EMPTY)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, recurring])

  async function onSubmit(values: RecurringFormValues) {
    const payload: NewRecurringInput = {
      title: values.title.trim(),
      description: values.description?.trim() || undefined,
      time: values.time,
      kind: values.kind,
      reminderMinutesBefore: values.reminderMinutesBefore > 0 ? values.reminderMinutesBefore : undefined,
      days: values.days,
      enabled: values.enabled
    }
    if (isEditing && recurring) {
      await onUpdate(recurring.id, payload)
    } else {
      await onCreate(payload)
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Editar recorrência' : 'Nova tarefa recorrente'}</DialogTitle>
          <DialogDescription>
            Defina os dias e o horário. Todo dia, à meia-noite, uma tarefa é criada automaticamente
            para os dias marcados.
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
                    <Input placeholder="Ex.: Daily do time" autoFocus {...field} />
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

            <FormField
              control={form.control}
              name="days"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Dias da semana</FormLabel>
                  <DayOfWeekPicker value={field.value} onChange={field.onChange} />
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Horário</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="reminderMinutesBefore"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Lembrete (min antes)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        max={10080}
                        value={Number.isFinite(field.value) ? field.value : 0}
                        onChange={(e) => field.onChange(e.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="enabled"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between gap-4">
                  <FormLabel className="font-normal">Ativa</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter className="mt-2">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {isEditing ? 'Salvar' : 'Criar recorrência'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
