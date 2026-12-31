import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AddServiceModal from './AddServiceModal'
import ChargesSection from './ChargesSection'
import MissingNumbers from './MissingNumbers'
import Icon from '../Icon'
import Modal from '../Modal'
import { btnAccent, btnGhost, btnPrimary, card, cardTitle } from '../ui'
import { hasRole, useRoles } from '../../auth/roles'
import { errorMessage, useApi } from '../../services/api'
import { STATUS, formatDateTime } from '../../services/requests'
import { POD_DOCUMENT, REQUEST_DOCUMENTS } from '../../services/requestExtras'
import type { AdditionalCharge, RequestDocument, RequestLog } from '../../services/requestExtras'
import type { RequestContainer } from '../../services/requests'

interface Extras {
  documents: RequestDocument[]
  charges: AdditionalCharge[]
  logs: RequestLog[]
}

/** Estados en los que ya no se agregan servicios ni cambian los cargos. */
const FINISHED: number[] = [STATUS.Closed, STATUS.Completed, STATUS.Rejected, STATUS.Cancelled]

/** Acceso a documentos, cargos, servicios agregados y cierre de una solicitud. La API valida los mismos permisos. */
export default function RequestExtras({
  requestId,
  status,
  currency,
  containers,
  freightIds,
  onChanged,
}: {
  requestId: number
  status: number
  currency: number
  containers: RequestContainer[]
  freightIds: number[]
  /** La solicitud cambió (servicio agregado o cierre): la pantalla debe recargarla. */
  onChanged: () => void
}) {
  const api = useApi()
  const section = useLocation().pathname.split('/')[1]
  const roles = useRoles()
  const isOperations = hasRole(roles, 'Operaciones')
  const [data, setData] = useState<Extras | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [modal, setModal] = useState<'service' | 'finish' | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    const path = `/solicitudes/${requestId}`
    Promise.all([
      api<RequestDocument[]>(`${path}/documentos`),
      api<AdditionalCharge[]>(`${path}/cargos`),
      api<RequestLog[]>(`${path}/historial`),
    ])
      .then(([documents, charges, logs]) => {
        if (cancelled) return
        setData({ documents, charges, logs })
        setError(null)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [api, requestId, status, version])

  const reload = () => setVersion((v) => v + 1)

  const changed = () => {
    setModal(null)
    reload()
    onChanged()
  }

  const finish = async () => {
    setBusy(true)
    try {
      await api(`/solicitudes/${requestId}/finalizar`, { method: 'POST' })
      changed()
    } catch (e) {
      setModal(null)
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  // Operaciones no agrega servicios, solo cargos adicionales.
  const canAddService = hasRole(roles, 'Comercial') && status !== STATUS.Draft && !FINISHED.includes(status)
  // Sin flete no hay viajes que la dejen Entregada: se finaliza desde Proveedor asignado.
  const canFinish = isOperations && (status === STATUS.Delivered || (status === STATUS.Assigned && freightIds.length === 0))
  const hasPod = data?.documents.some((d) => d.type === POD_DOCUMENT) ?? false

  return (
    <>
      {error && (
        <p role="alert" className="rounded-block bg-danger-tint px-5 py-3 text-sm font-bold text-danger-ink">
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3 px-2">
        <Link to={`/${section}/solicitudes/${requestId}/documentos`} className={btnGhost}>
          <Icon name="file" />
          Documentos{data ? ` (${data.documents.filter((d) => REQUEST_DOCUMENTS.includes(d.type)).length})` : ''}
        </Link>
        {canAddService && (
          <button type="button" onClick={() => setModal('service')} className={btnGhost}>
            <Icon name="plus" />
            Agregar servicio
          </button>
        )}
        {canFinish && (
          <button
            type="button"
            disabled={!hasPod}
            aria-describedby={hasPod ? undefined : 'pod-required'}
            onClick={() => setModal('finish')}
            className={btnAccent}
          >
            Finalizar orden
          </button>
        )}
      </div>

      {!FINISHED.includes(status) && (
        <MissingNumbers requestId={requestId} containers={containers} onSaved={changed} />
      )}

      {canFinish && data && !hasPod && (
        <p id="pod-required" className="px-2 text-right text-sm font-bold text-muted">
          Adjunta el POD (evidencia de entrega) para poder finalizar.
        </p>
      )}

      {data && (
        <>
          <ChargesSection
            requestId={requestId}
            charges={data.charges}
            currency={currency}
            canEdit={isOperations && !FINISHED.includes(status)}
            onChanged={reload}
          />
          {data.logs.length > 0 && (
            <section className={`${card} animate-rise`}>
              <h2 className={`${cardTitle} mb-4`}>Historial de la orden</h2>
              <ul className="flex flex-col gap-2">
                {data.logs.map((log) => (
                  <li key={log.id} className="flex flex-wrap justify-between gap-2 text-sm">
                    <span className="min-w-0 flex-1">{log.message}</span>
                    <span className="text-muted">
                      {log.createdBy} · {formatDateTime(log.createdDate)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {modal === 'service' && (
        <AddServiceModal
          containers={containers} freightIds={freightIds} requestId={requestId} status={status} onClose={() => setModal(null)} onAdded={changed} />
      )}
      {modal === 'finish' && (
        <Modal title="Finalizar orden" onClose={() => setModal(null)}>
          <p className="px-6 py-4 sm:px-8">
            La orden quedará Cerrada: ya no se podrán cambiar sus viajes, servicios ni cargos.
          </p>
          <div className="flex justify-end gap-3 px-6 pb-5 sm:px-8">
            <button type="button" onClick={() => setModal(null)} className={btnGhost}>
              Cancelar
            </button>
            <button type="button" disabled={busy} onClick={() => void finish()} className={btnPrimary}>
              Finalizar
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
