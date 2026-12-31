import { useEffect, useState } from 'react'
import DocumentsSection from './DocumentsSection'
import { hasRole, useRoles } from '../../auth/roles'
import { errorMessage, useApi } from '../../services/api'
import { CLIENT_DOCUMENTS, clientDocumentWarnings } from '../../services/requestExtras'
import type { RequestDocument } from '../../services/requestExtras'

/** Documentos de alta de un cliente, con avisos de lo que falta o toca renovar. No detienen ningún proceso. */
export default function ClientDocuments({ clientId }: { clientId: number }) {
  const api = useApi()
  const roles = useRoles()
  const [documents, setDocuments] = useState<RequestDocument[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const path = `/clientes/${clientId}/documentos`

  useEffect(() => {
    let cancelled = false
    api<RequestDocument[]>(path)
      .then((result) => {
        if (cancelled) return
        setDocuments(result)
        setError(null)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [api, path, version])

  if (error)
    return (
      <p role="alert" className="rounded-block bg-danger-tint px-5 py-3 text-sm font-bold text-danger-ink">
        {error}
      </p>
    )
  if (!documents) return <p className="px-5 py-3 font-semibold text-muted">Cargando documentos del cliente…</p>

  return (
    <DocumentsSection
      title="Documentos del cliente"
      path={path}
      documents={documents}
      kinds={CLIENT_DOCUMENTS}
      canUpload={hasRole(roles, 'Comercial')}
      onChanged={() => setVersion((v) => v + 1)}
    >
      {clientDocumentWarnings(documents).map((warning) => (
        <p key={warning} role="status" className="mb-3 rounded-block bg-warn-tint px-5 py-3 text-sm font-bold text-warn-ink">
          {warning}
        </p>
      ))}
    </DocumentsSection>
  )
}
