import { useCallback, useEffect, useState } from 'react'
import type {
  Automation,
  AutomationRunResult,
  AutomationUpdateInput,
  NewAutomationInput
} from '@shared/types'
import { api } from '@/lib/api'

export function useAutomations() {
  const [automations, setAutomations] = useState<Automation[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setAutomations(await api.automations.list())
  }, [])

  useEffect(() => {
    let active = true
    api.automations.list().then((list) => {
      if (active) {
        setAutomations(list)
        setLoading(false)
      }
    })
    const unsubscribe = api.onAutomationsChanged(() => void refresh())
    return () => {
      active = false
      unsubscribe()
    }
  }, [refresh])

  const create = useCallback(
    async (input: NewAutomationInput) => {
      const automation = await api.automations.create(input)
      await refresh()
      return automation
    },
    [refresh]
  )

  const update = useCallback(
    async (id: string, patch: AutomationUpdateInput) => {
      const automation = await api.automations.update(id, patch)
      await refresh()
      return automation
    },
    [refresh]
  )

  const remove = useCallback(
    async (id: string) => {
      await api.automations.remove(id)
      await refresh()
    },
    [refresh]
  )

  const run = useCallback(
    async (id: string): Promise<AutomationRunResult> => {
      const result = await api.automations.run(id)
      await refresh()
      return result
    },
    [refresh]
  )

  return { automations, loading, create, update, remove, run }
}
