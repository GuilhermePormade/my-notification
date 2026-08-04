import { z } from 'zod'

export const automationFormSchema = z.object({
  name: z.string().trim().min(1, 'Dê um nome'),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  url: z.string().trim().url('Informe uma URL válida (ex.: https://n8n.seu-dominio/webhook/...)'),
  headerKey: z.string(),
  headerValue: z.string(),
  bodyType: z.enum(['none', 'json', 'form', 'text']),
  body: z.string(),
  trigger: z.object({
    enabled: z.boolean(),
    days: z.array(z.number().int().min(0).max(6)),
    minTime: z.string().regex(/^\d{2}:\d{2}$/, 'Horário inválido'),
    maxTime: z.string().regex(/^\d{2}:\d{2}$/, 'Horário inválido')
  })
})

export type AutomationFormValues = z.infer<typeof automationFormSchema>
