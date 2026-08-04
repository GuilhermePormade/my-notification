import { useState } from 'react'
import { motion } from 'motion/react'
import type { NewTaskInput, Task } from '@shared/types'
import { api } from '@/lib/api'
import { useTasks } from '@/hooks/use-tasks'
import { useSettings } from '@/hooks/use-settings'
import { NavBar, type ViewMode } from '@/components/nav-bar'
import { CardsView } from '@/components/cards-view'
import { CalendarView } from '@/components/calendar-view'
import { ActivityView } from '@/components/activity-view'
import { AutomationsView } from '@/components/automations-view'
import { RecurringView } from '@/components/recurring-view'
import { ActivitySidePanel } from '@/components/activity-side-panel'
import { TaskFormDialog } from '@/components/task-form-dialog'
import { SettingsSheet } from '@/components/settings-sheet'
import { Toaster } from '@/components/ui/sonner'

const IS_ELECTRON = typeof window !== 'undefined' && Boolean(window.api)

export default function App() {
  const { tasks, createTask, updateTask, removeTask, startTask, pauseTask, resumeTask, finishTask } =
    useTasks()
  const { settings, updateSettings } = useSettings()

  const [view, setView] = useState<ViewMode>('cards')
  const [taskDialogOpen, setTaskDialogOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [presetDate, setPresetDate] = useState<string | undefined>(undefined)

  function openCreate(dateKey?: string) {
    setEditingTask(null)
    setPresetDate(dateKey)
    setTaskDialogOpen(true)
  }

  function openEdit(task: Task) {
    setEditingTask(task)
    setPresetDate(undefined)
    setTaskDialogOpen(true)
  }

  async function handleRemove(task: Task) {
    await removeTask(task.id)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <NavBar
        view={view}
        onViewChange={setView}
        onCreate={() => openCreate()}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenNotes={() => void api.quickNote.toggle()}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <motion.div
          key={view}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          {view === 'cards' && (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
              <CardsView
                tasks={tasks}
                onStart={(t) => startTask(t.id)}
                onPause={(t) => pauseTask(t.id)}
                onResume={(t) => resumeTask(t.id)}
                onFinish={(t, summary) => finishTask(t.id, summary)}
                onEdit={openEdit}
                onRemove={handleRemove}
                onCreate={() => openCreate()}
              />
              <aside className="lg:sticky lg:top-20 lg:self-start">
                <ActivitySidePanel onOpenActivity={() => setView('activity')} />
              </aside>
            </div>
          )}
          {view === 'calendar' && (
            <CalendarView
              tasks={tasks}
              onSelectDay={(dateKey) => openCreate(dateKey)}
              onSelectTask={openEdit}
            />
          )}
          {view === 'activity' && <ActivityView onOpenSettings={() => setSettingsOpen(true)} />}
          {view === 'automations' && <AutomationsView />}
          {view === 'recurring' && <RecurringView />}
        </motion.div>
      </main>

      <TaskFormDialog
        open={taskDialogOpen}
        onOpenChange={setTaskDialogOpen}
        task={editingTask}
        defaultDate={presetDate}
        defaultReminderMinutes={settings.defaultReminderMinutes}
        onCreate={(input: NewTaskInput) => createTask(input)}
        onUpdate={(id, patch) => updateTask(id, patch)}
      />

      <SettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onSave={updateSettings}
        isElectron={IS_ELECTRON}
      />

      <Toaster />
    </div>
  )
}
