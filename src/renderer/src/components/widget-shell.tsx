import type { CSSProperties, ReactNode } from 'react'
import { X } from 'lucide-react'
import { api } from '@/lib/api'

const DRAG: CSSProperties = { WebkitAppRegion: 'drag' } as CSSProperties
const NO_DRAG: CSSProperties = { WebkitAppRegion: 'no-drag' } as CSSProperties

/** Frame for a board widget: draggable title bar + close, scrollable body. */
export function WidgetShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="bg-background text-foreground flex h-screen flex-col overflow-hidden">
      <header
        style={DRAG}
        className="flex h-9 shrink-0 cursor-grab items-center justify-between border-b px-2.5"
      >
        <span className="text-xs font-medium">{title}</span>
        <button
          type="button"
          style={NO_DRAG}
          onClick={() => void api.board.hideSelf()}
          className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-6 place-items-center rounded"
          aria-label="Fechar"
        >
          <X className="size-4" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </div>
  )
}
