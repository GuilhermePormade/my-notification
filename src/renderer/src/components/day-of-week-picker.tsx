import { cn } from '@/lib/utils'

// value/label indexed by Date.getDay() (0 = domingo). Displayed Monday-first.
const DAYS: { value: number; label: string; full: string }[] = [
  { value: 0, label: 'D', full: 'Domingo' },
  { value: 1, label: 'S', full: 'Segunda' },
  { value: 2, label: 'T', full: 'Terça' },
  { value: 3, label: 'Q', full: 'Quarta' },
  { value: 4, label: 'Q', full: 'Quinta' },
  { value: 5, label: 'S', full: 'Sexta' },
  { value: 6, label: 'S', full: 'Sábado' }
]
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0]

export interface DayOfWeekPickerProps {
  value: number[]
  onChange: (days: number[]) => void
  className?: string
}

export function DayOfWeekPicker({ value, onChange, className }: DayOfWeekPickerProps) {
  function toggle(day: number): void {
    const next = value.includes(day)
      ? value.filter((d) => d !== day)
      : [...value, day].sort((a, b) => a - b)
    onChange(next)
  }

  return (
    <div className={cn('flex flex-wrap gap-1', className)}>
      {DISPLAY_ORDER.map((day) => {
        const info = DAYS[day]
        const active = value.includes(day)
        return (
          <button
            key={day}
            type="button"
            title={info.full}
            aria-pressed={active}
            aria-label={info.full}
            onClick={() => toggle(day)}
            className={cn(
              'grid size-7 place-items-center rounded-md border text-xs font-medium transition-colors',
              active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent border-transparent'
            )}
          >
            {info.label}
          </button>
        )
      })}
    </div>
  )
}
