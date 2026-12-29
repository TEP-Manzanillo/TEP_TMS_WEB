import { useState } from 'react'
import type { FormEvent } from 'react'
import Icon from '../Icon'
import Modal from '../Modal'
import ContainerFields from './ContainerFields'
import ServiceLineFields from './ServiceLineFields'
import { btnAccent, btnGhost, btnPrimary } from '../ui'
import { errorMessage, useApi } from '../../services/api'
import { STATUS, containerLabel, useLookups } from '../../services/requests'
import type { RequestContainer } from '../../services/requests'
import { containerError, containerPayload, lineError, linePayload, newContainer, newLine } from '../../services/serviceLines'
import type { ContainerForm } from '../../services/serviceLines'

/** Agrega un servicio a una solicitud ya enviada; el precio sale de la tarifa del cliente. */
export default function AddServiceModal({
  requestId,
  status,
  containers,
  hasFreight,
  onClose,
  onAdded,
}: {
  requestId: number
  status: number
  containers: RequestContainer[]
  hasFreight: boolean
  onClose: () => void
  onAdded: () => void
}) {
  const api = useApi()
  const { lookups, ctx, lookupError } = useLookups()
  const [line, setLine] = useState(newLine)
  const [added, setAdded] = useState<ContainerForm[]>([])
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const choices = [
    ...containers.map((c) => ({ key: String(c.id), label: containerLabel(c.number) })),
    ...added.map((c, i) => ({ key: c.key, label: c.number || `Nuevo ${i + 1}` })),
  ]

  const submit = async (confirmReopen: boolean) => {
    const found = lineError(line) ?? added.map(containerError).find((e) => e !== null) ?? null
    if (found) return setError(found)
    // Un flete en una orden entregada la regresa a En tránsito: se pide confirmar.
    if (status === STATUS.Delivered && line.transportationServiceId && !confirmReopen) return setConfirming(true)

    const selected = line.containerKeys ?? choices.map((c) => c.key)
    setBusy(true)
    setError(null)
    try {
      await api(`/solicitudes/${requestId}/servicios`, {
        method: 'POST',
        body: {
          line: linePayload(line),
          containerIds: containers.filter((c) => selected.includes(String(c.id))).map((c) => c.id),
          newContainers: added.filter((c) => selected.includes(c.key)).map(containerPayload),
          confirmReopen,
        },
      })
      onAdded()
    } catch (e) {
      setConfirming(false)
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void submit(false)
  }

  return (
    <Modal title="Agregar servicio" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex max-h-[70svh] flex-col gap-4 overflow-y-auto px-6 py-6 sm:px-8">
          {lookups && ctx ? (
            <>
              <ServiceLineFields
                line={line}
                freightTaken={hasFreight}
                containers={choices}
                lookups={lookups}
                ctx={ctx}
                onChange={(patch) => {
                  setLine((l) => ({ ...l, ...patch }))
                  setError(null)
                  setConfirming(false)
                }}
              />
              {added.map((c) => (
                <div key={c.key} className="rounded-block border border-line p-4">
                  <ContainerFields
                    container={c}
                    lookups={lookups}
                    ctx={ctx}
                    onChange={(patch) => setAdded((list) => list.map((x) => (x.key === c.key ? { ...x, ...patch } : x)))}
                  />
                </div>
              ))}
              <button type="button" onClick={() => setAdded((list) => [...list, newContainer()])} className={`${btnGhost} self-start`}>
                <Icon name="plus" />
                Contenedor nuevo
              </button>
            </>
          ) : (
            <p className="text-muted">{lookupError ?? 'Cargando…'}</p>
          )}
          {error && (
            <p role="alert" className="font-semibold text-danger-ink">
              {error}
            </p>
          )}
          {confirming && (
            <p role="alert" className="rounded-block bg-warn-tint px-4 py-3 font-bold text-warn-ink">
              La orden volverá a En tránsito.
            </p>
          )}
        </div>
        <div className="flex justify-end gap-3 border-t border-line px-6 py-4 sm:px-8">
          <button type="button" onClick={onClose} className={btnGhost}>
            Cancelar
          </button>
          {confirming ? (
            <button type="button" disabled={busy} onClick={() => void submit(true)} className={btnAccent}>
              Confirmar y agregar
            </button>
          ) : (
            <button type="submit" disabled={busy || !lookups} className={btnPrimary}>
              Agregar servicio
            </button>
          )}
        </div>
      </form>
    </Modal>
  )
}
