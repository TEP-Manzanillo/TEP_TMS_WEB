import { useState } from 'react'
import { Link } from 'react-router-dom'
import { btnGhost, card, fieldBase } from '../components/ui'
import { folio, formatAppointment, money, useRequestList } from '../services/requests'
import type { FinanceRequest } from '../services/requests'
import { OPERATION_TYPES, optionName } from '../services/tariffs'

/** Solicitudes que Operaciones ya cerró: listas para facturar. */
export default function FinanceRequests() {
  const { rows, error, reload } = useRequestList<FinanceRequest>('/solicitudes/finanzas', 30_000)
  const [search, setSearch] = useState('')

  const term = search.trim().toLowerCase()
  const visible = rows?.filter((r) =>
    [folio(r.id), r.clientName, r.legalName, r.rfc, r.booking, r.billOfLading, r.customsDeclaration, ...r.containers.map((c) => c.number)]
      .some((v) => v?.toLowerCase().includes(term)),
  )

  return (
    <>
      <h1 className="font-heading text-3xl font-black">Por facturar</h1>

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-block bg-danger-tint px-5 py-3 font-bold text-danger-ink">
          {error}
          <button type="button" onClick={reload} className={btnGhost}>
            Reintentar
          </button>
        </div>
      )}

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Buscar solicitudes"
        placeholder="Buscar por folio, cliente, RFC, booking, BL, pedimento o contenedor"
        className={fieldBase}
      />

      {!visible ? (
        !error && <p className="text-muted">Cargando…</p>
      ) : visible.length === 0 ? (
        <p className={`${card} text-center text-muted`}>
          {term ? 'Ninguna solicitud coincide con la búsqueda.' : 'No hay solicitudes por facturar.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((r) => (
            <li key={r.id} className={`${card} flex animate-rise flex-wrap items-center gap-4`}>
              <div className="min-w-56 flex-1">
                <p className="font-heading text-lg font-extrabold">
                  {folio(r.id)} · {r.clientName}
                </p>
                <p className="text-sm text-muted">
                  {optionName(OPERATION_TYPES, r.operationType, '—')} · Cita: {formatAppointment(r.appointmentDate)}
                </p>
                <p className="text-sm text-muted">
                  Booking: {r.booking ?? '—'} · BL: {r.billOfLading ?? '—'} · Pedimento: {r.customsDeclaration ?? '—'}
                </p>
              </div>
              <p className="text-right font-extrabold">
                {r.totals.map((t) => (
                  <span key={t.currency} className="block">
                    {money(t.amount, t.currency)}
                  </span>
                ))}
              </p>
              <Link to={`/finanzas/solicitudes/${r.id}`} aria-label={`Ver ${folio(r.id)}`} className={btnGhost}>
                Ver detalle
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
