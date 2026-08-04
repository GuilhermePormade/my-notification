import { format, isToday, isYesterday, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'

/** 45 → "45s", 130 → "2min", 8160 → "2h 16min". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.round(totalSeconds)
  if (s < 60) return `${s}s`
  const minutes = Math.floor(s / 60)
  if (minutes < 60) return `${minutes}min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}min`
}

/** "YYYY-MM-DD" → "Hoje" / "Ontem" / "21 de jul." */
export function formatActivityDate(dateKey: string): string {
  const date = parseISO(dateKey)
  if (isToday(date)) return 'Hoje'
  if (isYesterday(date)) return 'Ontem'
  return format(date, "d 'de' MMM", { locale: ptBR })
}

export function todayKey(): string {
  return format(new Date(), 'yyyy-MM-dd')
}
