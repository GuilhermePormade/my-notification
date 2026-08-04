import { useEffect, useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type { ActivityDay } from '@shared/types'
import { formatDuration } from '@/lib/format'
import { api } from '@/lib/api'

const TOP_APPS = 5
const OTHER_LABEL = 'Outros'
const SERIES_VARS = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5']

// Chart geometry in viewBox units (scales responsively).
const W = 700
const H = 240
const PAD_TOP = 12
const PAD_BOTTOM = 28
const GAP = 2

interface Segment {
  app: string
  seconds: number
  color: string
}

export function WeeklyUsageChart() {
  const [week, setWeek] = useState<ActivityDay[] | null>(null)
  const [hover, setHover] = useState<{ day: string; app: string; seconds: number } | null>(null)

  useEffect(() => {
    let active = true
    const load = () => api.activity.getWeek(7).then((w) => active && setWeek(w))
    void load()
    const unsubscribe = api.onActivityChanged(() => void load())
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const { colorOf, topApps, hasOther } = useMemo(() => {
    const totals = new Map<string, number>()
    ;(week ?? []).forEach((d) =>
      Object.entries(d.perApp).forEach(([app, s]) => totals.set(app, (totals.get(app) ?? 0) + s))
    )
    const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1])
    const top = sorted.slice(0, TOP_APPS).map(([app]) => app)
    const other = sorted.length > TOP_APPS
    const map = new Map<string, string>()
    top.forEach((app, i) => map.set(app, `var(${SERIES_VARS[i]})`))
    return {
      topApps: top,
      hasOther: other,
      colorOf: (app: string) => map.get(app) ?? 'var(--chart-other)'
    }
  }, [week])

  const maxTotal = useMemo(() => {
    if (!week) return 0
    return Math.max(1, ...week.map((d) => d.activeSeconds))
  }, [week])

  if (!week) {
    return <div className="text-muted-foreground py-8 text-center text-sm">Carregando…</div>
  }

  const totalWeek = week.reduce((s, d) => s + d.activeSeconds, 0)
  if (totalWeek === 0) {
    return (
      <p className="text-muted-foreground py-8 text-center text-sm">
        Sem dados de uso ainda. Conforme você usa o computador, os dias vão aparecer aqui.
      </p>
    )
  }

  const plotHeight = H - PAD_TOP - PAD_BOTTOM
  const slot = W / week.length
  const barWidth = Math.min(56, slot * 0.6)

  return (
    <div className="relative">
      <div className="text-muted-foreground mb-2 flex h-5 items-center justify-end text-xs">
        {hover && (
          <span className="tabular-nums">
            <span className="text-foreground font-medium">{hover.app}</span> ·{' '}
            {formatDuration(hover.seconds)} ·{' '}
            {format(parseISO(hover.day), "EEE d/MM", { locale: ptBR })}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-56 w-full"
        preserveAspectRatio="none"
        role="img"
        aria-label="Uso por aplicativo nos últimos 7 dias"
      >
        {week.map((day, dayIndex) => {
          const cx = slot * dayIndex + slot / 2
          const x = cx - barWidth / 2

          const segments: Segment[] = topApps
            .map((app) => ({ app, seconds: day.perApp[app] ?? 0, color: colorOf(app) }))
            .filter((s) => s.seconds > 0)

          if (hasOther) {
            const otherSeconds =
              day.activeSeconds - topApps.reduce((s, app) => s + (day.perApp[app] ?? 0), 0)
            if (otherSeconds > 0.5) {
              segments.push({ app: OTHER_LABEL, seconds: otherSeconds, color: 'var(--chart-other)' })
            }
          }

          let cursorY = H - PAD_BOTTOM
          return (
            <g key={day.date}>
              {segments.map((seg) => {
                const h = (seg.seconds / maxTotal) * plotHeight
                const segH = Math.max(0, h - GAP)
                cursorY -= h
                const y = cursorY + GAP
                return (
                  <rect
                    key={seg.app}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={segH}
                    rx={3}
                    style={{ fill: seg.color }}
                    className="cursor-pointer transition-opacity hover:opacity-80"
                    onMouseEnter={() =>
                      setHover({ day: day.date, app: seg.app, seconds: seg.seconds })
                    }
                    onMouseLeave={() => setHover(null)}
                  >
                    <title>{`${seg.app}: ${formatDuration(seg.seconds)}`}</title>
                  </rect>
                )
              })}
              <text
                x={cx}
                y={H - 8}
                textAnchor="middle"
                className="fill-muted-foreground"
                style={{ fontSize: 11 }}
              >
                {format(parseISO(day.date), 'EEE', { locale: ptBR })}
              </text>
            </g>
          )
        })}
      </svg>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
        {topApps.map((app) => (
          <LegendItem key={app} label={app} color={colorOf(app)} />
        ))}
        {hasOther && <LegendItem label={OTHER_LABEL} color="var(--chart-other)" />}
      </div>
    </div>
  )
}

function LegendItem({ label, color }: { label: string; color: string }) {
  return (
    <div className="flex items-center gap-1.5 text-xs">
      <span className="size-2.5 rounded-[3px]" style={{ backgroundColor: color }} />
      <span className="text-muted-foreground">{label}</span>
    </div>
  )
}
