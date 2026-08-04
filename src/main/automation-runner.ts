import type {
  Automation,
  AutomationRunResult,
  HttpStep,
  RunStatus,
  StepResult
} from '../shared/types'
import { getSecret } from './vault'

const STEP_TIMEOUT_MS = 30_000
const TEMPLATE = /\{\{\s*([^}]+?)\s*\}\}/g

/** Resolves {{cofre.KEY}} (from the vault) and {{captured}} (from earlier steps). */
function resolveTemplate(input: string, vars: Record<string, string>): string {
  return input.replace(TEMPLATE, (_m, tokenRaw: string) => {
    const token = tokenRaw.trim()
    if (token.startsWith('cofre.')) {
      const key = token.slice('cofre.'.length)
      const secret = getSecret(key) // throws if the vault is locked
      if (secret == null) throw new Error(`O segredo "${key}" não existe no cofre.`)
      return secret
    }
    if (token in vars) return vars[token]
    throw new Error(`A variável {{${token}}} não foi definida por nenhum passo anterior.`)
  })
}

function getJsonPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, part) => {
    if (acc == null) return undefined
    if (Array.isArray(acc)) return acc[Number(part)]
    if (typeof acc === 'object') return (acc as Record<string, unknown>)[part]
    return undefined
  }, obj)
}

interface ResponseView {
  status: number
  headers: Headers
  text: string
  json: unknown
}

function extractCapture(res: ResponseView, path: string): string {
  if (path === 'status') return String(res.status)
  if (path.startsWith('header:')) return res.headers.get(path.slice('header:'.length).trim()) ?? ''
  const value = getJsonPath(res.json, path)
  if (value == null) return ''
  return typeof value === 'string' ? value : JSON.stringify(value)
}

function contentTypeFor(step: HttpStep): string | null {
  switch (step.bodyType) {
    case 'json':
      return 'application/json'
    case 'form':
      return 'application/x-www-form-urlencoded'
    case 'text':
      return 'text/plain'
    default:
      return null
  }
}

async function runStep(step: HttpStep, vars: Record<string, string>): Promise<StepResult> {
  const url = resolveTemplate(step.url, vars)

  const headers: Record<string, string> = {}
  const ct = contentTypeFor(step)
  if (ct) headers['Content-Type'] = ct
  for (const h of step.headers) {
    const key = h.key.trim()
    if (key) headers[key] = resolveTemplate(h.value, vars)
  }

  const init: RequestInit = {
    method: step.method,
    headers,
    signal: AbortSignal.timeout(STEP_TIMEOUT_MS)
  }
  if (step.bodyType !== 'none' && step.method !== 'GET') {
    init.body = resolveTemplate(step.body ?? '', vars)
  }

  const response = await fetch(url, init)
  const text = await response.text()
  let json: unknown = undefined
  try {
    json = text ? JSON.parse(text) : undefined
  } catch {
    json = undefined
  }
  const view: ResponseView = { status: response.status, headers: response.headers, text, json }

  for (const cap of step.captures) {
    const name = cap.name.trim()
    if (name) vars[name] = extractCapture(view, cap.path.trim())
  }

  if (!response.ok) {
    return {
      name: step.name,
      ok: false,
      status: response.status,
      error: `HTTP ${response.status}: ${text.slice(0, 200) || response.statusText}`
    }
  }
  return { name: step.name, ok: true, status: response.status }
}

/** Runs every step in order; stops at the first failure. Vault must be unlocked
 *  only if a {{cofre.X}} reference is actually used. */
export async function runAutomation(automation: Automation): Promise<AutomationRunResult> {
  const vars: Record<string, string> = {}
  const steps: StepResult[] = []

  for (const step of automation.steps) {
    try {
      const result = await runStep(step, vars)
      steps.push(result)
      if (!result.ok) {
        return { ok: false, message: `Falhou no passo "${step.name}": ${result.error}`, steps }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      steps.push({ name: step.name, ok: false, error: message })
      return { ok: false, message: `Erro no passo "${step.name}": ${message}`, steps }
    }
  }

  const message =
    steps.length === 0 ? 'Nenhum passo configurado.' : `Concluído (${steps.length} passo(s)).`
  return { ok: steps.length > 0, message, steps }
}

export function runStatusOf(result: AutomationRunResult): RunStatus {
  return result.ok ? 'success' : 'error'
}
