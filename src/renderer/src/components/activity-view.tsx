import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Activity, BarChart3, Clock, MonitorPause, Zap } from 'lucide-react'
import { formatActivityDate, formatDuration, todayKey } from '@/lib/format'
import { useActivity } from '@/hooks/use-activity'
import { useSettings } from '@/hooks/use-settings'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { WeeklyUsageChart } from '@/components/weekly-usage-chart'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

export interface ActivityViewProps {
  onOpenSettings: () => void
}

function windowSeconds(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  return Math.max(0, (eh * 60 + em - (sh * 60 + sm)) * 60)
}

export function ActivityView({ onOpenSettings }: ActivityViewProps) {
  const [selectedDate, setSelectedDate] = useState<string | undefined>(undefined)
  const { snapshot } = useActivity(selectedDate)
  const { settings } = useSettings()

  const ranking = useMemo(() => {
    if (!snapshot) return []
    return Object.entries(snapshot.day.perApp)
      .map(([app, seconds]) => ({ app, seconds }))
      .sort((a, b) => b.seconds - a.seconds)
  }, [snapshot])

  if (!snapshot) {
    return (
      <div className="text-muted-foreground flex h-64 items-center justify-center text-sm">
        Carregando atividade…
      </div>
    )
  }

  const { day, tracking, currentApp, isIdle, currentIdleSeconds } = snapshot
  const viewingToday = !selectedDate || selectedDate === todayKey()
  const maxSeconds = ranking.length > 0 ? ranking[0].seconds : 0
  const dates = snapshot.availableDates.length > 0 ? snapshot.availableDates : [todayKey()]

  const productiveSeconds = day.productiveSeconds ?? 0
  const viewedDow = new Date(`${selectedDate ?? todayKey()}T00:00:00`).getDay()
  const dayWindows = settings.productiveWindows.filter((w) =>
    Array.isArray(w.days) ? w.days.includes(viewedDow) : true
  )
  const plannedSeconds = dayWindows.reduce((sum, w) => sum + windowSeconds(w.start, w.end), 0)
  const productivePct =
    plannedSeconds > 0 ? Math.min(100, Math.round((productiveSeconds / plannedSeconds) * 100)) : 0

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <BarChart3 className="text-primary size-5" />
            Atividade
          </h2>
          <p className="text-muted-foreground text-sm">Tempo por aplicativo em foco</p>
        </div>

        <Select value={selectedDate ?? todayKey()} onValueChange={(v) => setSelectedDate(v)}>
          <SelectTrigger size="sm" className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {dates.map((d) => (
              <SelectItem key={d} value={d}>
                {formatActivityDate(d)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {viewingToday && <LiveStatus tracking={tracking} isIdle={isIdle} currentApp={currentApp} idleSeconds={currentIdleSeconds} onOpenSettings={onOpenSettings} />}

      <div className="grid grid-cols-2 gap-4">
        <SummaryTile
          icon={<Zap className="size-4" />}
          label="Tempo ativo"
          value={formatDuration(day.activeSeconds)}
          accent="text-emerald-500"
        />
        <SummaryTile
          icon={<MonitorPause className="size-4" />}
          label="Tempo ocioso"
          value={formatDuration(day.idleSeconds)}
          accent="text-muted-foreground"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Produtividade na agenda</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-2xl font-semibold tabular-nums">
              {formatDuration(productiveSeconds)}
            </span>
            <span className="text-muted-foreground text-sm">
              de {formatDuration(plannedSeconds)} planejadas · {productivePct}%
            </span>
          </div>
          <div className="bg-muted h-2 overflow-hidden rounded-full">
            <motion.div
              className="bg-primary h-full rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${productivePct}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          </div>
          {settings.productiveWindows.length === 0 ? (
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-primary self-start text-xs font-medium hover:underline"
            >
              Defina seu horário produtivo nas Configurações
            </button>
          ) : dayWindows.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {dayWindows.map((w, i) => (
                <Badge key={`${w.start}-${w.end}-${i}`} variant="outline" className="font-normal">
                  {w.start}–{w.end}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-xs">Sem faixa produtiva neste dia.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Uso semanal por aplicativo</CardTitle>
        </CardHeader>
        <CardContent>
          <WeeklyUsageChart />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ranking de aplicativos</CardTitle>
        </CardHeader>
        <CardContent>
          {ranking.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              Nenhuma atividade registrada {viewingToday ? 'ainda hoje' : 'neste dia'}.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              <AnimatePresence initial={false}>
                {ranking.map((item, index) => {
                  const pct = maxSeconds > 0 ? (item.seconds / maxSeconds) * 100 : 0
                  const share = day.activeSeconds > 0 ? (item.seconds / day.activeSeconds) * 100 : 0
                  return (
                    <motion.li
                      key={item.app}
                      layout
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18, delay: index * 0.02 }}
                      className="flex flex-col gap-1"
                    >
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="truncate font-medium">{item.app}</span>
                        <span className="text-muted-foreground shrink-0 tabular-nums">
                          {formatDuration(item.seconds)}
                          <span className="ml-1.5 opacity-60">{Math.round(share)}%</span>
                        </span>
                      </div>
                      <div className="bg-muted h-2 overflow-hidden rounded-full">
                        <motion.div
                          className="bg-primary h-full rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.5, ease: 'easeOut', delay: index * 0.03 }}
                        />
                      </div>
                    </motion.li>
                  )
                })}
              </AnimatePresence>
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

interface LiveStatusProps {
  tracking: boolean
  isIdle: boolean
  currentApp: string | null
  idleSeconds: number
  onOpenSettings: () => void
}

function LiveStatus({ tracking, isIdle, currentApp, idleSeconds, onOpenSettings }: LiveStatusProps) {
  if (!tracking) {
    return (
      <Card>
        <CardContent className="flex items-center justify-between gap-3 py-1">
          <div className="flex items-center gap-2 text-sm">
            <MonitorPause className="text-muted-foreground size-4" />
            <span className="text-muted-foreground">Monitoramento desligado.</span>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-primary text-sm font-medium hover:underline"
          >
            Ativar nas Configurações
          </button>
        </CardContent>
      </Card>
    )
  }

  const active = !isIdle
  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-3 py-1">
        <div className="flex items-center gap-2.5">
          <span className="relative flex size-2.5">
            {active && (
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-70" />
            )}
            <span
              className={
                active
                  ? 'relative inline-flex size-2.5 rounded-full bg-emerald-500'
                  : 'relative inline-flex size-2.5 rounded-full bg-amber-500'
              }
            />
          </span>
          <div className="text-sm">
            {active ? (
              <span className="font-medium">
                {currentApp ? (
                  <>
                    Trabalhando em <span className="text-primary">{currentApp}</span>
                  </>
                ) : (
                  'Ativo'
                )}
              </span>
            ) : (
              <span className="text-muted-foreground">
                Ocioso — parado há {formatDuration(idleSeconds)}
              </span>
            )}
          </div>
        </div>
        <Badge variant={active ? 'default' : 'secondary'} className="gap-1">
          {active ? <Activity className="size-3" /> : <Clock className="size-3" />}
          {active ? 'Ativo' : 'Ocioso'}
        </Badge>
      </CardContent>
    </Card>
  )
}

interface SummaryTileProps {
  icon: React.ReactNode
  label: string
  value: string
  accent: string
}

function SummaryTile({ icon, label, value, accent }: SummaryTileProps) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-1 py-1">
        <div className={`flex items-center gap-1.5 text-sm ${accent}`}>
          {icon}
          <span className="text-muted-foreground">{label}</span>
        </div>
        <span className="text-2xl font-semibold tabular-nums">{value}</span>
      </CardContent>
    </Card>
  )
}
