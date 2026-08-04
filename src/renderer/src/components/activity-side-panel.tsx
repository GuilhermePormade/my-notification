import { useMemo } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, BarChart3 } from 'lucide-react'
import { formatDuration } from '@/lib/format'
import { useActivity } from '@/hooks/use-activity'
import { Card, CardContent } from '@/components/ui/card'

export interface ActivitySidePanelProps {
  onOpenActivity: () => void
}

const TOP_N = 5

export function ActivitySidePanel({ onOpenActivity }: ActivitySidePanelProps) {
  const { snapshot } = useActivity()

  const ranking = useMemo(() => {
    if (!snapshot) return []
    return Object.entries(snapshot.day.perApp)
      .map(([app, seconds]) => ({ app, seconds }))
      .sort((a, b) => b.seconds - a.seconds)
      .slice(0, TOP_N)
  }, [snapshot])

  const max = ranking.length > 0 ? ranking[0].seconds : 0
  const active = snapshot ? snapshot.tracking && !snapshot.isIdle : false

  return (
    <Card className="gap-3">
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <BarChart3 className="text-primary size-4" />
            Atividade de hoje
          </h3>
          <button
            type="button"
            onClick={onOpenActivity}
            className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs"
          >
            Ver tudo
            <ArrowRight className="size-3" />
          </button>
        </div>

        {snapshot?.tracking ? (
          <div className="flex items-center gap-2 text-sm">
            <span className="relative flex size-2">
              {active && (
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-70" />
              )}
              <span
                className={
                  active
                    ? 'relative inline-flex size-2 rounded-full bg-emerald-500'
                    : 'relative inline-flex size-2 rounded-full bg-amber-500'
                }
              />
            </span>
            <span className="truncate">
              {active ? (
                snapshot.currentApp ? (
                  <>
                    Em <span className="font-medium">{snapshot.currentApp}</span>
                  </>
                ) : (
                  'Ativo'
                )
              ) : (
                'Ocioso'
              )}
            </span>
          </div>
        ) : (
          <p className="text-muted-foreground text-xs">Monitoramento desligado.</p>
        )}

        <div className="flex gap-4 text-sm">
          <div>
            <div className="text-muted-foreground text-xs">Ativo</div>
            <div className="font-semibold tabular-nums text-emerald-500">
              {formatDuration(snapshot?.day.activeSeconds ?? 0)}
            </div>
          </div>
          <div>
            <div className="text-muted-foreground text-xs">Ocioso</div>
            <div className="text-muted-foreground font-semibold tabular-nums">
              {formatDuration(snapshot?.day.idleSeconds ?? 0)}
            </div>
          </div>
        </div>

        {ranking.length > 0 && (
          <ul className="flex flex-col gap-2 pt-1">
            {ranking.map((item, index) => {
              const pct = max > 0 ? (item.seconds / max) * 100 : 0
              return (
                <li key={item.app} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate">{item.app}</span>
                    <span className="text-muted-foreground shrink-0 tabular-nums">
                      {formatDuration(item.seconds)}
                    </span>
                  </div>
                  <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                    <motion.div
                      className="bg-primary h-full rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.4, ease: 'easeOut', delay: index * 0.03 }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
