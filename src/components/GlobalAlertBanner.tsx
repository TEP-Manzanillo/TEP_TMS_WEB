import Icon from './Icon'
import {
  dismissGlobalAlert,
  useDismissedAlertId,
  useGlobalAlert,
} from '../services/globalAlert'
import type { AlertLevel } from '../services/globalAlert'

const STYLES: Record<AlertLevel, { box: string; label: string }> = {
  info: { box: 'bg-tint-blue text-primary-dark', label: 'Información' },
  warning: { box: 'bg-warn-tint text-warn-ink', label: 'Aviso' },
  critical: { box: 'bg-danger-tint text-danger-ink', label: 'Alerta crítica' },
}

/** Alerta global publicada desde Configuración. Cada usuario puede cerrarla. */
export default function GlobalAlertBanner() {
  const alert = useGlobalAlert()
  const dismissedId = useDismissedAlertId()

  if (!alert || alert.id === dismissedId) return null

  const { box, label } = STYLES[alert.level]

  return (
    <div
      role={alert.level === 'critical' ? 'alert' : 'status'}
      className={`flex animate-rise items-start gap-4 rounded-card p-4 pl-5 ${box}`}
    >
      <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-white/70">
        <Icon name="bell" />
      </span>
      <div className="min-w-0 flex-1 py-1">
        <p className="text-sm font-extrabold uppercase tracking-wide">
          {label}
          <span className="ml-2 font-semibold normal-case tracking-normal opacity-75">
            {new Date(alert.createdAt).toLocaleString('es-MX', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </span>
        </p>
        <p className="mt-1 break-words font-semibold">{alert.message}</p>
      </div>
      <button
        type="button"
        onClick={() => dismissGlobalAlert(alert.id)}
        aria-label="Cerrar alerta"
        className="flex size-11 shrink-0 items-center justify-center rounded-full transition hover:-translate-y-px hover:bg-white/60"
      >
        <Icon name="close" />
      </button>
    </div>
  )
}
