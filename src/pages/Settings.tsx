import { useState } from 'react'
import type { FormEvent } from 'react'
import Icon from '../components/Icon'
import { errorMessage } from '../services/api'
import { formatDateTime } from '../services/requests'
import { btnAccent, btnGhost, card, cardTitle, fieldBase, fieldLabel } from '../components/ui'
import {
  ALERT_LEVELS,
  ALERT_MAX_LENGTH,
  useGlobalAlert,
  useGlobalAlertActions,
} from '../services/globalAlert'
import type { AlertLevel } from '../services/globalAlert'

export default function Settings() {
  const current = useGlobalAlert()
  const [message, setMessage] = useState('')
  const [level, setLevel] = useState<AlertLevel>('info')
  const [published, setPublished] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { publish, clear } = useGlobalAlertActions()

  const canPublish = message.trim().length > 0 && !busy

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError('')
    setPublished(false)
    try {
      await action()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!canPublish) return
    void run(async () => {
      await publish(message, level)
      setMessage('')
      setPublished(true)
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="animate-rise px-2 font-heading text-3xl font-extrabold">Configuración</h1>

      <section className={`${card} animate-rise`} style={{ animationDelay: '50ms' }}>
        <h2 className={cardTitle}>Alerta global</h2>
        <p className="mt-1 text-sm text-muted">
          Se muestra en la parte superior de todas las pantallas. Úsala para avisar de
          actualizaciones, mantenimientos o cambios generales.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5">
          <div>
            <label htmlFor="alert-message" className={fieldLabel}>
              Mensaje
            </label>
            <textarea
              id="alert-message"
              value={message}
              onChange={(e) => {
                setMessage(e.target.value)
                setPublished(false)
              }}
              maxLength={ALERT_MAX_LENGTH}
              rows={3}
              placeholder="Ej. Esta noche a las 22:00 habrá una actualización del sistema."
              className={`${fieldBase} resize-y rounded-block py-3`}
            />
            <p className="mt-1 text-right text-xs text-muted">
              {message.length}/{ALERT_MAX_LENGTH}
            </p>
          </div>

          <div className="sm:max-w-xs">
            <label htmlFor="alert-level" className={fieldLabel}>
              Tipo
            </label>
            <select
              id="alert-level"
              value={level}
              onChange={(e) => setLevel(e.target.value as AlertLevel)}
              className={`${fieldBase} min-h-11 rounded-full`}
            >
              {ALERT_LEVELS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={!canPublish} className={btnAccent}>
              <Icon name="bell" />
              Publicar alerta
            </button>
            {published && (
              <p role="status" className="text-sm font-bold text-ok-ink">
                Alerta publicada.
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm font-bold text-danger-ink">
                {error}
              </p>
            )}
          </div>
        </form>
      </section>

      {current && (
        <section className={`${card} animate-rise`}>
          <h2 className={cardTitle}>Alerta activa</h2>
          <p className="mt-3 break-words rounded-block bg-surface-2 p-4 font-semibold">
            {current.message}
          </p>
          <p className="mt-2 text-sm text-muted">
            {ALERT_LEVELS.find((l) => l.value === current.level)?.label} · publicada el{' '}
            {formatDateTime(current.createdDate)}
          </p>
          <button type="button" onClick={() => void run(clear)} disabled={busy} className={`${btnGhost} mt-4`}>
            <Icon name="trash" />
            Retirar alerta
          </button>
        </section>
      )}
    </div>
  )
}
