import { useState } from 'react'
import type { FormEvent } from 'react'
import Modal from '../Modal'
import { btnGhost, btnPrimary, fieldBase, fieldLabel } from '../ui'
import { errorMessage, useApi } from '../../services/api'
import { CURRENCIES, money } from '../../services/requests'
import { CHARGE_TYPES, OTHER_CHARGE } from '../../services/requestExtras'
import type { AdditionalCharge } from '../../services/requestExtras'
import { toNumber } from '../../services/serviceLines'

/** Alta y edición de un cargo adicional. */
export default function ChargeModal({
  requestId,
  charge,
  defaultCurrency,
  onClose,
  onSaved,
}: {
  requestId: number
  charge: AdditionalCharge | null
  defaultCurrency: number
  onClose: () => void
  onSaved: () => void
}) {
  const api = useApi()
  const [form, setForm] = useState({
    type: String(charge?.type ?? 1),
    description: charge?.description ?? '',
    quantity: String(charge?.quantity ?? 1),
    unitAmount: String(charge?.unitAmount ?? ''),
    currency: String(charge?.currency ?? defaultCurrency),
    isTepFault: charge?.isTepFault ?? false,
    authorizedBy: charge?.authorizedBy ?? '',
    authorizedDate: charge?.authorizedDate ?? '',
    notes: charge?.notes ?? '',
  })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const update = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))
  const amount = toNumber(form.quantity) * toNumber(form.unitAmount)
  const total = form.isTepFault || !Number.isFinite(amount) ? 0 : amount

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (Number(form.type) === OTHER_CHARGE && !form.description.trim()) return setError('Describe el cargo.')
    if (!(toNumber(form.quantity) > 0)) return setError('La cantidad debe ser mayor a cero.')
    if (!(toNumber(form.unitAmount) >= 0)) return setError('Captura el monto unitario.')

    setBusy(true)
    setError(null)
    try {
      await api(`/solicitudes/${requestId}/cargos${charge ? `/${charge.id}` : ''}`, {
        method: charge ? 'PUT' : 'POST',
        body: {
          type: Number(form.type),
          description: form.description.trim() || null,
          quantity: Number(form.quantity),
          unitAmount: Number(form.unitAmount),
          currency: Number(form.currency),
          isTepFault: form.isTepFault,
          authorizedBy: form.authorizedBy.trim() || null,
          authorizedDate: form.authorizedDate || null,
          notes: form.notes.trim() || null,
        },
      })
      onSaved()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  const input = `${fieldBase} min-h-11 rounded-full`

  return (
    <Modal title={charge ? 'Editar cargo' : 'Nuevo cargo adicional'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="grid gap-4 px-6 py-5 sm:grid-cols-2 sm:px-8">
        <div>
          <label htmlFor="charge-type" className={fieldLabel}>
            Tipo
          </label>
          <select id="charge-type" value={form.type} onChange={(e) => update({ type: e.target.value })} className={input}>
            {CHARGE_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="charge-currency" className={fieldLabel}>
            Moneda
          </label>
          <select id="charge-currency" value={form.currency} onChange={(e) => update({ currency: e.target.value })} className={input}>
            {CURRENCIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="charge-description" className={fieldLabel}>
            Descripción {Number(form.type) === OTHER_CHARGE && <span className="text-danger">*</span>}
          </label>
          <input id="charge-description" type="text" maxLength={500} value={form.description} onChange={(e) => update({ description: e.target.value })} className={input} />
        </div>
        <div>
          <label htmlFor="charge-quantity" className={fieldLabel}>
            Cantidad (ej. días)
          </label>
          <input id="charge-quantity" type="number" min={0.01} step="0.01" value={form.quantity} onChange={(e) => update({ quantity: e.target.value })} className={input} />
        </div>
        <div>
          <label htmlFor="charge-amount" className={fieldLabel}>
            Monto unitario
          </label>
          <input id="charge-amount" type="number" min={0} step="0.01" value={form.unitAmount} onChange={(e) => update({ unitAmount: e.target.value })} className={input} />
        </div>
        <label className="flex min-h-11 items-center gap-3 font-bold sm:col-span-2">
          <input type="checkbox" className="size-5" checked={form.isTepFault} onChange={(e) => update({ isTepFault: e.target.checked })} />
          Imputable a TEP (no se cobra al cliente)
        </label>
        <div>
          <label htmlFor="charge-authorizer" className={fieldLabel}>
            Autorizado por
          </label>
          <input id="charge-authorizer" type="text" maxLength={150} value={form.authorizedBy} onChange={(e) => update({ authorizedBy: e.target.value })} className={input} />
        </div>
        <div>
          <label htmlFor="charge-date" className={fieldLabel}>
            Fecha de autorización
          </label>
          <input id="charge-date" type="date" value={form.authorizedDate} onChange={(e) => update({ authorizedDate: e.target.value })} className={input} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="charge-notes" className={fieldLabel}>
            Notas
          </label>
          <textarea id="charge-notes" rows={2} maxLength={1000} value={form.notes} onChange={(e) => update({ notes: e.target.value })} className={`${fieldBase} resize-y rounded-block py-3`} />
        </div>
        <p className="font-bold sm:col-span-2">Total a cobrar: {money(total, Number(form.currency))}</p>
        {error && (
          <p role="alert" className="text-sm font-bold text-danger-ink sm:col-span-2">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 sm:col-span-2">
          <button type="button" onClick={onClose} className={btnGhost}>
            Cancelar
          </button>
          <button type="submit" disabled={busy} className={btnPrimary}>
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  )
}
