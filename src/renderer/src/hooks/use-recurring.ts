import { useCallback, useEffect, useState } from 'react'
import type { NewRecurringInput, RecurringTask, RecurringUpdateInput } from '@shared/types'
import { api } from '@/lib/api'

export function useRecurring() {
  const [recurring, setRecurring] = useState<RecurringTask[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setRecurring(await api.recurring.list())
  }, [])

  useEffect(() => {
    let active = true
    api.recurring.list().then((list) => {
      if (active) {
        setRecurring(list)
        setLoading(false)
      }
    })
    const unsubscribe = api.onRecurringChanged(() => void refresh())
    return () => {
      active = false
      unsubscribe()
    }
  }, [refresh])

  const create = useCallback(
    async (input: NewRecurringInput) => {
      const item = await api.recurring.create(input)
      await refresh()
      return item
    },
    [refresh]
  )

  const update = useCallback(
    async (id: string, patch: RecurringUpdateInput) => {
      const item = await api.recurring.update(id, patch)
      await refresh()
      return item
    },
    [refresh]
  )

  const remove = useCallback(
    async (id: string) => {
      await api.recurring.remove(id)
      await refresh()
    },
    [refresh]
  )

  return { recurring, loading, create, update, remove }
}
