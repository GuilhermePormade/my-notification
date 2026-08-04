import { useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Loader2,
  Pencil,
  Play,
  Plus,
  Trash2,
  XCircle,
  Zap
} from 'lucide-react'
import { toast } from 'sonner'
import type { Automation, AutomationTrigger } from '@shared/types'
import { useAutomations } from '@/hooks/use-automations'
import { AutomationEditor } from '@/components/automation-editor'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'

const DAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0]

function formatDays(days: number[]): string {
  if (days.length === 0) return 'Nenhum dia'
  if (days.length === 7) return 'Todos os dias'
  const set = new Set(days)
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return 'Seg–Sex'
  if (set.size === 2 && set.has(0) && set.has(6)) return 'Fim de semana'
  return DISPLAY_ORDER.filter((d) => set.has(d))
    .map((d) => DAY_LABELS[d])
    .join(', ')
}

function formatSchedule(trigger: AutomationTrigger): string {
  if (!trigger.enabled) return 'Lembrete desligado'
  return `${formatDays(trigger.days)} · ${trigger.minTime}–${trigger.maxTime}`
}

export function AutomationsView() {
  const { automations, create, update, remove, run } = useAutomations()
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<Automation | null>(null)
  const [runningId, setRunningId] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<Automation | null>(null)

  function openCreate() {
    setEditing(null)
    setEditorOpen(true)
  }
  function openEdit(a: Automation) {
    setEditing(a)
    setEditorOpen(true)
  }

  async function handleRun(a: Automation) {
    setRunningId(a.id)
    try {
      const result = await run(a.id)
      if (result.ok) toast.success(`"${a.name}" executada`, { description: result.message })
      else toast.error(`Falha em "${a.name}"`, { description: result.message })
    } catch (err) {
      toast.error(`Erro ao rodar "${a.name}"`, {
        description: err instanceof Error ? err.message : String(err)
      })
    } finally {
      setRunningId(null)
    }
  }

  async function confirmDelete() {
    if (!toDelete) return
    await remove(toDelete.id)
    toast.success('Automação removida')
    setToDelete(null)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Automações</h2>
          <p className="text-muted-foreground text-sm">
            Botões que disparam seus fluxos do n8n. Rode na hora ou seja lembrado.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" />
          Nova automação
        </Button>
      </div>

      {automations.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 p-10 text-center">
          <span className="bg-muted text-muted-foreground grid size-12 place-items-center rounded-full">
            <Zap className="size-6" />
          </span>
          <p className="font-medium">Nenhuma automação ainda</p>
          <p className="text-muted-foreground max-w-sm text-sm">
            Crie um botão que chama um webhook do seu fluxo n8n — por exemplo, reservar o almoço.
          </p>
          <Button variant="outline" className="mt-2" onClick={openCreate}>
            <Plus className="size-4" />
            Criar a primeira
          </Button>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {automations.map((a) => {
            const running = runningId === a.id
            return (
              <Card key={a.id} className="flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{a.name}</p>
                    <p className="text-muted-foreground flex items-center gap-1 text-xs">
                      <Clock className="size-3" />
                      {formatSchedule(a.trigger)}
                    </p>
                  </div>
                  {a.lastRunStatus && (
                    <Badge
                      variant="secondary"
                      className={
                        a.lastRunStatus === 'success'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-destructive'
                      }
                    >
                      {a.lastRunStatus === 'success' ? (
                        <CheckCircle2 className="size-3" />
                      ) : (
                        <XCircle className="size-3" />
                      )}
                      {a.lastRunStatus === 'success' ? 'OK' : 'Erro'}
                    </Badge>
                  )}
                </div>

                {a.lastRunMessage && (
                  <p className="text-muted-foreground line-clamp-2 text-xs">{a.lastRunMessage}</p>
                )}

                <div className="mt-auto flex items-center gap-1.5">
                  <Button className="flex-1" disabled={running} onClick={() => void handleRun(a)}>
                    {running ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Play className="size-4" />
                    )}
                    Rodar agora
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => openEdit(a)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Excluir"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => setToDelete(a)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <AutomationEditor
        open={editorOpen}
        onOpenChange={setEditorOpen}
        automation={editing}
        onCreate={create}
        onUpdate={update}
      />

      <AlertDialog open={toDelete != null} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir automação?</AlertDialogTitle>
            <AlertDialogDescription>
              "{toDelete?.name}" será removida. Essa ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
