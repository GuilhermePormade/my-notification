import { useEffect, useRef, useState } from 'react'
import { Coffee } from 'lucide-react'
import { api } from '@/lib/api'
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
import { Button } from '@/components/ui/button'

const SNOOZE_MINUTES = 5

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function BreakDialog() {
  const [open, setOpen] = useState(false)
  const [total, setTotal] = useState(0)
  const [remaining, setRemaining] = useState(0)
  const doneRef = useRef(false)

  useEffect(() => {
    return api.break.onPrompt(({ restMinutes }) => {
      const secs = Math.max(1, Math.round(restMinutes * 60))
      doneRef.current = false
      setTotal(secs)
      setRemaining(secs)
      setOpen(true)
    })
  }, [])

  useEffect(() => {
    if (!open) return
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval)
          if (!doneRef.current) {
            doneRef.current = true
            void api.break.done()
          }
          setOpen(false)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [open])

  function finishNow() {
    doneRef.current = true
    void api.break.done()
    setOpen(false)
  }

  function snooze() {
    doneRef.current = true
    void api.break.snooze(SNOOZE_MINUTES)
    setOpen(false)
  }

  function skip() {
    doneRef.current = true
    void api.break.skip()
    setOpen(false)
  }

  const progress = total > 0 ? ((total - remaining) / total) * 100 : 0

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent
        onEscapeKeyDown={(e) => e.preventDefault()}
        className="sm:max-w-md"
      >
        <AlertDialogHeader>
          <div className="bg-primary/10 text-primary mx-auto mb-1 grid size-12 place-items-center rounded-full">
            <Coffee className="size-6" />
          </div>
          <AlertDialogTitle className="text-center">Hora de descansar!</AlertDialogTitle>
          <AlertDialogDescription className="text-center">
            Você trabalhou por um bom tempo. Levante, alongue e descanse os olhos.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex flex-col items-center gap-3 py-2">
          <span className="text-5xl font-semibold tabular-nums tracking-tight">
            {formatClock(remaining)}
          </span>
          <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
            <div
              className="bg-primary h-full rounded-full transition-[width] duration-1000 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <AlertDialogFooter className="sm:justify-center">
          <AlertDialogCancel onClick={skip}>Pular</AlertDialogCancel>
          <Button variant="secondary" onClick={snooze}>
            Adiar {SNOOZE_MINUTES} min
          </Button>
          <AlertDialogAction onClick={finishNow}>Pronto, descansei</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
