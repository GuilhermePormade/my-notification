import { useCallback, useEffect, useState } from 'react'
import type { NewNoteInput, Note, NoteUpdateInput } from '@shared/types'
import { api } from '@/lib/api'

export function useNotes() {
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const value = await api.notes.list()
    setNotes(value)
  }, [])

  useEffect(() => {
    let active = true
    api.notes.list().then((value) => {
      if (active) {
        setNotes(value)
        setLoading(false)
      }
    })
    const unsubscribe = api.onNotesChanged(() => void refresh())
    return () => {
      active = false
      unsubscribe()
    }
  }, [refresh])

  // Mutations re-read from the source of truth (mirrors useTasks): the change
  // broadcast also triggers a refresh, so we never optimistically add — that
  // would double-count against the broadcast-driven refresh.
  const createNote = useCallback(
    async (input: NewNoteInput) => {
      const note = await api.notes.create(input)
      await refresh()
      return note
    },
    [refresh]
  )

  const updateNote = useCallback(
    async (id: string, patch: NoteUpdateInput) => {
      const note = await api.notes.update(id, patch)
      await refresh()
      return note
    },
    [refresh]
  )

  const removeNote = useCallback(
    async (id: string) => {
      await api.notes.remove(id)
      await refresh()
    },
    [refresh]
  )

  return { notes, loading, createNote, updateNote, removeNote }
}
