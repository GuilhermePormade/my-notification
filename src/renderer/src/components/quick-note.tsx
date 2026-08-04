import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Check, Plus, StickyNote, Tag, Trash2, X } from 'lucide-react'
import { NOTE_COLORS, type Note, type NoteColor } from '@shared/types'
import { cn } from '@/lib/utils'
import { NOTE_COLOR_CLASSES, NOTE_COLOR_SWATCH } from '@/lib/note-colors'
import { useNotes } from '@/hooks/use-notes'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

const DRAG: CSSProperties = { WebkitAppRegion: 'drag' } as CSSProperties
const NO_DRAG: CSSProperties = { WebkitAppRegion: 'no-drag' } as CSSProperties
// Masonry via CSS multi-columns: reflows into more columns as the window widens.
const MASONRY: CSSProperties = { columnWidth: '220px', columnGap: '8px' }

/** "trabalho  Pessoal urgente" -> ["trabalho","pessoal","urgente"] (deduped). */
function parseCategories(input: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const word of input.split(/\s+/)) {
    const value = word.trim().toLowerCase()
    if (value && !seen.has(value)) {
      seen.add(value)
      out.push(value)
    }
  }
  return out
}

export function QuickNote() {
  const { notes, createNote, updateNote, removeNote } = useNotes()
  const [draft, setDraft] = useState('')
  const [draftColor, setDraftColor] = useState<NoteColor>('default')
  const [draftCategories, setDraftCategories] = useState('')
  const [filter, setFilter] = useState<string | null>(null)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') void api.quickNote.hide()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const allCategories = useMemo(() => {
    const set = new Set<string>()
    notes.forEach((n) => (n.categories ?? []).forEach((c) => set.add(c)))
    return [...set].sort()
  }, [notes])

  // A filter that no longer exists (last note with it deleted) falls back to all.
  useEffect(() => {
    if (filter && !allCategories.includes(filter)) setFilter(null)
  }, [filter, allCategories])

  const visibleNotes = useMemo(
    () => (filter ? notes.filter((n) => (n.categories ?? []).includes(filter)) : notes),
    [notes, filter]
  )

  async function addNote() {
    const content = draft.trim()
    if (!content) return
    await createNote({ content, color: draftColor, categories: parseCategories(draftCategories) })
    setDraft('')
    setDraftColor('default')
    setDraftCategories('')
  }

  return (
    <div className="bg-background text-foreground flex h-screen flex-col">
      <header
        style={DRAG}
        className="flex h-10 shrink-0 items-center justify-between border-b px-3"
      >
        <div className="flex items-center gap-2 text-sm font-medium">
          <StickyNote className="text-primary size-4" />
          Notas rápidas
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-[11px]">Esc fecha</span>
          <button
            type="button"
            style={NO_DRAG}
            onClick={() => void api.quickNote.hide()}
            className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-6 place-items-center rounded"
            aria-label="Fechar"
          >
            <X className="size-4" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">
        <div className="bg-card rounded-lg border p-2.5">
          <Textarea
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault()
                void addNote()
              }
            }}
            placeholder="Escreva uma nota…  (Ctrl+Enter para adicionar)"
            className="min-h-16 resize-none border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
          />
          <div className="mt-2 flex items-center gap-2">
            <Tag className="text-muted-foreground size-3.5 shrink-0" />
            <input
              value={draftCategories}
              onChange={(e) => setDraftCategories(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void addNote()
                }
              }}
              placeholder="categorias separadas por espaço"
              className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-xs outline-none"
            />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <ColorPicker value={draftColor} onChange={setDraftColor} />
            <Button size="sm" onClick={() => void addNote()} disabled={!draft.trim()}>
              <Plus className="size-4" />
              Adicionar
            </Button>
          </div>
        </div>

        {allCategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <FilterChip label="Todas" active={filter === null} onClick={() => setFilter(null)} />
            {allCategories.map((cat) => (
              <FilterChip
                key={cat}
                label={cat}
                active={filter === cat}
                onClick={() => setFilter(cat)}
              />
            ))}
          </div>
        )}

        {visibleNotes.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">
            {notes.length === 0
              ? 'Nenhuma nota ainda. Escreva a primeira acima.'
              : 'Nenhuma nota nesta categoria.'}
          </p>
        ) : (
          <div style={MASONRY}>
            {visibleNotes.map((note) => (
              <div key={note.id} className="mb-2 break-inside-avoid">
                <NoteCard note={note} onUpdate={updateNote} onRemove={removeNote} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

interface NoteCardProps {
  note: Note
  onUpdate: (id: string, patch: { content?: string; color?: NoteColor; categories?: string[] }) => Promise<unknown>
  onRemove: (id: string) => Promise<unknown>
}

function NoteCard({ note, onUpdate, onRemove }: NoteCardProps) {
  const categories = note.categories ?? []
  const [value, setValue] = useState(note.content)
  const [catText, setCatText] = useState(categories.join(' '))

  useEffect(() => {
    setValue(note.content)
  }, [note.content])
  useEffect(() => {
    setCatText((note.categories ?? []).join(' '))
  }, [note.categories])

  function saveContent() {
    if (value !== note.content) void onUpdate(note.id, { content: value })
  }

  function saveCategories() {
    const parsed = parseCategories(catText)
    if (parsed.join(' ') !== categories.join(' ')) {
      void onUpdate(note.id, { categories: parsed })
    }
  }

  return (
    <div
      className={cn(
        'group animate-in fade-in-0 rounded-lg border p-2.5 duration-200',
        NOTE_COLOR_CLASSES[note.color]
      )}
    >
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={saveContent}
        className="min-h-10 resize-none border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0"
      />

      {/* Read-only category chips — hidden while hovering/editing to reveal controls. */}
      {categories.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1 group-hover:hidden group-focus-within:hidden">
          {categories.map((cat) => (
            <span
              key={cat}
              className="bg-background/60 text-muted-foreground rounded px-1.5 py-0.5 text-[10px]"
            >
              {cat}
            </span>
          ))}
        </div>
      )}

      {/* Controls — only visible on hover or while editing the card. */}
      <div className="mt-2 hidden flex-col gap-2 group-hover:flex group-focus-within:flex">
        <div className="flex items-center gap-1.5">
          <Tag className="text-muted-foreground size-3 shrink-0" />
          <input
            value={catText}
            onChange={(e) => setCatText(e.target.value)}
            onBlur={saveCategories}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
            }}
            placeholder="categorias (espaço)"
            className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[11px] outline-none"
          />
        </div>
        <div className="flex items-center justify-between">
          <ColorPicker value={note.color} onChange={(c) => void onUpdate(note.id, { color: c })} />
          <button
            type="button"
            onClick={() => void onRemove(note.id)}
            className="text-muted-foreground hover:text-destructive grid size-6 place-items-center rounded"
            aria-label="Excluir nota"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

function FilterChip({
  label,
  active,
  onClick
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-full border px-2.5 py-0.5 text-xs transition-colors',
        active
          ? 'bg-primary text-primary-foreground border-primary'
          : 'text-muted-foreground hover:bg-accent hover:text-foreground border-transparent'
      )}
    >
      {label}
    </button>
  )
}

interface ColorPickerProps {
  value: NoteColor
  onChange: (color: NoteColor) => void
}

function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <div className="flex items-center gap-1">
      {NOTE_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          onClick={() => onChange(color)}
          aria-label={`Cor ${color}`}
          className={cn(
            'grid size-4 place-items-center rounded-full ring-offset-1 transition-transform hover:scale-110',
            NOTE_COLOR_SWATCH[color],
            value === color && 'ring-ring ring-2'
          )}
        >
          {value === color && <Check className="size-2.5 text-white" />}
        </button>
      ))}
    </div>
  )
}
