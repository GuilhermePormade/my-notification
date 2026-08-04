import { useState } from 'react'
import { KeyRound, Lock, LockOpen, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useVault } from '@/hooks/use-vault'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

export function VaultSection() {
  const { status, setup, unlock, lock, setSecret, removeSecret } = useVault()

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [secretKey, setSecretKey] = useState('')
  const [secretValue, setSecretValue] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<unknown>, okMsg?: string) {
    setBusy(true)
    try {
      await fn()
      if (okMsg) toast.success(okMsg)
    } catch (err) {
      toast.error(errText(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleSetup() {
    if (password.length < 4) return toast.error('A senha-mestra precisa ter ao menos 4 caracteres.')
    if (password !== confirm) return toast.error('As senhas não conferem.')
    await run(() => setup(password), 'Cofre criado e desbloqueado')
    setPassword('')
    setConfirm('')
  }

  async function handleUnlock() {
    await run(() => unlock(password))
    setPassword('')
  }

  async function handleAddSecret() {
    if (!secretKey.trim()) return toast.error('Informe o nome do segredo.')
    await run(() => setSecret(secretKey.trim(), secretValue), 'Segredo salvo')
    setSecretKey('')
    setSecretValue('')
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
          <ShieldCheck className="size-4" />
          Cofre de credenciais
        </h3>
        <p className="text-muted-foreground text-xs">
          Guarda segredos cifrados (AES-256) com uma senha-mestra. Use-os nas automações como{' '}
          <code className="text-[11px]">{'{{cofre.NOME}}'}</code>.
        </p>
      </div>

      {!status.initialized && (
        <div className="flex flex-col gap-2">
          <Label>Criar senha-mestra</Label>
          <Input
            type="password"
            placeholder="Senha-mestra (pode ser a mesma do Windows)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Input
            type="password"
            placeholder="Confirme a senha"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <Button type="button" disabled={busy} onClick={() => void handleSetup()}>
            <ShieldCheck className="size-4" />
            Criar cofre
          </Button>
        </div>
      )}

      {status.initialized && !status.unlocked && (
        <div className="flex flex-col gap-2">
          <Label>Desbloquear cofre</Label>
          <div className="flex gap-2">
            <Input
              type="password"
              placeholder="Senha-mestra"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleUnlock()}
            />
            <Button type="button" disabled={busy} onClick={() => void handleUnlock()}>
              <LockOpen className="size-4" />
              Abrir
            </Button>
          </div>
        </div>
      )}

      {status.initialized && status.unlocked && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
              <LockOpen className="size-3.5" />
              Desbloqueado
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={() => void run(() => lock())}>
              <Lock className="size-3.5" />
              Bloquear
            </Button>
          </div>

          <div className="flex flex-col gap-1.5">
            {status.keys.length === 0 && (
              <p className="text-muted-foreground text-xs">Nenhum segredo guardado ainda.</p>
            )}
            {status.keys.map((key) => (
              <div
                key={key}
                className="bg-muted/40 flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5"
              >
                <span className="flex items-center gap-1.5 font-mono text-xs">
                  <KeyRound className="text-muted-foreground size-3.5" />
                  {key}
                </span>
                <button
                  type="button"
                  aria-label={`Remover ${key}`}
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => void run(() => removeSecret(key), 'Segredo removido')}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2 border-t pt-3">
            <Label>Adicionar segredo</Label>
            <Input
              placeholder="Nome (ex.: N8N_TOKEN)"
              value={secretKey}
              onChange={(e) => setSecretKey(e.target.value)}
            />
            <Input
              type="password"
              placeholder="Valor"
              value={secretValue}
              onChange={(e) => setSecretValue(e.target.value)}
            />
            <Button type="button" variant="secondary" disabled={busy} onClick={() => void handleAddSecret()}>
              <Plus className="size-4" />
              Salvar segredo
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
