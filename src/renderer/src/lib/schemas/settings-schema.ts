import { z } from 'zod'

export const settingsFormSchema = z.object({
  morningWindowStart: z.string().regex(/^\d{2}:\d{2}$/, 'Horário inválido'),
  morningWindowEnd: z.string().regex(/^\d{2}:\d{2}$/, 'Horário inválido'),
  autoShowEnabled: z.boolean(),
  defaultReminderMinutes: z.number().int().min(0).max(1440),
  launchAtLogin: z.boolean(),
  activityTrackingEnabled: z.boolean(),
  /** The idle debounce, in seconds. */
  idleThresholdSeconds: z.number().int().min(5).max(3600),
  breakReminderEnabled: z.boolean(),
  workReminderMinutes: z.number().int().min(1).max(480),
  restMinutes: z.number().int().min(1).max(120),
  waterReminderEnabled: z.boolean(),
  waterReminderMinutes: z.number().int().min(1).max(480),
  theme: z.enum(['system', 'light', 'dark']),
  productiveWindows: z.array(
    z.object({
      start: z.string().regex(/^\d{2}:\d{2}$/, 'Horário inválido'),
      end: z.string().regex(/^\d{2}:\d{2}$/, 'Horário inválido'),
      days: z.array(z.number().int().min(0).max(6))
    })
  ),
  launchAppsAtStartup: z.boolean(),
  startupApps: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      path: z.string(),
      args: z.string().optional(),
      enabled: z.boolean()
    })
  )
})

export type SettingsFormValues = z.infer<typeof settingsFormSchema>
