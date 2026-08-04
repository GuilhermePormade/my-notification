import { useState } from 'react'
import { Clock, MapPin, Monitor, Pencil, Plus, Repeat, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import type { RecurringTask } from '@shared/types'
import { useRecurring } from '@/hooks/use-recurring'
import { RecurringEditor } from '@/components/recurring-editor'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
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

export function RecurringView() {
  const { recurring, create, update, remove } = useRecurring()
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<RecurringTask | null>(null)
  const [toDelete, setToDelete] = useState<RecurringTask | null>(null)

  function openCreate() {
    setEditing(null)
    setEditorOpen(true)
  }
  function openEdit(r: RecurringTask) {
    setEditing(r)
    setEditorOpen(true)
  }

  async function confirmDelete() {
    if (!toDelete) return
    await remove(toDelete.id)
    toast.success('Recorrência removida')
    setToDelete(null)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Tarefas recorrentes</h2>
          <p className="text-muted-foreground text-sm">
            Modelos que viram tarefa automaticamente — criadas à meia-noite nos dias escolhidos.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" />
          Nova recorrente
        </Button>
      </div>

      {recurring.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 p-10 text-center">
          <span className="bg-muted text-muted-foreground grid size-12 place-items-center rounded-full">
            <Repeat className="size-6" />
          </span>
          <p className="font-medium">Nenhuma recorrência ainda</p>
          <p className="text-muted-foreground max-w-sm text-sm">
            Crie um modelo (dias + horário) e a tarefa aparece sozinha todo dia marcado, sem poluir a
            agenda com o futuro inteiro.
          </p>
          <Button variant="outline" className="mt-2" onClick={openCreate}>
            <Plus className="size-4" />
            Criar a primeira
          </Button>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {recurring.map((r) => (
            <Card key={r.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className={`truncate font-medium ${r.enabled ? '' : 'text-muted-foreground'}`}>
                    {r.title}
                  </p>
                  <p className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="flex items-center gap-1">
                      <Repeat className="size-3" />
                      {formatDays(r.days)}
                    </span>
                    {r.time && (
                      <span className="flex items-center gap-1">
                        <Clock className="size-3" />
                        {r.time}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      {r.kind === 'presential' ? (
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
                  </p>
                </div>
                <Switch
                  checked={r.enabled}
                  onCheckedChange={(v) => void update(r.id, { enabled: v })}
                  aria-label="Ativar recorrência"
                />
              </div>

              <div className="mt-auto flex items-center justify-end gap-1.5">
                {!r.enabled && (
                  <Badge variant="secondary" className="mr-auto font-normal">
                    Pausada
                  </Badge>
                )}
                <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => openEdit(r)}>
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Excluir"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => setToDelete(r)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <RecurringEditor
        open={editorOpen}
        onOpenChange={setEditorOpen}
        recurring={editing}
        onCreate={create}
        onUpdate={update}
      />

      <AlertDialog open={toDelete != null} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir recorrência?</AlertDialogTitle>
            <AlertDialogDescription>
              "{toDelete?.title}" não gerará mais tarefas. As tarefas já criadas continuam.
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
