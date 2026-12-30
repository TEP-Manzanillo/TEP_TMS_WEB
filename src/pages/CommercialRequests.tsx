import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Icon from '../components/Icon'
import ReasonModal from '../components/ReasonModal'
import { btnAccent, btnGhost, card, fieldBase } from '../components/ui'
import type { LabelContext } from '../catalogs/types'
import { errorMessage, useApi } from '../services/api'
import {
  STATUS,
  STATUS_LABEL,
  STATUS_TONE,
  folio,
  formatAppointment,
  money,
  useLookups,
  useRequestList,
} from '../services/requests'
import type { CommercialRequest } from '../services/requests'

const TABS = [
  { key: 'all', label: 'Todas', statuses: [] as number[] },
  { key: 'draft', label: 'Borradores', statuses: [STATUS.Draft] as number[] },
  { key: 'sent', label: 'Enviadas', statuses: [STATUS.Sent] as number[] },
  {
    key: 'active',
    label: 'En curso',
    statuses: [STATUS.Sourcing, STATUS.Assigned, STATUS.InTransit, STATUS.Delivered, STATUS.Closed] as number[],
  },
  {
    key: 'closed',
    label: 'Cerradas',
    statuses: [STATUS.Completed, STATUS.Rejected, STATUS.Cancelled] as number[],
  },
]

const CAN_CANCEL: number[] = [STATUS.Draft, STATUS.Sent]

type ModalState = { mode: 'cancel'; row: CommercialRequest } | null

/** Lista de solicitudes de Comercial: crear y enviar a Operaciones. */
export default function CommercialRequests() {
  const { rows, error, reload } = useRequestList<CommercialRequest>('/solicitudes')
  const { ctx, lookupError } = useLookups()

  if (rows === null || ctx === null) {
    const message = error ?? lookupError
    return (
      <div className={`${card} text-center`}>
        {message ? (
          <>
            <p role="alert" className="font-bold text-danger-ink">
              {message}
            </p>
            <button type="button" onClick={reload} className={`${btnGhost} mt-4`}>
              Reintentar
            </button>
          </>
        ) : (
          <p className="font-semibold text-muted">Cargando solicitudes…</p>
        )}
      </div>
    )
  }

  return <CommercialView rows={rows.filter((r) => r.isActive)} ctx={ctx} onReload={reload} />
}

function CommercialView({
  rows,
  ctx,
  onReload,
}: {
  rows: CommercialRequest[]
  ctx: LabelContext
  onReload: () => void
}) {
  const api = useApi()
  const navigate = useNavigate()
  const location = useLocation()
  const [tab, setTab] = useState('all')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState<ModalState>(null)
  const [notice, setNotice] = useState<string | null>((location.state as { notice?: string } | null)?.notice ?? null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const current = TABS.find((t) => t.key === tab) ?? TABS[0]
  const term = search.trim().toLowerCase()
  const visible = rows
    .filter((r) => current.statuses.length === 0 || current.statuses.includes(r.status))
    .filter(
      (r) =>
        !term ||
        folio(r.id).toLowerCase().includes(term) ||
        ctx.label('clientes', r.clientId).toLowerCase().includes(term),
    )
    .sort((a, b) => b.id - a.id)

  const countFor = (statuses: number[]) =>
    statuses.length === 0 ? rows.length : rows.filter((r) => statuses.includes(r.status)).length

  const run = async (row: CommercialRequest, action: () => Promise<CommercialRequest>, done: (updated: CommercialRequest) => string) => {
    setBusyId(row.id)
    setActionError(null)
    try {
      const updated = await action()
      setNotice(`${folio(row.id)}: ${done(updated)}`)
    } catch (e) {
      setNotice(null)
      setActionError(errorMessage(e))
    } finally {
      setModal(null)
      setBusyId(null)
      onReload()
    }
  }

  const send = (row: CommercialRequest) =>
    run(
      row,
      () => api<CommercialRequest>(`/solicitudes/${row.id}/enviar`, { method: 'POST' }),
      () => 'enviada a Operaciones.',
    )

  const cancel = (row: CommercialRequest, notes: string) =>
    run(
      row,
      () =>
        api<CommercialRequest>(`/solicitudes/${row.id}/estado`, {
          method: 'PUT',
          body: { status: STATUS.Cancelled, notes },
        }),
      () => 'cancelada.',
    )

  return (
    <div className="flex flex-col gap-4">
      <header className="flex animate-rise flex-wrap items-end justify-between gap-4 px-2">
        <div>
          <p className="text-sm font-bold text-primary">Comercial</p>
          <h1 className="font-heading text-3xl font-extrabold">Solicitudes de servicio</h1>
          <p className="text-muted">Arma la solicitud del cliente con sus tarifas y envíala a Operaciones.</p>
        </div>
        <Link to="/comercial/solicitudes/nueva" className={btnAccent}>
          <Icon name="plus" />
          Nueva solicitud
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

      <div className="flex flex-wrap items-center gap-3 px-1">
        <div role="group" aria-label="Estado de las solicitudes" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`min-h-11 rounded-full px-5 font-bold transition hover:-translate-y-px ${
                tab === t.key ? 'bg-primary text-white' : 'bg-surface text-muted hover:text-ink'
              }`}
            >
              {t.label} ({countFor(t.statuses)})
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por folio o cliente"
          aria-label="Buscar por folio o cliente"
          className={`${fieldBase} min-h-11 max-w-72 rounded-full`}
        />
      </div>

      <section className="animate-rise overflow-hidden rounded-card bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left">
            <caption className="sr-only">Solicitudes de servicio</caption>
            <thead className="bg-surface-2 text-sm text-muted">
              <tr>
                {['Folio', 'Cliente', 'Servicios', 'Costo', 'Precio de venta', 'Cita', 'Estado'].map(
                  (h) => (
                    <th key={h} scope="col" className="px-4 py-3 font-extrabold">
                      {h}
                    </th>
                  ),
                )}
                <th scope="col" className="px-4 py-3 text-right font-extrabold">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-muted">
                    No hay solicitudes para mostrar.
                  </td>
                </tr>
              ) : (
                visible.map((row) => {
                  const busy = busyId === row.id
                  return (
                    <tr key={row.id} className="border-t border-line transition hover:bg-surface-2">
                      <td className="px-4 py-3 font-bold">{folio(row.id)}</td>
                      <td className="max-w-56 truncate px-4 py-3">{ctx.label('clientes', row.clientId)}</td>
                      <td className="px-4 py-3">{row.lines.length}</td>
                      <td className="px-4 py-3">
                        {row.totals.map((t) => (
                          <span key={t.currency} className="block">
                            {money(t.cost, t.currency)}
                          </span>
                        ))}
                      </td>
                      <td className="px-4 py-3 font-bold">
                        {row.totals.map((t) => (
                          <span key={t.currency} className="block">
                            {money(t.price, t.currency)}
                          </span>
                        ))}
                      </td>
                      <td className="px-4 py-3">{formatAppointment(row.appointmentDate)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ${STATUS_TONE[row.status]}`}>
                          {STATUS_LABEL[row.status]}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/comercial/solicitudes/${row.id}/documentos`}
                            aria-label={`Documentos de ${folio(row.id)}`}
                            title="Documentos"
                            className="flex size-11 items-center justify-center rounded-full text-primary transition hover:-translate-y-px hover:bg-tint-purple"
                          >
                            <Icon name="file" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => navigate(`/comercial/solicitudes/${row.id}`)}
                            aria-label={`${row.status === STATUS.Draft ? 'Editar' : 'Ver detalles de'} ${folio(row.id)}`}
                            title={row.status === STATUS.Draft ? 'Editar' : 'Ver detalles'}
                            className="flex size-11 items-center justify-center rounded-full text-primary transition hover:-translate-y-px hover:bg-tint-blue"
                          >
                            <Icon name={row.status === STATUS.Draft ? 'edit' : 'eye'} />
                          </button>
                          {row.status === STATUS.Draft && (
                            <button type="button" disabled={busy} onClick={() => send(row)} className={`${btnAccent} !px-5`}>
                              Enviar
                            </button>
                          )}
                          {CAN_CANCEL.includes(row.status) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setModal({ mode: 'cancel', row })}
                              className={`${btnGhost} !px-5 !text-danger`}
                            >
                              Cancelar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modal?.mode === 'cancel' && (
        <ReasonModal
          title={`Cancelar ${folio(modal.row.id)}`}
          label="Motivo de la cancelación"
          confirmLabel="Cancelar solicitud"
          danger
          busy={busyId === modal.row.id}
          onCancel={() => setModal(null)}
          onConfirm={(notes) => cancel(modal.row, notes)}
        />
      )}
    </div>
  )
}
