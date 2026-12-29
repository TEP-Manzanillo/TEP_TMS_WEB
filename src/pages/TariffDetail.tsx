import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Modal from '../components/Modal'
import ReasonModal from '../components/ReasonModal'
import TariffTag from '../components/tariffs/TariffTag'
import { btnAccent, btnDanger, btnGhost, btnPrimary, card, cardTitle } from '../components/ui'
import { canApproveTariff, useRoles } from '../auth/roles'
import type { LabelContext } from '../catalogs/types'
import { errorMessage, useApi } from '../services/api'
import { formatDate, formatDateTime, money, useLookups, useRequestList } from '../services/requests'
import {
  APPROVAL,
  OPERATION_TYPES,
  PRICE_TIERS,
  isEditable,
  isUsable,
  optionName,
  tariffServices,
  weightRange,
} from '../services/tariffs'
import type { Tariff } from '../services/tariffs'

export default function TariffDetail() {
  const { id } = useParams()
  // El historial incluye a la propia tarifa.
  const { rows, error, reload } = useRequestList<Tariff>(`/tarifas/${id}/historial`)
  const { ctx, lookupError } = useLookups()
  const tariff = rows?.find((r) => r.id === Number(id))

  if (!rows || !tariff || !ctx) {
    const message = error ?? lookupError
    return (
      <div className={`${card} text-center`}>
        {message ? (
          <>
            <p role="alert" className="font-bold text-danger-ink">
              {message}
            </p>
            <Link to="/tarifas" className={`${btnGhost} mt-4`}>
              Volver
            </Link>
          </>
        ) : (
          <p className="font-semibold text-muted">Cargando tarifa…</p>
        )}
      </div>
    )
  }

  return <Detail key={tariff.id} tariff={tariff} history={rows} ctx={ctx} onReload={reload} />
}

function Detail({
  tariff,
  history,
  ctx,
  onReload,
}: {
  tariff: Tariff
  history: Tariff[]
  ctx: LabelContext
  onReload: () => void
}) {
  const api = useApi()
  const navigate = useNavigate()
  const approver = canApproveTariff(useRoles())
  const [modal, setModal] = useState<'reject' | 'delete' | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState((useLocation().state as { notice?: string } | null)?.notice ?? null)
  const [actionError, setActionError] = useState<string | null>(null)

  const run = async (action: () => Promise<unknown>, done: () => void) => {
    setBusy(true)
    setActionError(null)
    setNotice(null)
    try {
      await action()
      done()
    } catch (error) {
      setActionError(errorMessage(error))
      onReload() // por si otro usuario ya la cambió
    } finally {
      setModal(null)
      setBusy(false)
    }
  }

  const finish = (message: string) => () => {
    setNotice(message)
    onReload()
  }

  const facts: [string, string][] = [
    ['Cliente', ctx.label('clientes', tariff.clientId)],
    ['Servicios', tariffServices(tariff, ctx)],
    [
      'Tipo de contenedor',
      tariff.containerTypeId === null ? 'Cualquiera' : ctx.label('tipos-contenedor', tariff.containerTypeId),
    ],
    ['Operación', optionName(OPERATION_TYPES, tariff.operationType, 'Importación y exportación')],
    ['Peso', weightRange(tariff)],
    ['Nivel', optionName(PRICE_TIERS, tariff.priceTier, '—')],
    ['Costo', money(tariff.cost, tariff.currency)],
    ['Margen', `${tariff.marginPercent.toFixed(2)} %`],
    ['Precio de venta', money(tariff.salePrice, tariff.currency)],
    ['Vigencia', `${formatDate(tariff.startDate)} – ${tariff.endDate ? formatDate(tariff.endDate) : 'sin fin'}`],
    ['Capturó', `${tariff.createdBy ?? '—'} · ${formatDateTime(tariff.createdDate)}`],
  ]
  if (tariff.approvalStatus === APPROVAL.Approved)
    facts.push(['Aprobó', `${tariff.approvedBy ?? '—'} · ${formatDateTime(tariff.approvedDate)}`])

  return (
    <div className="flex flex-col gap-4">
      <header className="flex animate-rise flex-wrap items-end justify-between gap-4 px-2">
        <div>
          <p className="text-sm font-bold text-primary">Tarifas</p>
          <h1 className="font-heading text-3xl font-extrabold">{ctx.label('clientes', tariff.clientId)}</h1>
          <p className="mb-2 text-muted">{tariffServices(tariff, ctx)}</p>
          <TariffTag tariff={tariff} />
        </div>
        <Link to="/tarifas" className={btnGhost}>
          Volver
        </Link>
      </header>

      {notice && (
        <p role="status" className="rounded-full bg-ok-tint px-5 py-3 text-sm font-bold text-ok-ink">
          {notice}
        </p>
      )}
      {actionError && (
        <p role="alert" className="rounded-full bg-danger-tint px-5 py-3 text-sm font-bold text-danger-ink">
          {actionError}
        </p>
      )}
      {tariff.approvalStatus === APPROVAL.Pending && (
        <p role="status" className="rounded-block bg-warn-tint px-5 py-3 text-sm font-bold text-warn-ink">
          No se puede usar hasta que se apruebe.
          {tariff.previousFeeId !== null && ' La versión anterior sigue vigente mientras tanto.'}
        </p>
      )}
      {tariff.approvalStatus === APPROVAL.Rejected && (
        <p role="status" className="rounded-block bg-danger-tint px-5 py-3 text-sm font-bold text-danger-ink">
          Rechazada: {tariff.rejectionReason}
        </p>
      )}

      <section className={`${card} animate-rise`}>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label} className="rounded-block bg-surface-2 px-4 py-3">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="font-bold">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" disabled={busy} onClick={() => setModal('delete')} className={`${btnGhost} !text-danger`}>
            Eliminar
          </button>
          {isEditable(tariff) && (
            <Link to={`/tarifas/${tariff.id}/editar`} className={btnGhost}>
              Editar
            </Link>
          )}
          {isUsable(tariff) && (
            <Link to={`/tarifas/${tariff.id}/version`} className={btnPrimary}>
              Nueva versión
            </Link>
          )}
          {approver && tariff.approvalStatus === APPROVAL.Pending && (
            <>
              <button type="button" disabled={busy} onClick={() => setModal('reject')} className={btnGhost}>
                Rechazar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run(() => api(`/tarifas/${tariff.id}/aprobar`, { method: 'POST' }), finish('Tarifa aprobada.'))
                }
                className={btnAccent}
              >
                Aprobar
              </button>
            </>
          )}
        </div>
      </section>

      <section className={`${card} animate-rise`}>
        <h2 className={cardTitle}>Historial de versiones</h2>
        <ul className="mt-4 flex flex-col gap-2">
          {history.map((h) => (
            <li key={h.id}>
              <Link
                to={`/tarifas/${h.id}`}
                aria-current={h.id === tariff.id ? 'page' : undefined}
                className={`flex min-h-11 flex-wrap items-center justify-between gap-3 rounded-block px-4 py-3 transition hover:-translate-y-px ${
                  h.id === tariff.id ? 'bg-tint-blue' : 'bg-surface-2'
                }`}
              >
                <span className="font-bold">
                  {formatDate(h.startDate)} – {h.endDate ? formatDate(h.endDate) : 'sin fin'}
                </span>
                <span>
                  {money(h.salePrice, h.currency)} · margen {h.marginPercent.toFixed(2)} %
                </span>
                <TariffTag tariff={h} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {modal === 'reject' && (
        <ReasonModal
          title="Rechazar tarifa"
          label="Motivo del rechazo"
          confirmLabel="Rechazar tarifa"
          danger
          busy={busy}
          onCancel={() => setModal(null)}
          onConfirm={(reason) =>
            run(
              () => api(`/tarifas/${tariff.id}/rechazar`, { method: 'POST', body: { reason } }),
              finish('Tarifa rechazada.'),
            )
          }
        />
      )}

      {modal === 'delete' && (
        <Modal title="Eliminar tarifa" onClose={() => setModal(null)}>
          <p className="px-6 py-6 sm:px-8">La tarifa dejará de usarse en solicitudes nuevas.</p>
          <div className="flex justify-end gap-3 border-t border-line px-6 py-4 sm:px-8">
            <button type="button" onClick={() => setModal(null)} className={btnGhost}>
              Cancelar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(
                  () => api(`/tarifas/${tariff.id}`, { method: 'DELETE' }),
                  () => navigate('/tarifas', { state: { notice: 'Tarifa eliminada.' } }),
                )
              }
              className={btnDanger}
            >
              Eliminar
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
