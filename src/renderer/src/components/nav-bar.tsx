import { motion } from 'motion/react'
import {
  BarChart3,
  CalendarDays,
  LayoutGrid,
  Plus,
  Repeat,
  Settings,
  StickyNote,
  Zap
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export type ViewMode = 'calendar' | 'cards' | 'activity' | 'automations' | 'recurring'

export interface NavBarProps {
  view: ViewMode
  onViewChange: (view: ViewMode) => void
  onCreate: () => void
  onOpenSettings: () => void
  onOpenNotes: () => void
}

const TABS: { id: ViewMode; label: string; icon: typeof CalendarDays }[] = [
  { id: 'cards', label: 'Cards', icon: LayoutGrid },
  { id: 'calendar', label: 'Calendário', icon: CalendarDays },
  { id: 'activity', label: 'Atividade', icon: BarChart3 },
  { id: 'automations', label: 'Automações', icon: Zap },
  { id: 'recurring', label: 'Recorrentes', icon: Repeat }
]

export function NavBar({
  view,
  onViewChange,
  onCreate,
  onOpenSettings,
  onOpenNotes
}: NavBarProps) {
  return (
    <header className="bg-background/80 supports-[backdrop-filter]:bg-background/60 sticky top-0 z-20 border-b backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
        <div className="flex items-center gap-2">
          <div className="bg-primary flex size-7 items-center justify-center rounded-md">
            <CalendarDays className="text-primary-foreground size-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight">Tarefas do Dia</span>
        </div>

        <div className="bg-muted relative ml-2 flex items-center rounded-lg p-[3px]">
          {TABS.map((tab) => {
            const active = view === tab.id
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onViewChange(tab.id)}
                className={cn(
                  'relative flex items-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium transition-colors',
                  active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active-tab"
                    className="bg-background absolute inset-0 rounded-md shadow-sm"
                    transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                  />
                )}
                <Icon className="relative z-10 size-4" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            )
          })}
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <Button size="sm" onClick={onCreate}>
            <Plus className="size-4" />
            Nova tarefa
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={onOpenNotes} aria-label="Notas rápidas">
                <StickyNote className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Notas rápidas · Ctrl+Alt+N</TooltipContent>
          </Tooltip>
          <Button variant="ghost" size="icon" onClick={onOpenSettings} aria-label="Configurações">
            <Settings className="size-4" />
          </Button>
        </div>
      </div>
    </header>
  )
}
