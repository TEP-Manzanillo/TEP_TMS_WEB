import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import ClientDocuments from '../components/requests/ClientDocuments'
import DocumentsSection from '../components/requests/DocumentsSection'
import { btnGhost, card } from '../components/ui'
import { hasRole, useRoles } from '../auth/roles'
import { errorMessage, useApi } from '../services/api'
import { STATUS, folio } from '../services/requests'
import { REQUEST_DOCUMENTS } from '../services/requestExtras'
import type { RequestDocument } from '../services/requestExtras'

/** Vista de los documentos de una solicitud; se abre desde Comercial o desde Operaciones. */
export default function RequestDocuments() {
  const requestId = Number(useParams().id)
  const operations = useLocation().pathname.startsWith('/operaciones')
  const api = useApi()
  const roles = useRoles()
  const [data, setData] = useState<{ status: number; clientId: number; documents: RequestDocument[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api<{ status: number; clientId: number }>(operations ? `/solicitudes/operaciones/${requestId}` : `/solicitudes/${requestId}`),
      api<RequestDocument[]>(`/solicitudes/${requestId}/documentos`),
    ])
      .then(([request, documents]) => {
        if (cancelled) return
        setData({ status: request.status, clientId: request.clientId, documents })
        setError(null)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [api, requestId, operations, version])

  return (
    <div className="flex flex-col gap-4">
      <header className="flex animate-rise flex-wrap items-end justify-between gap-4 px-2">
        <h1 className="font-heading text-3xl font-extrabold">Documentos · {folio(requestId)}</h1>
        <Link to={`/${operations ? 'operaciones' : 'comercial'}/solicitudes/${requestId}`} className={btnGhost}>
          Ver solicitud
        </Link>
      </header>

      {error && (
        <p role="alert" className="rounded-block bg-danger-tint px-5 py-3 text-sm font-bold text-danger-ink">
          {error}
        </p>
      )}

      {data ? (
        <>
          <DocumentsSection
            path={`/solicitudes/${requestId}/documentos`}
            documents={data.documents}
            kinds={REQUEST_DOCUMENTS}
            canUpload={operations && hasRole(roles, 'Operaciones') && data.status !== STATUS.Rejected && data.status !== STATUS.Cancelled}
            onChanged={() => setVersion((v) => v + 1)}
          />
          {!operations && <ClientDocuments clientId={data.clientId} />}
        </>
      ) : (
        !error && <p className={`${card} text-center font-semibold text-muted`}>Cargando documentos…</p>
      )}
    </div>
  )
}
