import { useCallback, useEffect, useState } from 'react'
import type { VaultStatus } from '@shared/types'
import { api } from '@/lib/api'

const EMPTY: VaultStatus = { initialized: false, unlocked: false, keys: [] }

export function useVault() {
  const [status, setStatus] = useState<VaultStatus>(EMPTY)

  const refresh = useCallback(async () => {
    setStatus(await api.vault.status())
  }, [])

  useEffect(() => {
    let active = true
    api.vault.status().then((s) => {
      if (active) setStatus(s)
    })
    const unsubscribe = api.onVaultChanged(() => void refresh())
    return () => {
      active = false
      unsubscribe()
    }
  }, [refresh])

  const setup = useCallback(async (password: string) => setStatus(await api.vault.setup(password)), [])
  const unlock = useCallback(async (password: string) => setStatus(await api.vault.unlock(password)), [])
  const lock = useCallback(async () => setStatus(await api.vault.lock()), [])
  const setSecret = useCallback(
    async (key: string, value: string) => setStatus(await api.vault.setSecret(key, value)),
    []
  )
  const removeSecret = useCallback(async (key: string) => setStatus(await api.vault.removeSecret(key)), [])

  return { status, setup, unlock, lock, setSecret, removeSecret }
}
