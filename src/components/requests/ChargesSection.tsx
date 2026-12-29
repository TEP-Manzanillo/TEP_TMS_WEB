import { useState } from 'react'
import ChargeModal from './ChargeModal'
import Icon from '../Icon'
import { card, cardTitle } from '../ui'
import { errorMessage, useApi } from '../../services/api'
import { formatDate, money } from '../../services/requests'
import { CHARGE_TYPES } from '../../services/requestExtras'
import type { AdditionalCharge } from '../../services/requestExtras'

export default function ChargesSection({
  requestId,
  charges,
  currency,
  canEdit,
  onChanged,
}: {
  requestId: number
  charges: AdditionalCharge[]
  currency: number
  canEdit: boolean
  onChanged: () => void
}) {
  const api = useApi()
  const [editing, setEditing] = useState<{ charge: AdditionalCharge | null } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const remove = async (charge: AdditionalCharge) => {
    if (!window.confirm('¿Quitar este cargo?')) return
    setError(null)
    try {
      await api(`/solicitudes/${requestId}/cargos/${charge.id}`, { method: 'DELETE' })
      onChanged()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const iconButton = 'flex size-11 items-center justify-center rounded-full transition hover:-translate-y-px'

  return (
    <section className={`${card} animate-rise`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className={cardTitle}>Cargos adicionales</h2>
        {canEdit && (
          <button
            type="button"
            onClick={() => setEditing({ charge: null })}
            aria-label="Agregar cargo"
            title="Agregar cargo"
            className={`${iconButton} bg-accent text-white hover:bg-accent-dark`}
          >
            <Icon name="plus" />
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mb-3 text-sm font-bold text-danger-ink">
          {error}
        </p>
      )}

      {charges.length === 0 ? (
        <p className="rounded-block bg-surface-2 px-5 py-6 text-center text-muted">No hay cargos adicionales.</p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {charges.map((charge) => (
            <li key={charge.id} className="flex flex-col gap-2 rounded-block bg-surface-2 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold">{CHARGE_TYPES.find((t) => t.value === charge.type)?.label}</p>
                  {charge.description && <p className="text-sm text-muted">{charge.description}</p>}
                </div>
                <p className="font-heading text-xl font-extrabold">{money(charge.total, charge.currency)}</p>
              </div>
              <p className="text-sm text-muted">
                Cantidad: {charge.quantity} × {money(charge.unitAmount, charge.currency)}
                {charge.authorizedBy ? ` · Autorizó ${charge.authorizedBy}` : ''}
                {charge.authorizedDate ? ` (${formatDate(charge.authorizedDate)})` : ''}
              </p>
              {charge.notes && <p className="whitespace-pre-line text-sm">{charge.notes}</p>}
              {charge.isTepFault && (
                <span className="self-start rounded-full bg-warn-tint px-3 py-1 text-sm font-bold text-warn-ink">
                  Imputable a TEP · no se cobra
                </span>
              )}
              {canEdit && (
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setEditing({ charge })} aria-label="Editar cargo" title="Editar" className={`${iconButton} text-primary hover:bg-tint-blue`}>
                    <Icon name="edit" />
                  </button>
                  <button type="button" onClick={() => void remove(charge)} aria-label="Quitar cargo" title="Quitar" className={`${iconButton} text-danger hover:bg-danger-tint`}>
                    <Icon name="trash" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ChargeModal
          requestId={requestId}
          charge={editing.charge}
          defaultCurrency={currency}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            onChanged()
          }}
        />
      )}
    </section>
  )
}
