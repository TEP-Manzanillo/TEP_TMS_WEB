import { useEffect, useState } from 'react'
import ClientDocuments from './ClientDocuments'
import Steps from './Steps'
import { btnAccent, btnGhost, btnPrimary, card, cardTitle } from '../ui'
import type { LabelContext } from '../../catalogs/types'
import { errorMessage, useApi } from '../../services/api'
import { folio, formatAppointment, money } from '../../services/requests'
import type { CommercialRequest } from '../../services/requests'
import { clientDocumentWarnings } from '../../services/requestExtras'
import type { RequestDocument } from '../../services/requestExtras'

/** Pasos 4 (documentos) y 5 (enviar) de un borrador ya guardado. Los documentos del cliente solo avisan. */
export default function DraftSteps({
  request,
  step,
  ctx,
  onStep,
  onSent,
}: {
  request: CommercialRequest
  step: 4 | 5
  ctx: LabelContext
  onStep: (step: number) => void
  onSent: () => void
}) {
  const api = useApi()
  const [documents, setDocuments] = useState<RequestDocument[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let cancelled = false
    api<RequestDocument[]>(`/clientes/${request.clientId}/documentos`)
      .then((docs) => {
        if (!cancelled) setDocuments(docs)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [api, request.clientId, step])

  const hasTariffs = request.lines.every((l) => l.clientFeeId !== null)

  const send = async () => {
    setSending(true)
    setError(null)
    try {
      await api(`/solicitudes/${request.id}/enviar`, { method: 'POST' })
      onSent()
    } catch (e) {
      setError(errorMessage(e))
      setSending(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="animate-rise px-2">
        <p className="text-sm font-bold text-primary">Comercial</p>
        <h1 className="font-heading text-3xl font-extrabold">{folio(request.id)}</h1>
        <p className="text-muted">{ctx.label('clientes', request.clientId)}</p>
      </header>

      <Steps current={step} max={5} onSelect={onStep} />

      {error && (
        <p role="alert" className="rounded-block bg-danger-tint px-5 py-3 text-sm font-bold text-danger-ink">
          {error}
        </p>
      )}

      {step === 4 ? (
        <ClientDocuments clientId={request.clientId} />
      ) : !documents ? (
        !error && <p className={`${card} text-center font-semibold text-muted`}>Cargando documentos…</p>
      ) : (
        <section className={`${card} animate-rise`}>
          <h2 className={`${cardTitle} mb-4`}>Revisar y enviar</h2>
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-sm font-bold text-muted">Cita</dt>
              <dd>{formatAppointment(request.appointmentDate)}</dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-muted">Contenedores / servicios</dt>
              <dd>
                {request.containers.length} / {request.lines.length}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-muted">Precio de venta</dt>
              <dd className="font-bold">{request.totals.map((t) => money(t.price, t.currency)).join(' + ')}</dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-muted">Documentos del cliente</dt>
              <dd>{documents.length}</dd>
            </div>
          </dl>
          {clientDocumentWarnings(documents).map((warning) => (
            <p key={warning} className="mt-4 text-sm font-bold text-warn-ink">
              {warning}
            </p>
          ))}
          {!hasTariffs && (
            <p className="mt-4 text-sm font-bold text-warn-ink">Para enviar, todos los servicios necesitan tarifa.</p>
          )}
        </section>
      )}

      <div className="flex flex-wrap justify-end gap-3 px-2 pb-4">
        <button type="button" onClick={() => onStep(step - 1)} className={btnGhost}>
          Anterior
        </button>
        {step === 4 ? (
          <button type="button" onClick={() => onStep(5)} className={btnPrimary}>
            Siguiente
          </button>
        ) : (
          <button
            type="button"
            disabled={sending || !hasTariffs}
            onClick={() => void send()}
            className={btnAccent}
          >
            {sending ? 'Enviando…' : 'Enviar a Operaciones'}
          </button>
        )}
      </div>
    </div>
  )
}
