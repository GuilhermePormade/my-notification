import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type {
  Automation,
  AutomationUpdateInput,
  HttpStep,
  NewAutomationInput
} from '@shared/types'
import { automationFormSchema, type AutomationFormValues } from '@/lib/schemas/automation-schema'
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
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { DayOfWeekPicker } from '@/components/day-of-week-picker'

export interface AutomationEditorProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  automation?: Automation | null
  onCreate: (input: NewAutomationInput) => Promise<unknown>
  onUpdate: (id: string, patch: AutomationUpdateInput) => Promise<unknown>
}

const EMPTY: AutomationFormValues = {
  name: '',
  method: 'POST',
  url: '',
  headerKey: '',
  headerValue: '',
  bodyType: 'none',
  body: '',
  trigger: { enabled: false, days: [1, 2, 3, 4, 5], minTime: '11:00', maxTime: '13:00' }
}

function toFormValues(a: Automation): AutomationFormValues {
  const step = a.steps[0]
  return {
    name: a.name,
    method: step?.method ?? 'POST',
    url: step?.url ?? '',
    headerKey: step?.headers[0]?.key ?? '',
    headerValue: step?.headers[0]?.value ?? '',
    bodyType: step?.bodyType ?? 'none',
    body: step?.body ?? '',
    trigger: a.trigger
  }
}

export function AutomationEditor({
  open,
  onOpenChange,
  automation,
  onCreate,
  onUpdate
}: AutomationEditorProps) {
  const isEditing = Boolean(automation)

  const form = useForm<AutomationFormValues>({
    resolver: zodResolver(automationFormSchema),
    defaultValues: EMPTY
  })

  useEffect(() => {
    if (!open) return
    form.reset(automation ? toFormValues(automation) : EMPTY)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, automation])

  const method = form.watch('method')
  const bodyType = form.watch('bodyType')
  const hasBody = method !== 'GET' && bodyType !== 'none'

  async function onSubmit(values: AutomationFormValues) {
    const step: HttpStep = {
      id: automation?.steps[0]?.id ?? '',
      name: 'Chamar n8n',
      method: values.method,
      url: values.url.trim(),
      headers: values.headerKey.trim()
        ? [{ key: values.headerKey.trim(), value: values.headerValue }]
        : [],
      bodyType: values.method === 'GET' ? 'none' : values.bodyType,
      body: values.method === 'GET' || values.bodyType === 'none' ? undefined : values.body,
      captures: []
    }
    const payload = { name: values.name.trim(), steps: [step], trigger: values.trigger }
    if (isEditing && automation) {
      await onUpdate(automation.id, payload)
    } else {
      await onCreate(payload)
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Editar automação' : 'Nova automação'}</DialogTitle>
          <DialogDescription>
            Um botão que chama um fluxo do n8n (webhook). Cabeçalhos e corpo podem usar segredos do
            cofre com <code className="text-xs">{'{{cofre.NOME}}'}</code>.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex.: Reservar almoço" autoFocus {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-[110px_1fr] gap-3">
              <FormField
                control={form.control}
                name="method"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Método</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const).map((m) => (
                          <SelectItem key={m} value={m}>
                            {m}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>URL do webhook (n8n)</FormLabel>
                    <FormControl>
                      <Input placeholder="https://n8n.exemplo.com/webhook/..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-2">
              <Label className="text-muted-foreground text-xs font-normal">
                Cabeçalho de autenticação (opcional)
              </Label>
              <div className="grid grid-cols-[1fr_1.4fr] gap-2">
                <Input placeholder="Authorization" {...form.register('headerKey')} />
                <Input placeholder="Bearer {{cofre.N8N_TOKEN}}" {...form.register('headerValue')} />
              </div>
            </div>

            {method !== 'GET' && (
              <FormField
                control={form.control}
                name="bodyType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Corpo da requisição</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">Nenhum</SelectItem>
                        <SelectItem value="json">JSON</SelectItem>
                        <SelectItem value="form">Formulário (x-www-form-urlencoded)</SelectItem>
                        <SelectItem value="text">Texto</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            )}

            {hasBody && (
              <FormField
                control={form.control}
                name="body"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Textarea
                        placeholder={
                          bodyType === 'json' ? '{\n  "chave": "valor"\n}' : 'chave=valor&outra=valor'
                        }
                        className="min-h-24 font-mono text-xs"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <Separator />

            <FormField
              control={form.control}
              name="trigger.enabled"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between gap-4">
                  <div>
                    <FormLabel className="font-normal">Lembrar de rodar</FormLabel>
                    <p className="text-muted-foreground text-xs">
                      Nos dias e na janela de horário abaixo.
                    </p>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="trigger.days"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Dias da semana</FormLabel>
                  <DayOfWeekPicker value={field.value} onChange={field.onChange} />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="trigger.minTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>A partir de</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="trigger.maxTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Até</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter className="mt-2">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {isEditing ? 'Salvar' : 'Criar automação'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
