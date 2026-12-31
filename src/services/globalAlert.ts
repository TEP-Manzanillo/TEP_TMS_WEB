import { useCallback, useEffect, useState } from 'react'
import { useApi } from './api'
import { useLocalValue, writeLocal } from './localStore'

export type AlertLevel = 'info' | 'warning' | 'critical'

export interface GlobalAlert {
  id: number
  message: string
  level: AlertLevel
  createdDate: string
}

export const ALERT_LEVELS: Array<{ value: AlertLevel; label: string }> = [
  { value: 'info', label: 'Informativa' },
  { value: 'warning', label: 'Aviso' },
  { value: 'critical', label: 'Crítica' },
]

export const ALERT_MAX_LENGTH = 280

const PATH = '/alerta-global'
const DISMISSED_KEY = 'tep.globalAlert.dismissed'
const CHANGE_EVENT = 'tep:global-alert'
const POLL_MS = 60_000

/** Alerta vigente para todos los usuarios (se actualiza sola). */
export function useGlobalAlert(): GlobalAlert | null {
  const api = useApi()
  const [alert, setAlert] = useState<GlobalAlert | null>(null)

  useEffect(() => {
    let cancelled = false

    const load = () =>
      void api<GlobalAlert | undefined>(PATH, { silent: true })
        .then((data) => {
          if (!cancelled) setAlert(data ?? null)
        })
        .catch(() => {
          // La alerta es secundaria: si la API no responde, se conserva el último valor.
        })

    load()
    const timer = setInterval(load, POLL_MS)
    window.addEventListener(CHANGE_EVENT, load)
    return () => {
      cancelled = true
      clearInterval(timer)
      window.removeEventListener(CHANGE_EVENT, load)
    }
  }, [api])

  return alert
}

export function useGlobalAlertActions() {
  const api = useApi()

  const publish = useCallback(
    async (message: string, level: AlertLevel) => {
      await api(PATH, { method: 'PUT', body: { message: message.trim(), level } })
      window.dispatchEvent(new Event(CHANGE_EVENT))
    },
    [api],
  )

  const clear = useCallback(async () => {
    await api(PATH, { method: 'DELETE' })
    window.dispatchEvent(new Event(CHANGE_EVENT))
  }, [api])

  return { publish, clear }
}

/** Id de la última alerta que el usuario cerró en este navegador. */
export function useDismissedAlertId(): string | null {
  return useLocalValue(DISMISSED_KEY)
}

export function dismissGlobalAlert(id: number): void {
  writeLocal(DISMISSED_KEY, String(id))
}
