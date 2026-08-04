import { Notification } from 'electron'
import { format, isToday, isTomorrow } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type { Task } from '../shared/types'
import { focusMainWindow } from './window'

export function showTaskNotification(task: Task): void {
  if (!Notification.isSupported()) return

  const when = formatWhen(task)
  const body = task.description?.trim() ? `${when} · ${task.description.trim()}` : when

  const notification = new Notification({
    title: task.title,
    body,
    silent: false
  })

  notification.on('click', () => focusMainWindow())
  notification.show()
}

function formatWhen(task: Task): string {
  if (!task.time) return 'Hoje'
  const moment = new Date(`${task.date}T${task.time}:00`)
  if (Number.isNaN(moment.getTime())) return task.time

  if (isToday(moment)) return `Hoje às ${task.time}`
  if (isTomorrow(moment)) return `Amanhã às ${task.time}`
  return format(moment, "d 'de' MMMM 'às' HH:mm", { locale: ptBR })
}
