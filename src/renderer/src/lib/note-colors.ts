import type { NoteColor } from '@shared/types'

/** Card background + border per note color (subtle tints that read in dark & light). */
export const NOTE_COLOR_CLASSES: Record<NoteColor, string> = {
  default: 'bg-card border-border',
  amber: 'bg-amber-500/15 border-amber-500/30',
  green: 'bg-emerald-500/15 border-emerald-500/30',
  blue: 'bg-sky-500/15 border-sky-500/30',
  pink: 'bg-pink-500/15 border-pink-500/30',
  purple: 'bg-violet-500/15 border-violet-500/30'
}

/** Solid swatch used in the color picker. */
export const NOTE_COLOR_SWATCH: Record<NoteColor, string> = {
  default: 'bg-muted-foreground/40',
  amber: 'bg-amber-500',
  green: 'bg-emerald-500',
  blue: 'bg-sky-500',
  pink: 'bg-pink-500',
  purple: 'bg-violet-500'
}
