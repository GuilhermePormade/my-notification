import { z } from 'zod'

export const taskFormSchema = z
  .object({
    title: z.string().trim().min(1, 'Dê um título para a tarefa').max(200),
    description: z.string().trim().max(2000).optional(),
    date: z.string().min(1, 'Escolha uma data'),
    allDay: z.boolean(),
    time: z.string().optional(),
    reminderMinutesBefore: z.number().int().min(0).max(10080).optional(),
    kind: z.enum(['computer', 'presential']),
    /** Manual time correction (minutes) and wrap-up note — only used when editing a started task. */
    durationMinutes: z.number().int().min(0).max(100000).optional(),
    summary: z.string().trim().max(2000).optional()
  })
  .superRefine((data, ctx) => {
    if (!data.allDay && !data.time) {
      ctx.addIssue({
        code: 'custom',
        message: 'Informe um horário ou marque "dia inteiro"',
        path: ['time']
      })
    }
  })

export type TaskFormValues = z.infer<typeof taskFormSchema>
