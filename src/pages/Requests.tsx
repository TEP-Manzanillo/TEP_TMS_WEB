import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import Modal from '../components/Modal'
import ReasonModal from '../components/ReasonModal'
import { btnAccent, btnGhost, card } from '../components/ui'
import type { LabelContext } from '../catalogs/types'
import { errorMessage, useApi } from '../services/api'
import {
  STATUS,
  STATUS_LABEL,
  STATUS_TONE,
  folio,
  containerLabel,
  formatAppointment,
  formatDate,
  money,
  serviceLabel,
  useLookups,
  useRequestList,
} from '../services/requests'
import type { OpsRequest } from '../services/requests'
import { OPERATION_TYPES, optionName } from '../services/tariffs'

const REFRESH_MS = 30_000

const TABS = [
  { key: 'all', label: 'Todas', statuses: [] as number[] },
  { key: 'new', label: 'Nuevas', statuses: [STATUS.Sent] as number[] },
  {
    key: 'active',
    label: 'En curso',
    statuses: [STATUS.Sourcing, STATUS.Assigned, STATUS.InTransit, STATUS.Delivered, STATUS.Closed] as number[],
  },
  { key: 'closed', label: 'Cerradas', statuses: [STATUS.Completed, STATUS.Rejected] as number[] },
]

const CAN_REJECT: number[] = [STATUS.Sent, STATUS.Sourcing]
const CAN_OPEN: number[] = [
  STATUS.Sourcing,
  STATUS.Assigned,
  STATUS.InTransit,
  STATUS.Delivered,
  STATUS.Closed,
  STATUS.Completed,
]

type ModalState = { mode: 'details'; row: OpsRequest } | { mode: 'reject'; row: OpsRequest } | null

/** Bandeja de Operaciones: solicitudes enviadas por Comercial, con el presupuesto para el proveedor (sin margen). */
export default function Requests() {
  const { rows, error, reload } = useRequestList<OpsRequest>('/solicitudes/operaciones', REFRESH_MS)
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

  return <RequestsView rows={rows} ctx={ctx} onReload={reload} />
}

function RequestsView({ rows, ctx, onReload }: { rows: OpsRequest[]; ctx: LabelContext; onReload: () => void }) {
  const api = useApi()
  const [tab, setTab] = useState('all')
  const [modal, setModal] = useState<ModalState>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const countFor = (statuses: number[]) =>
    statuses.length === 0 ? rows.length : rows.filter((r) => statuses.includes(r.status)).length

  const current = TABS.find((t) => t.key === tab) ?? TABS[0]
  const visible = rows
    .filter((r) => current.statuses.length === 0 || current.statuses.includes(r.status))
    .sort((a, b) => b.id - a.id)

  const changeStatus = async (row: OpsRequest, status: number, notes?: string) => {
    setBusyId(row.id)
    setActionError(null)
    try {
      await api(`/solicitudes/${row.id}/estado`, { method: 'PUT', body: { status, notes: notes || null } })
      setModal(null)
      setNotice(`${folio(row.id)}: estado actualizado.`)
      onReload()
    } catch (error) {
      setModal(null)
      setNotice(null)
      setActionError(errorMessage(error))
      onReload() // por si otro usuario ya la cambió
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex animate-rise flex-wrap items-end justify-between gap-4 px-2">
        <div>
          <p className="text-sm font-bold text-primary">Operaciones</p>
          <h1 className="font-heading text-3xl font-extrabold">Solicitudes recibidas</h1>
          <p className="text-muted">Solicitudes que envía Comercial, con el presupuesto disponible para el proveedor.</p>
        </div>
        <div className="flex items-center gap-3">          
          <button type="button" onClick={onReload} className={btnGhost}>
            Actualizar
          </button>
        </div>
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

      <div role="group" aria-label="Estado de las solicitudes" className="flex flex-wrap gap-2 px-1">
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

      <section className="animate-rise overflow-hidden rounded-card bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left">
            <caption className="sr-only">Solicitudes recibidas</caption>
            <thead className="bg-surface-2 text-sm text-muted">
              <tr>
                {['Folio', 'Cliente', 'Servicios', 'Presupuesto proveedor', 'Cita', 'Solicitó', 'Estado'].map(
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
                    No hay solicitudes en esta bandeja.
                  </td>
                </tr>
              ) : (
                visible.map((row) => {
                  const busy = busyId === row.id
                  return (
                    <tr key={row.id} className="border-t border-line transition hover:bg-surface-2">
                      <td className="px-4 py-3 font-bold">{folio(row.id)}</td>
                      <td className="max-w-56 truncate px-4 py-3">{row.clientName ?? '—'}</td>
                      <td className="px-4 py-3">{row.lines.length}</td>
                      <td className="px-4 py-3 font-bold">
                        {row.budgets.map((b) => (
                          <span key={b.currency} className="block">
                            {money(b.amount, b.currency)}
                          </span>
                        ))}
                      </td>
                      <td className="px-4 py-3">{formatAppointment(row.appointmentDate)}</td>
                      <td className="px-4 py-3">{row.requestedBy ?? '—'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ${STATUS_TONE[row.status]}`}>
                          {STATUS_LABEL[row.status]}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/operaciones/solicitudes/${row.id}/documentos`}
                            aria-label={`Documentos de ${folio(row.id)}`}
                            title="Documentos"
                            className="flex size-11 items-center justify-center rounded-full text-primary transition hover:-translate-y-px hover:bg-tint-purple"
                          >
                            <Icon name="file" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setModal({ mode: 'details', row })}
                            aria-label={`Ver detalles de ${folio(row.id)}`}
                            title="Ver detalles"
                            className="flex size-11 items-center justify-center rounded-full text-primary transition hover:-translate-y-px hover:bg-tint-blue"
                          >
                            <Icon name="eye" />
                          </button>
                          {row.status === STATUS.Sent && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => changeStatus(row, STATUS.Sourcing)}
                              className={`${btnAccent} !px-5`}
                            >
                              Recibir
                            </button>
                          )}
                          {CAN_OPEN.includes(row.status) && (
                            <Link to={`/operaciones/solicitudes/${row.id}`} className={`${btnAccent} !px-5`}>
                              Abrir
                            </Link>
                          )}
                          {CAN_REJECT.includes(row.status) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setModal({ mode: 'reject', row })}
                              className={`${btnGhost} !px-5 !text-danger`}
                            >
                              Rechazar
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

      {modal?.mode === 'details' && (
        <Modal title={`Detalles de ${folio(modal.row.id)}`} onClose={() => setModal(null)}>
          <Details row={modal.row} ctx={ctx} />
          <div className="flex justify-end border-t border-line px-6 py-4 sm:px-8">
            <button type="button" onClick={() => setModal(null)} className={btnGhost}>
              Cerrar
            </button>
          </div>
        </Modal>
      )}

      {modal?.mode === 'reject' && (
        <ReasonModal
          title={`Rechazar ${folio(modal.row.id)}`}
          label="Motivo del rechazo"
          confirmLabel="Rechazar solicitud"
          danger
          busy={busyId === modal.row.id}
          onCancel={() => setModal(null)}
          onConfirm={(notes) => changeStatus(modal.row, STATUS.Rejected, notes)}
        />
      )}
    </div>
  )
}

function Details({ row, ctx }: { row: OpsRequest; ctx: LabelContext }) {
  const facts: [string, string][] = [
    ['Cliente', row.clientName ?? '—'],
    ['Operación', optionName(OPERATION_TYPES, row.operationType, '—')],
    ['Cita', formatAppointment(row.appointmentDate)],
    ['Domicilio de entrega', row.deliveryAddress ?? '—'],
    ['Contacto', row.contact ?? '—'],
    ['Booking / BL / Pedimento', [row.booking, row.billOfLading, row.customsDeclaration].map((v) => v ?? '—').join(' / ')],
    ['Solicitó', row.requestedBy ?? '—'],
    ['Enviada', formatDate(row.sentDate)],
    ['Estado', STATUS_LABEL[row.status]],
  ]

  return (
    <div className="flex flex-col gap-5 px-6 py-6 sm:px-8">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm font-bold text-muted">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="overflow-x-auto rounded-block border border-line">
        <table className="w-full min-w-max text-left text-sm">
          <caption className="sr-only">Servicios de la solicitud</caption>
          <thead className="bg-surface-2 text-muted">
            <tr>
              {['Servicio', 'Cant.', 'Contenedores', 'Presupuesto unitario', 'Subtotal'].map((h) => (
                <th key={h} scope="col" className="px-3 py-2 font-extrabold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {row.lines.map((line, i) => (
              <tr key={i} className="border-t border-line">
                <td className="max-w-64 px-3 py-2">
                  {serviceLabel(line, ctx)}
                  <span className="ml-2 rounded-full bg-tint-blue px-2 text-xs font-bold text-primary-dark">
                    {line.transportationServiceId !== null ? 'Transporte' : 'Operaciones'}
                  </span>
                  {line.notes && <span className="block text-muted">{line.notes}</span>}
                </td>
                <td className="px-3 py-2">{line.quantity}</td>
                <td className="max-w-48 px-3 py-2">{line.containers.map((c) => containerLabel(c.number)).join(', ') || '—'}</td>
                <td className="px-3 py-2">{money(line.unitCost, line.currency)}</td>
                <td className="px-3 py-2 font-bold">{money(line.quantity * line.unitCost, line.currency)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-line bg-surface-2">
              <th scope="row" colSpan={4} className="px-3 py-2 text-right font-extrabold">
                Presupuesto total para el proveedor
              </th>
              <td className="px-3 py-2 font-extrabold">{row.budgets.map((b) => money(b.amount, b.currency)).join(' + ')}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {row.notes && (
        <div>
          <p className="text-sm font-bold text-muted">Notas de Comercial</p>
          <p className="whitespace-pre-line">{row.notes}</p>
        </div>
      )}
      {row.operationsNotes && (
        <div>
          <p className="text-sm font-bold text-muted">Comentarios de Operaciones</p>
          <p className="whitespace-pre-line">{row.operationsNotes}</p>
        </div>
      )}
    </div>
  )
}
