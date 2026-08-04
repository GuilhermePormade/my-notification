import { useCallback, useEffect, useState } from 'react'
import type { ActivitySnapshot } from '@shared/types'
import { api } from '@/lib/api'

/**
 * Reads the activity snapshot for a given day (defaults to today). Refreshes on
 * every main-process 'activity:changed' broadcast, plus a slow poll so the live
 * "idle for X" reading stays fresh even between broadcasts (and in the browser
 * mock, which has no ticker).
 */
export function useActivity(date?: string) {
  const [snapshot, setSnapshot] = useState<ActivitySnapshot | null>(null)

  const refresh = useCallback(async () => {
    const value = await api.activity.get(date)
    setSnapshot(value)
  }, [date])

  useEffect(() => {
    void refresh()
    const unsubscribe = api.onActivityChanged(() => void refresh())
    const interval = setInterval(() => void refresh(), 5000)
    return () => {
      unsubscribe()
      clearInterval(interval)
    }
  }, [refresh])

  return { snapshot, refresh }
}
