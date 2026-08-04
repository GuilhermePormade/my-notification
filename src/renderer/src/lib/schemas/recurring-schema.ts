import { z } from 'zod'

export const recurringFormSchema = z.object({
  title: z.string().trim().min(1, 'Dê um título').max(200),
  description: z.string().trim().max(2000).optional(),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Informe um horário'),
  kind: z.enum(['computer', 'presential']),
  reminderMinutesBefore: z.number().int().min(0).max(10080),
  days: z.array(z.number().int().min(0).max(6)).min(1, 'Escolha ao menos um dia'),
  enabled: z.boolean()
})

export type RecurringFormValues = z.infer<typeof recurringFormSchema>
