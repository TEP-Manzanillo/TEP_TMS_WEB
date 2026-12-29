import { useLocalValue, writeLocal } from './localStore'

export type AlertLevel = 'info' | 'warning' | 'critical'

export interface GlobalAlert {
  id: string
  message: string
  level: AlertLevel
  createdAt: string
}

export const ALERT_LEVELS: Array<{ value: AlertLevel; label: string }> = [
  { value: 'info', label: 'Informativa' },
  { value: 'warning', label: 'Aviso' },
  { value: 'critical', label: 'Crítica' },
]

export const ALERT_MAX_LENGTH = 280

const ALERT_KEY = 'tep.globalAlert'
const DISMISSED_KEY = 'tep.globalAlert.dismissed'

function parseAlert(raw: string | null): GlobalAlert | null {
  if (!raw) return null
  try {
    const data = JSON.parse(raw) as Partial<GlobalAlert>
    const validLevel = ALERT_LEVELS.some((l) => l.value === data.level)
    if (!data.id || !data.message || !data.createdAt || !validLevel) return null
    return data as GlobalAlert
  } catch {
    return null
  }
}

export function useGlobalAlert(): GlobalAlert | null {
  return parseAlert(useLocalValue(ALERT_KEY))
}

/** Id de la última alerta que el usuario cerró en este navegador. */
export function useDismissedAlertId(): string | null {
  return useLocalValue(DISMISSED_KEY)
}

export function publishGlobalAlert(message: string, level: AlertLevel): void {
  const alert: GlobalAlert = {
    id: crypto.randomUUID(),
    message: message.trim().slice(0, ALERT_MAX_LENGTH),
    level,
    createdAt: new Date().toISOString(),
  }
  writeLocal(ALERT_KEY, JSON.stringify(alert))
}

export function clearGlobalAlert(): void {
  writeLocal(ALERT_KEY, null)
}

export function dismissGlobalAlert(id: string): void {
  writeLocal(DISMISSED_KEY, id)
}
