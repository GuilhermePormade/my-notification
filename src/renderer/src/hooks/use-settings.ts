import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_SETTINGS, type Settings, type SettingsUpdateInput } from '@shared/types'
import { api } from '@/lib/api'

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const value = await api.settings.get()
    setSettings(value)
  }, [])

  useEffect(() => {
    let active = true
    api.settings.get().then((value) => {
      if (active) {
        setSettings(value)
        setLoading(false)
      }
    })
    const unsubscribe = api.onSettingsChanged(() => {
      void refresh()
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [refresh])

  const updateSettings = useCallback(
    async (patch: SettingsUpdateInput) => {
      const value = await api.settings.update(patch)
      setSettings(value)
      return value
    },
    []
  )

  return { settings, loading, updateSettings }
}
