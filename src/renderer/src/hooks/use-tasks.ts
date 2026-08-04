import { useCallback, useEffect, useState } from 'react'
import type { NewTaskInput, Task, TaskUpdateInput } from '@shared/types'
import { api } from '@/lib/api'

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const list = await api.tasks.list()
    setTasks(list)
  }, [])

  useEffect(() => {
    let active = true
    api.tasks.list().then((list) => {
      if (active) {
        setTasks(list)
        setLoading(false)
      }
    })
    const unsubscribe = api.onTasksChanged(() => {
      void refresh()
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [refresh])

  const createTask = useCallback(
    async (input: NewTaskInput) => {
      const task = await api.tasks.create(input)
      await refresh()
      return task
    },
    [refresh]
  )

  const updateTask = useCallback(
    async (id: string, patch: TaskUpdateInput) => {
      const task = await api.tasks.update(id, patch)
      await refresh()
      return task
    },
    [refresh]
  )

  const removeTask = useCallback(
    async (id: string) => {
      await api.tasks.remove(id)
      await refresh()
    },
    [refresh]
  )

  const startTask = useCallback(
    async (id: string) => {
      await api.tasks.start(id)
      await refresh()
    },
    [refresh]
  )

  const pauseTask = useCallback(
    async (id: string) => {
      await api.tasks.pause(id)
      await refresh()
    },
    [refresh]
  )

  const resumeTask = useCallback(
    async (id: string) => {
      await api.tasks.resume(id)
      await refresh()
    },
    [refresh]
  )

  const finishTask = useCallback(
    async (id: string, summary?: string) => {
      await api.tasks.finish(id, summary)
      await refresh()
    },
    [refresh]
  )

  return {
    tasks,
    loading,
    createTask,
    updateTask,
    removeTask,
    startTask,
    pauseTask,
    resumeTask,
    finishTask
  }
}
