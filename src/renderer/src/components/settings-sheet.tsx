import { useEffect } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Clock, FolderOpen, Monitor, Moon, Play, Plus, Rocket, Sun, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import type { Settings, SettingsUpdateInput } from '@shared/types'
import { settingsFormSchema, type SettingsFormValues } from '@/lib/schemas/settings-schema'
import { api } from '@/lib/api'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { DayOfWeekPicker } from '@/components/day-of-week-picker'
import { VaultSection } from '@/components/vault-section'

export interface SettingsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  settings: Settings
  onSave: (patch: SettingsUpdateInput) => Promise<unknown>
  isElectron: boolean
}

export function SettingsSheet({
  open,
  onOpenChange,
  settings,
  onSave,
  isElectron
}: SettingsSheetProps) {
  const toFormValues = (s: Settings): SettingsFormValues => ({
    morningWindowStart: s.morningWindowStart,
    morningWindowEnd: s.morningWindowEnd,
    autoShowEnabled: s.autoShowEnabled,
    defaultReminderMinutes: s.defaultReminderMinutes,
    launchAtLogin: s.launchAtLogin,
    activityTrackingEnabled: s.activityTrackingEnabled,
    idleThresholdSeconds: s.idleThresholdSeconds,
    breakReminderEnabled: s.breakReminderEnabled,
    workReminderMinutes: s.workReminderMinutes,
    restMinutes: s.restMinutes,
    waterReminderEnabled: s.waterReminderEnabled,
    waterReminderMinutes: s.waterReminderMinutes,
    theme: s.theme,
    productiveWindows: s.productiveWindows,
    launchAppsAtStartup: s.launchAppsAtStartup,
    startupApps: s.startupApps.map((a) => ({
      id: a.id,
      name: a.name,
      path: a.path,
      args: a.args ?? '',
      enabled: a.enabled
    }))
  })

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: toFormValues(settings)
  })

  const windows = useFieldArray({ control: form.control, name: 'productiveWindows' })
  const startup = useFieldArray({ control: form.control, name: 'startupApps' })

  useEffect(() => {
    if (open) {
      form.reset(toFormValues(settings))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, settings])

  async function onSubmit(values: SettingsFormValues) {
    await onSave(values)
    toast.success('Configurações salvas')
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Configurações</SheetTitle>
          <SheetDescription>Ajuste o comportamento do aplicativo.</SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
              <section className="flex flex-col gap-4">
                <h3 className="text-sm font-semibold">Aparência</h3>
                <FormField
                  control={form.control}
                  name="theme"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-normal">Tema</FormLabel>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { value: 'system', label: 'Sistema', icon: Monitor },
                            { value: 'light', label: 'Claro', icon: Sun },
                            { value: 'dark', label: 'Escuro', icon: Moon }
                          ] as const
                        ).map((opt) => {
                          const Icon = opt.icon
                          return (
                            <Button
                              key={opt.value}
                              type="button"
                              variant={field.value === opt.value ? 'default' : 'outline'}
                              className="flex-col gap-1 h-auto py-2"
                              onClick={() => field.onChange(opt.value)}
                            >
                              <Icon className="size-4" />
                              <span className="text-xs">{opt.label}</span>
                            </Button>
                          )
                        })}
                      </div>
                    </FormItem>
                  )}
                />
              </section>

              <Separator />

              <section className="flex flex-col gap-4">
                <div>
                  <h3 className="text-sm font-semibold">Abertura automática matinal</h3>
                  <p className="text-muted-foreground text-xs">
                    No primeiro desbloqueio do computador dentro da janela abaixo, o app abre
                    sozinho maximizado — uma vez por dia.
                  </p>
                </div>

                <FormField
                  control={form.control}
                  name="autoShowEnabled"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4">
                      <FormLabel className="font-normal">Abrir automaticamente de manhã</FormLabel>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="morningWindowStart"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Início da manhã</FormLabel>
                        <FormControl>
                          <Input type="time" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="morningWindowEnd"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Fim da manhã</FormLabel>
                        <FormControl>
                          <Input type="time" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </section>

              <Separator />

              <section className="flex flex-col gap-4">
                <h3 className="text-sm font-semibold">Lembretes e inicialização</h3>

                <FormField
                  control={form.control}
                  name="defaultReminderMinutes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Lembrete padrão para novas tarefas (minutos antes)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          max={1440}
                          value={Number.isFinite(field.value) ? field.value : 0}
                          onChange={(e) => field.onChange(e.target.valueAsNumber)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="launchAtLogin"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4">
                      <div>
                        <FormLabel className="font-normal">Iniciar com o Windows</FormLabel>
                        {!isElectron && (
                          <p className="text-muted-foreground text-xs">
                            Só tem efeito no app instalado (não no navegador).
                          </p>
                        )}
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </section>

              <Separator />

              <section className="flex flex-col gap-4">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                    <Rocket className="size-4" />
                    Aplicativos ao iniciar
                  </h3>
                  <p className="text-muted-foreground text-xs">
                    Programas que abrem sozinhos quando o computador liga. Requer "Iniciar com o
                    Windows" ativado.
                  </p>
                </div>

                <FormField
                  control={form.control}
                  name="launchAppsAtStartup"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4">
                      <FormLabel className="font-normal">Abrir apps quando o computador ligar</FormLabel>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <div className="flex flex-col gap-2">
                  {startup.fields.map((f, i) => (
                    <div key={f.id} className="flex flex-col gap-2 rounded-md border p-2.5">
                      <div className="flex items-center gap-2">
                        <Input
                          placeholder="Nome (ex.: Slack)"
                          className="flex-1"
                          {...form.register(`startupApps.${i}.name` as const)}
                        />
                        <FormField
                          control={form.control}
                          name={`startupApps.${i}.enabled` as const}
                          render={({ field }) => (
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          )}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive size-8 shrink-0"
                          onClick={() => startup.remove(i)}
                          aria-label="Remover app"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          placeholder="Caminho (.exe / .lnk) ou URL"
                          className="flex-1 font-mono text-xs"
                          {...form.register(`startupApps.${i}.path` as const)}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={async () => {
                            const picked = await api.startup.pickFile()
                            if (picked) form.setValue(`startupApps.${i}.path` as const, picked)
                          }}
                        >
                          <FolderOpen className="size-4" />
                          Procurar
                        </Button>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          placeholder="Argumentos (opcional)"
                          className="flex-1 text-xs"
                          {...form.register(`startupApps.${i}.args` as const)}
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            void api.startup.launchOne(
                              form.getValues(`startupApps.${i}.path` as const),
                              form.getValues(`startupApps.${i}.args` as const)
                            )
                          }
                        >
                          <Play className="size-4" />
                          Testar
                        </Button>
                      </div>
                    </div>
                  ))}
                  {startup.fields.length === 0 && (
                    <p className="text-muted-foreground text-xs">Nenhum app definido.</p>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      startup.append({
                        id: crypto.randomUUID(),
                        name: '',
                        path: '',
                        args: '',
                        enabled: true
                      })
                    }
                  >
                    <Plus className="size-4" />
                    Adicionar app
                  </Button>
                  {startup.fields.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void api.startup.launchAll()}
                    >
                      <Rocket className="size-4" />
                      Iniciar todos
                    </Button>
                  )}
                </div>
              </section>

              <Separator />

              <section className="flex flex-col gap-4">
                <div>
                  <h3 className="text-sm font-semibold">Monitoramento de atividade</h3>
                  <p className="text-muted-foreground text-xs">
                    Registra localmente o tempo em cada aplicativo em foco. Nada sai do seu
                    computador.
                  </p>
                </div>

                <FormField
                  control={form.control}
                  name="activityTrackingEnabled"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4">
                      <FormLabel className="font-normal">Monitorar atividade</FormLabel>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="idleThresholdSeconds"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Considerar ocioso após (segundos parado)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={5}
                          max={3600}
                          value={Number.isFinite(field.value) ? field.value : 5}
                          onChange={(e) => field.onChange(e.target.valueAsNumber)}
                        />
                      </FormControl>
                      <p className="text-muted-foreground text-xs">
                        Se você voltar antes desse tempo, a pausa conta como trabalho. Se
                        ultrapassar, esse tempo de espera é descartado (não conta para o app) e vira
                        ociosidade.
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </section>

              <Separator />

              <section className="flex flex-col gap-4">
                <div>
                  <h3 className="text-sm font-semibold">Horário produtivo</h3>
                  <p className="text-muted-foreground text-xs">
                    Faixas de horário que contam como produtivas. O tempo ativo dentro delas é
                    somado como "produtivo" na aba Atividade.
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  {windows.fields.map((f, i) => (
                    <div key={f.id} className="flex flex-col gap-2 rounded-md border p-2.5">
                      <div className="flex items-center gap-2">
                        <Clock className="text-muted-foreground size-3.5 shrink-0" />
                        <Input
                          type="time"
                          className="flex-1"
                          {...form.register(`productiveWindows.${i}.start` as const)}
                        />
                        <span className="text-muted-foreground text-xs">até</span>
                        <Input
                          type="time"
                          className="flex-1"
                          {...form.register(`productiveWindows.${i}.end` as const)}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive size-8 shrink-0"
                          onClick={() => windows.remove(i)}
                          aria-label="Remover faixa"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                      <FormField
                        control={form.control}
                        name={`productiveWindows.${i}.days` as const}
                        render={({ field }) => (
                          <DayOfWeekPicker value={field.value ?? []} onChange={field.onChange} />
                        )}
                      />
                    </div>
                  ))}
                  {windows.fields.length === 0 && (
                    <p className="text-muted-foreground text-xs">Nenhuma faixa definida.</p>
                  )}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => windows.append({ start: '09:00', end: '12:00', days: [1, 2, 3, 4, 5] })}
                >
                  <Plus className="size-4" />
                  Adicionar faixa
                </Button>
              </section>

              <Separator />

              <section className="flex flex-col gap-4">
                <div>
                  <h3 className="text-sm font-semibold">Lembrete de pausa</h3>
                  <p className="text-muted-foreground text-xs">
                    Depois de um tempo de trabalho ativo, o app vem pra frente com um aviso pra você
                    descansar.
                  </p>
                </div>

                <FormField
                  control={form.control}
                  name="breakReminderEnabled"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4">
                      <FormLabel className="font-normal">Ativar lembrete de pausa</FormLabel>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="workReminderMinutes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Trabalho até avisar (min)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={1}
                            max={480}
                            value={Number.isFinite(field.value) ? field.value : 1}
                            onChange={(e) => field.onChange(e.target.valueAsNumber)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="restMinutes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Descanso sugerido (min)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={1}
                            max={120}
                            value={Number.isFinite(field.value) ? field.value : 1}
                            onChange={(e) => field.onChange(e.target.valueAsNumber)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </section>

              <Separator />

              <section className="flex flex-col gap-4">
                <div>
                  <h3 className="text-sm font-semibold">Lembrete de hidratação</h3>
                  <p className="text-muted-foreground text-xs">
                    De tempos em tempos, o widget vem pra frente lembrando você de beber água.
                  </p>
                </div>

                <FormField
                  control={form.control}
                  name="waterReminderEnabled"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4">
                      <FormLabel className="font-normal">Ativar lembrete de água</FormLabel>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="waterReminderMinutes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Lembrar a cada (min)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={1}
                          max={480}
                          value={Number.isFinite(field.value) ? field.value : 1}
                          onChange={(e) => field.onChange(e.target.valueAsNumber)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </section>

              <Separator />

              <VaultSection />
            </div>

            <SheetFooter className="flex-row justify-end gap-2 border-t">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                Salvar
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
