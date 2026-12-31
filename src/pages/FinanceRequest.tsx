import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ChargesSection from '../components/requests/ChargesSection'
import ClientDocuments from '../components/requests/ClientDocuments'
import DocumentsSection from '../components/requests/DocumentsSection'
import { btnGhost, card, cardTitle } from '../components/ui'
import { errorMessage, useApi } from '../services/api'
import { containerLabel, folio, formatAppointment, money } from '../services/requests'
import type { FinanceRequest as Request } from '../services/requests'
import { REQUEST_DOCUMENTS } from '../services/requestExtras'
import type { AdditionalCharge, RequestDocument } from '../services/requestExtras'
import { OPERATION_TYPES, optionName } from '../services/tariffs'

interface Data {
  request: Request
  documents: RequestDocument[]
  charges: AdditionalCharge[]
}

/** Detalle de una solicitud cerrada, solo para consulta. */
export default function FinanceRequest() {
  const { id } = useParams()
  const api = useApi()
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api<Request>(`/solicitudes/finanzas/${id}`),
      api<RequestDocument[]>(`/solicitudes/${id}/documentos`),
      api<AdditionalCharge[]>(`/solicitudes/${id}/cargos`),
    ])
      .then(([request, documents, charges]) => {
        if (!cancelled) setData({ request, documents, charges })
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [api, id])

  const back = (
    <Link to="/finanzas/solicitudes" className={`${btnGhost} self-start`}>
      Volver a por facturar
    </Link>
  )

  if (!data)
    return (
      <>
        {back}
        {error ? (
          <p role="alert" className="font-bold text-danger-ink">
            {error}
          </p>
        ) : (
          <p className="text-muted">Cargando…</p>
        )}
      </>
    )

  const { request, documents, charges } = data
  const fields = [
    ['Razón social', request.legalName],
    ['RFC', request.rfc],
    ['Contacto', request.contact],
    ['Operación', optionName(OPERATION_TYPES, request.operationType, '—')],
    ['Cita', formatAppointment(request.appointmentDate)],
    ['Domicilio de entrega', request.deliveryAddress],
    ['Booking', request.booking],
    ['BL', request.billOfLading],
    ['Pedimento', request.customsDeclaration],
    ['Solicitó', request.requestedBy],
    ['Notas', request.notes],
  ]

  return (
    <>
      {back}
      <h1 className="font-heading text-3xl font-black">
        {folio(request.id)} · {request.clientName}
      </h1>

      <section className={`${card} animate-rise`}>
        <h2 className={`${cardTitle} mb-4`}>Datos para facturar</h2>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm font-bold text-muted">{label}</dt>
              <dd className="break-words">{value || '—'}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={`${card} animate-rise`}>
        <h2 className={`${cardTitle} mb-4`}>Contenedores</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {request.containers.map((c) => (
            <li key={c.id} className="rounded-block bg-surface-2 p-4">
              <p className="font-bold">{containerLabel(c)}</p>
              <p className="text-sm text-muted">
                {c.type ?? '—'} · {c.weightKg === null ? '—' : `${c.weightKg.toLocaleString('es-MX')} kg`}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${card} animate-rise`}>
        <h2 className={`${cardTitle} mb-4`}>Servicios</h2>
        <ul className="flex flex-col gap-3">
          {request.lines.map((line) => (
            <li key={line.id} className="flex flex-wrap justify-between gap-3 rounded-block bg-surface-2 p-4">
              <div>
                <p className="font-bold">{line.service}</p>
                <p className="text-sm text-muted">{line.containers.map(containerLabel).join(', ')}</p>
              </div>
              <p className="text-right">
                {line.quantity} × {money(line.unitPrice, line.currency)}
                <span className="block font-extrabold">{money(line.lineTotal, line.currency)}</span>
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-right font-extrabold">
          Total con cargos adicionales: {request.totals.map((t) => money(t.amount, t.currency)).join(' + ')}
        </p>
      </section>

      <ChargesSection
        requestId={request.id}
        charges={charges}
        currency={request.lines[0]?.currency ?? 1}
        canEdit={false}
        onChanged={() => {}}
      />
      <DocumentsSection
        path={`/solicitudes/${request.id}/documentos`}
        documents={documents}
        kinds={REQUEST_DOCUMENTS}
        canUpload={false}
        onChanged={() => {}}
      />
      <ClientDocuments clientId={request.clientId} />
    </>
  )
}
