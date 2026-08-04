import { Monitor, Moon, Sun } from 'lucide-react'
import type { ThemeChoice } from '@shared/types'
import { api } from '@/lib/api'
import { useSettings } from '@/hooks/use-settings'
import { WidgetShell } from '@/components/widget-shell'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'

const THEMES: { value: ThemeChoice; label: string; icon: typeof Monitor }[] = [
  { value: 'system', label: 'Sistema', icon: Monitor },
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon }
]

export function DockSettings() {
  const { settings, updateSettings } = useSettings()

  return (
    <WidgetShell title="Configurações">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label className="text-xs">Tema</Label>
          <div className="grid grid-cols-3 gap-1.5">
            {THEMES.map((opt) => {
              const Icon = opt.icon
              return (
                <Button
                  key={opt.value}
                  type="button"
                  size="sm"
                  variant={settings.theme === opt.value ? 'default' : 'outline'}
                  className="h-auto flex-col gap-1 py-2"
                  onClick={() => void updateSettings({ theme: opt.value })}
                >
                  <Icon className="size-4" />
                  <span className="text-[11px]">{opt.label}</span>
                </Button>
              )
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <Label className="text-xs font-normal">Monitorar atividade</Label>
          <Switch
            checked={settings.activityTrackingEnabled}
            onCheckedChange={(v) => void updateSettings({ activityTrackingEnabled: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <Label className="text-xs font-normal">Lembrete de pausa</Label>
          <Switch
            checked={settings.breakReminderEnabled}
            onCheckedChange={(v) => void updateSettings({ breakReminderEnabled: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <Label className="text-xs font-normal">Lembrete de água</Label>
          <Switch
            checked={settings.waterReminderEnabled}
            onCheckedChange={(v) => void updateSettings({ waterReminderEnabled: v })}
          />
        </div>

        <Button variant="secondary" size="sm" className="text-xs" onClick={() => void api.showApp()}>
          Configurações completas
        </Button>
      </div>
    </WidgetShell>
  )
}
