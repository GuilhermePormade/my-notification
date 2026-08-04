import { api } from '@/lib/api'
import { WidgetShell } from '@/components/widget-shell'
import { ActivitySidePanel } from '@/components/activity-side-panel'

export function DockActivity() {
  return (
    <WidgetShell title="Atividade">
      <ActivitySidePanel onOpenActivity={() => void api.showApp()} />
    </WidgetShell>
  )
}
