import { useState } from 'react'
import type { FormEvent } from 'react'
import { btnGhost, card, cardTitle, fieldBase } from '../ui'
import { errorMessage, useApi } from '../../services/api'
import { isValidContainerNumber } from '../../services/containerNumber'
import type { RequestContainer } from '../../services/requests'

/** Captura de los números que no venían al enviar la solicitud. */
export default function MissingNumbers({
  requestId,
  containers,
  onSaved,
}: {
  requestId: number
  containers: RequestContainer[]
  onSaved: () => void
}) {
  const api = useApi()
  const [values, setValues] = useState<Record<number, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const pending = containers.filter((c) => !c.isLooseCargo && !c.number)

  if (pending.length === 0) return null

  const save = async (event: FormEvent, id: number) => {
    event.preventDefault()
    const number = (values[id] ?? '').replace(/\s/g, '').toUpperCase()
    if (!isValidContainerNumber(number)) return setError(`El número ${number} no es válido (deben ser 4 letras y 7 números).`)
    setBusy(true)
    setError(null)
    try {
      await api(`/solicitudes/${requestId}/contenedores/${id}/numero`, { method: 'PUT', body: { number } })
      onSaved()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={`${card} animate-rise`}>
      <h2 className={`${cardTitle} mb-1`}>Contenedores sin número</h2>
      <p className="mb-4 text-sm text-muted">{pending.length} por capturar.</p>
      {error && (
        <p role="alert" className="mb-3 text-sm font-bold text-danger-ink">
          {error}
        </p>
      )}
      <ul className="grid gap-2 sm:grid-cols-2">
        {pending.map((c, i) => (
          <li key={c.id}>
            <form onSubmit={(e) => void save(e, c.id)} className="flex gap-2">
              <input
                maxLength={20}
                value={values[c.id] ?? ''}
                onChange={(e) => setValues({ ...values, [c.id]: e.target.value.toUpperCase() })}
                placeholder="MSCU1234566"
                aria-label={`Número del contenedor pendiente ${i + 1}`}
                className={`${fieldBase} min-h-11 rounded-full`}
              />
              <button type="submit" disabled={busy || !values[c.id]?.trim()} className={btnGhost}>
                Guardar
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  )
}
