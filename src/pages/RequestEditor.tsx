import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import ContainerGroup from '../components/requests/ContainerGroup'
import ContainerSummary from '../components/requests/ContainerSummary'
import DraftSteps from '../components/requests/DraftSteps'
import RequestExtras from '../components/requests/RequestExtras'
import ServiceLineFields from '../components/requests/ServiceLineFields'
import Steps from '../components/requests/Steps'
import { btnGhost, btnPrimary, card, cardTitle, fieldBase, fieldLabel } from '../components/ui'
import type { LabelContext, Row } from '../catalogs/types'
import { errorMessage, useApi } from '../services/api'
import { STATUS, STATUS_LABEL, folio, money, useLookups } from '../services/requests'
import type { CommercialRequest, PricedLine } from '../services/requests'
import {
  containerError,
  containerIndexes,
  containerPayload,
  lineError,
  linePayload,
  newLine,
  num,
  toContainerForm,
  toLineForm,
} from '../services/serviceLines'
import type { ContainerForm, LineForm } from '../services/serviceLines'
import { OPERATION_TYPES } from '../services/tariffs'
import { applyGroup, newGroup, toGroups } from '../services/containerGroups'
import type { GroupForm } from '../services/containerGroups'

interface FormState {
  clientId: string
  operationType: string
  appointmentDate: string
  deliveryAddressId: string
  booking: string
  billOfLading: string
  customsDeclaration: string
  notes: string
  groups: GroupForm[]
  containers: ContainerForm[]
  lines: LineForm[]
}

function initialForm(r: CommercialRequest | null): FormState {
  const { groups, containers } = toGroups(r?.containers.map(toContainerForm) ?? [])
  return {
    clientId: r ? String(r.clientId) : '',
    operationType: r ? String(r.operationType) : '',
    appointmentDate: r?.appointmentDate?.slice(0, 16) ?? '',
    deliveryAddressId: String(r?.deliveryAddressId ?? ''),
    booking: r?.booking ?? '',
    billOfLading: r?.billOfLading ?? '',
    customsDeclaration: r?.customsDeclaration ?? '',
    notes: r?.notes ?? '',
    groups,
    containers,
    lines: r ? r.lines.map((l) => toLineForm(l, containers)) : [newLine()],
  }
}

function headerError(form: FormState): string | null {
  if (!form.clientId) return 'Elige el cliente.'
  return form.operationType ? null : 'Elige el tipo de operación.'
}

function containersError(form: FormState): string | null {
  if (form.containers.length === 0) return 'Agrega al menos un contenedor.'
  for (const [i, group] of form.groups.entries()) {
    const rows = form.containers.filter((c) => c.groupKey === group.key)
    for (const [j, c] of rows.entries()) {
      const error = containerError(c)
      if (error) return `Grupo ${i + 1}, contenedor ${j + 1}: ${error}`
    }
  }
  return null
}

function formError(form: FormState): string | null {
  const basic = headerError(form) ?? containersError(form)
  if (basic) return basic
  if (!form.appointmentDate && form.lines.some((l) => l.transportationServiceId))
    return 'La fecha y hora de cita son obligatorias cuando hay flete (paso 1).'
  for (const [i, l] of form.lines.entries()) {
    const error = lineError(l)
    if (error) return `Servicio ${i + 1}: ${error}`
  }
  return null
}

/** Tarifa y precio de cada servicio según lo capturado; los calcula el servidor. */
function usePrices(form: FormState, requestId: number | null, enabled: boolean) {
  const api = useApi()
  const key = JSON.stringify({
    requestId,
    clientId: Number(form.clientId),
    operationType: num(form.operationType),
    appointmentDate: form.appointmentDate || null,
    containers: form.containers.map((c) => ({
      containerTypeId: c.isLooseCargo ? null : num(c.containerTypeId),
      weightKg: Number(c.weightKg) > 0 ? Number(c.weightKg) : null,
    })),
    lines: form.lines.map((l) => ({
      ...linePayload(l),
      notes: null,
      // Sin contenedores elegidos no hay precio que mostrar.
      ...(l.containerKeys?.length === 0 && { transportationServiceId: null, commercialServiceId: null }),
      containerIndexes: containerIndexes(l, form.containers),
    })),
  })
  const [result, setResult] = useState<{ key: string; lines?: (PricedLine | null)[]; error?: string } | null>(null)

  useEffect(() => {
    const body = JSON.parse(key) as { clientId: number }
    if (!enabled || !body.clientId) return
    let cancelled = false
    const timer = setTimeout(() => {
      api<(PricedLine | null)[]>('/solicitudes/precios', { method: 'POST', body })
        .then((lines) => {
          if (!cancelled) setResult({ key, lines })
        })
        .catch((e: unknown) => {
          if (!cancelled) setResult({ key, error: errorMessage(e) })
        })
    }, 350)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [api, key, enabled])

  return result?.key === key ? result : null
}

/** Alta y edición de una solicitud (solo en borrador); en otros estados se muestra de solo lectura. */
export default function RequestEditor() {
  const { id } = useParams()
  const { lookups, ctx, lookupError } = useLookups()

  if (!lookups || !ctx) {
    return (
      <div className={`${card} text-center`}>
        {lookupError ? (
          <p role="alert" className="font-bold text-danger-ink">
            {lookupError}
          </p>
        ) : (
          <p className="font-semibold text-muted">Cargando…</p>
        )}
      </div>
    )
  }

  return <EditorLoader key={id ?? 'nueva'} id={id ? Number(id) : null} lookups={lookups} ctx={ctx} />
}

/** Los domicilios se leen aparte porque dependen del cliente. */
function useClientAddresses() {
  const api = useApi()
  const [addresses, setAddresses] = useState<Row[]>([])

  useEffect(() => {
    let cancelled = false
    api<Row[]>('/domicilios-clientes')
      .then((rows) => {
        if (!cancelled) setAddresses(rows)
      })
      .catch(() => {
        // Son opcionales: sin ellos se puede capturar la solicitud.
      })
    return () => {
      cancelled = true
    }
  }, [api])

  return addresses
}

function EditorLoader({ id, lookups, ctx }: { id: number | null; lookups: Record<string, Row[]>; ctx: LabelContext }) {
  const api = useApi()
  const [request, setRequest] = useState<CommercialRequest | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()

  useEffect(() => {
    if (id === null) return
    let cancelled = false
    api<CommercialRequest>(`/solicitudes/${id}`)
      .then((r) => {
        if (!cancelled) setRequest(r)
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [api, id, version])

  if (loadError || (id !== null && !request))
    return (
      <div className={`${card} text-center`}>
        {loadError ? (
          <>
            <p role="alert" className="font-bold text-danger-ink">
              {loadError}
            </p>
            <Link to="/comercial/solicitudes" className={`${btnGhost} mt-4`}>
              Volver a solicitudes
            </Link>
          </>
        ) : (
          <p className="font-semibold text-muted">Cargando solicitud…</p>
        )}
      </div>
    )

  const draft = request === null || request.status === STATUS.Draft
  const step = request && draft ? Number(params.get('paso')) : 1
  // Un F5 en una solicitud nueva pierde lo capturado: siempre empieza en el primer paso.
  const initialSection = step === 2 || step === 3 ? step : 1
  const goTo = (next: number) => setParams({ paso: String(next) }, { replace: true })

  if (request && (step === 4 || step === 5))
    return (
      <DraftSteps
        request={request}
        step={step}
        ctx={ctx}
        onStep={goTo}
        onSent={() =>
          navigate('/comercial/solicitudes', { state: { notice: `${folio(request.id)}: enviada a Operaciones.` } })
        }
      />
    )

  return (
    <>
      {/* La clave vuelve a llenar el formulario cuando se agrega un servicio. */}
      <EditorForm
        key={`${request?.status}-${request?.lines.length}-${request?.containers.map((c) => c.number).join()}`}
        initialSection={initialSection}
        request={request}
        lookups={lookups}
        ctx={ctx}
        onSaved={(saved) => {
          if (!request) return navigate(`/comercial/solicitudes/${saved.id}?paso=4`, { replace: true })
          setRequest(saved)
          goTo(4)
        }}
      />
      {request && !draft && (
        <RequestExtras
          requestId={request.id}
          status={request.status}
          currency={request.totals[0]?.currency ?? 1}
          containers={request.containers}
          hasFreight={request.lines.some((l) => l.transportationServiceId !== null)}
          onChanged={() => setVersion((v) => v + 1)}
        />
      )}
    </>
  )
}

const input = `${fieldBase} min-h-11 rounded-full`

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className={fieldLabel}>
        {label} {required && <span className="text-danger">*</span>}
      </span>
      {children}
    </label>
  )
}

const removeButton =
  'flex size-11 items-center justify-center rounded-full text-danger transition hover:-translate-y-px hover:bg-danger-tint'

function EditorForm({
  request,
  lookups,
  ctx,
  initialSection,
  onSaved,
}: {
  request: CommercialRequest | null
  lookups: Record<string, Row[]>
  ctx: LabelContext
  initialSection: number
  onSaved: (saved: CommercialRequest) => void
}) {
  const api = useApi()
  const navigate = useNavigate()
  const readOnly = request !== null && request.status !== STATUS.Draft
  const addresses = useClientAddresses()

  const [form, setForm] = useState(() => initialForm(request))
  const [saving, setSaving] = useState(false)
  const [section, setSection] = useState(initialSection)
  const [error, setError] = useState<string | null>(null)
  const update = (patch: Partial<FormState>) => {
    setForm((f) => ({ ...f, ...patch }))
    setError(null)
  }

  const prices = usePrices(form, request?.id ?? null, !readOnly && form.containers.length > 0)
  // Enviada: se muestra el precio pactado que quedó guardado.
  const priced = form.lines.map((_, i) => (readOnly ? request.lines[i] : (prices?.lines?.[i] ?? null)))
  // Las solicitudes anteriores al tarifario tienen precio pero no tarifa.
  const ready = priced.every((p) => p && (p.clientFeeId || (readOnly && p.unitPrice > 0)))

  const totals = new Map<number, { cost: number; price: number }>()
  for (const p of priced) {
    if (!p) continue
    const t = totals.get(p.currency) ?? { cost: 0, price: 0 }
    totals.set(p.currency, { cost: t.cost + p.unitCost * p.quantity, price: t.price + p.lineTotal })
  }

  const choices = form.containers.map((c, i) => ({
    key: c.key,
    label: c.isLooseCargo ? `Carga suelta ${i + 1}` : c.number || `Contenedor ${i + 1}`,
  }))

  const forClient = (rows: Row[], current: string) =>
    rows.filter((r) => String(r.clientId) === form.clientId && (r.isActive !== false || String(r.id) === current))

  const removeContainers = (keys: string[]) =>
    update({
      containers: form.containers.filter((c) => !keys.includes(c.key)),
      lines: form.lines.map((l) => ({ ...l, containerKeys: l.containerKeys?.filter((k) => !keys.includes(k)) ?? null })),
    })

  const changeGroup = (group: GroupForm, patch: Partial<GroupForm>) => {
    const next = { ...group, ...patch }
    update({
      groups: form.groups.map((g) => (g.key === group.key ? next : g)),
      containers: applyGroup(form.containers, next),
    })
  }

  const setWeight = (group: GroupForm, key: string, weightKg: string) =>
    update({
      containers: form.containers.map((c) =>
        c.key === key ? { ...c, weightKg, weightEdited: weightKg !== group.weightKg } : c,
      ),
    })

  const persist = async (): Promise<CommercialRequest | null> => {
    const found = formError(form)
    setError(found)
    if (found) return null

    const body = {
      clientId: Number(form.clientId),
      operationType: Number(form.operationType),
      appointmentDate: form.appointmentDate || null,
      deliveryAddressId: num(form.deliveryAddressId),
      booking: form.booking,
      billOfLading: form.billOfLading,
      customsDeclaration: form.customsDeclaration,
      notes: form.notes,
      containers: form.containers.map(containerPayload),
      lines: form.lines.map((l) => ({ ...linePayload(l), containerIndexes: containerIndexes(l, form.containers) })),
    }

    setSaving(true)
    try {
      return request
        ? await api<CommercialRequest>(`/solicitudes/${request.id}`, { method: 'PUT', body })
        : await api<CommercialRequest>('/solicitudes', { method: 'POST', body })
    } catch (e) {
      setError(errorMessage(e))
      setSaving(false)
      return null
    }
  }

  // Guarda el borrador antes de salir, para no perder lo capturado.
  const createTariff = async (line: LineForm) => {
    const saved = await persist()
    if (!saved) return
    const query = new URLSearchParams({ clientId: form.clientId, solicitud: String(saved.id) })
    if (line.transportationServiceId) query.set('transportationServiceId', line.transportationServiceId)
    if (line.commercialServiceId) query.set('commercialServiceId', line.commercialServiceId)
    navigate(`/tarifas/nueva?${query}`)
  }

  /** Avanza de sección; el borrador se guarda al terminar Servicios (la API pide contenedores y servicios juntos). */
  const next = () => {
    if (section === 3)
      return void persist().then((saved) => {
        if (saved) onSaved(saved)
      })
    const found = section === 1 ? headerError(form) : containersError(form)
    setError(found)
    if (!found) setSection(section + 1)
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!readOnly) next()
  }

  const goBack = (to: number) => {
    setError(null)
    setSection(to)
  }

  const shows = (step: number) => readOnly || section === step
  const taken = new Set(form.containers.filter((c) => !c.isLooseCargo && c.number).map((c) => c.number))

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <header className="flex animate-rise flex-wrap items-end justify-between gap-4 px-2">
        <div>
          <p className="text-sm font-bold text-primary">Comercial</p>
          <h1 className="font-heading text-3xl font-extrabold">{request ? folio(request.id) : 'Nueva solicitud'}</h1>
          <p className="text-muted">
            {request ? `Estado: ${STATUS_LABEL[request.status]}` : 'Captura contenedores y servicios; el precio sale de la tarifa del cliente.'}
          </p>
        </div>
        <Link to="/comercial/solicitudes" className={btnGhost}>
          Volver
        </Link>
      </header>

      {!readOnly && <Steps current={section} max={section} onSelect={goBack} />}

      {readOnly && (
        <p role="status" className="rounded-full bg-tint-blue px-5 py-3 text-sm font-bold text-primary-dark">
          Esta solicitud ya no es un borrador, por eso solo se puede consultar.
        </p>
      )}
      {request?.operationsNotes && (
        <p role="status" className="rounded-block bg-danger-tint px-5 py-3 text-sm font-bold text-danger-ink">
          Operaciones: {request.operationsNotes}
        </p>
      )}

      {shows(1) && (
        <fieldset disabled={readOnly || saving} className="contents">
        <section className={`${card} animate-rise`}>
          <h2 className={`${cardTitle} mb-5`}>Datos generales</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Cliente" required>
              <select
                value={form.clientId}
                onChange={(e) => update({ clientId: e.target.value, deliveryAddressId: '' })}
                className={input}
              >
                <option value="">Selecciona…</option>
                {lookups.clientes
                  .filter((c) => c.isActive !== false || String(c.id) === form.clientId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {ctx.label('clientes', c.id)}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Tipo de operación" required>
              <select value={form.operationType} onChange={(e) => update({ operationType: e.target.value })} className={input}>
                <option value="">Selecciona…</option>
                {OPERATION_TYPES.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Fecha y hora de cita" required={form.lines.some((l) => l.transportationServiceId !== '')}>
              <input
                type="datetime-local"
                value={form.appointmentDate}
                onChange={(e) => update({ appointmentDate: e.target.value })}
                className={input}
              />
            </Field>
            <Field label="Domicilio de entrega">
              <select value={form.deliveryAddressId} onChange={(e) => update({ deliveryAddressId: e.target.value })} className={input}>
                <option value="">Sin domicilio</option>
                {forClient(addresses, form.deliveryAddressId).map((a) => (
                  <option key={a.id} value={a.id}>
                    {String(a.name)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Booking">
              <input maxLength={50} value={form.booking} onChange={(e) => update({ booking: e.target.value })} className={input} />
            </Field>
            <Field label="BL">
              <input maxLength={50} value={form.billOfLading} onChange={(e) => update({ billOfLading: e.target.value })} className={input} />
            </Field>
            <Field label="Pedimento">
              <input
                maxLength={50}
                value={form.customsDeclaration}
                onChange={(e) => update({ customsDeclaration: e.target.value })}
                className={input}
              />
            </Field>
            <div className="sm:col-span-2 lg:col-span-3">
              <Field label="Notas para Operaciones">
                <textarea
                  value={form.notes}
                  maxLength={1000}
                  rows={3}
                  onChange={(e) => update({ notes: e.target.value })}
                  className={`${fieldBase} resize-y rounded-block py-3`}
                />
              </Field>
            </div>
          </div>
        </section>

        </fieldset>
      )}

      {shows(2) && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <fieldset disabled={saving} className="flex min-w-0 flex-col gap-4">
            {form.groups.map((group, index) => (
              <ContainerGroup
                key={group.key}
                index={index}
                group={group}
                rows={form.containers.filter((c) => c.groupKey === group.key)}
                containerTypes={lookups['tipos-contenedor']}
                cargoTypes={lookups['tipos-carga']}
                taken={taken}
                total={form.containers.length}
                readOnly={readOnly}
                onGroup={(patch) => changeGroup(group, patch)}
                onAdd={(rows) => update({ containers: [...form.containers, ...rows] })}
                onWeight={(key, weight) => setWeight(group, key, weight)}
                onRemove={removeContainers}
                onRemoveGroup={
                  form.groups.length > 1
                    ? () => {
                        const keys = form.containers.filter((c) => c.groupKey === group.key).map((c) => c.key)
                        update({
                          groups: form.groups.filter((g) => g.key !== group.key),
                          containers: form.containers.filter((c) => !keys.includes(c.key)),
                          lines: form.lines.map((l) => ({
                            ...l,
                            containerKeys: l.containerKeys?.filter((k) => !keys.includes(k)) ?? null,
                          })),
                        })
                      }
                    : undefined
                }
              />
            ))}
            {!readOnly && (
              <button
                type="button"
                onClick={() => update({ groups: [...form.groups, newGroup()] })}
                className="min-h-11 self-start rounded-full border-2 border-dashed border-line px-5 font-extrabold text-primary transition hover:-translate-y-px hover:border-primary"
              >
                + Agregar otro grupo
              </button>
            )}
          </fieldset>
          <ContainerSummary
            rows={form.containers}
            containerTypes={lookups['tipos-contenedor']}
            readOnly={readOnly}
            onContinue={next}
          />
        </div>
      )}

      {shows(3) && (
        <>
          <fieldset disabled={readOnly || saving} className="contents">
        <section className={`${card} animate-rise`}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className={cardTitle}>Servicios</h2>
            <button type="button" onClick={() => update({ lines: [...form.lines, newLine()] })} className={btnGhost}>
              <Icon name="plus" />
              Agregar servicio
            </button>
          </div>
          <ul className="flex flex-col gap-4">
            {form.lines.map((line, index) => {
              const price = priced[index]
              return (
                <li key={line.key} className="rounded-block border border-line p-4">
                  <ServiceLineFields
                    line={line}
                    freightTaken={
                      !line.transportationServiceId && form.lines.some((l) => l.key !== line.key && l.transportationServiceId)
                    }
                    containers={choices}
                    lookups={lookups}
                    ctx={ctx}
                    onChange={(patch) => update({ lines: form.lines.map((l) => (l.key === line.key ? { ...l, ...patch } : l)) })}
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div aria-live="polite" className="flex flex-wrap items-center gap-3">
                      {price && (price.clientFeeId !== null || price.unitPrice > 0) && (
                        <p>
                          <span className="font-bold">{money(price.unitPrice, price.currency)}</span>
                          <span className="text-muted">
                            {' '}
                            × {price.quantity} · margen {price.marginPercent.toFixed(2)} % ·{' '}
                          </span>
                          <span className="font-bold">{money(price.lineTotal, price.currency)}</span>
                        </p>
                      )}
                      {price && price.clientFeeId === null && price.unitPrice === 0 && (
                        <>
                          <span className="rounded-full bg-warn-tint px-3 py-1 text-sm font-bold text-warn-ink">Sin tarifa</span>
                          {!readOnly && (
                            <button type="button" onClick={() => void createTariff(line)} className={btnGhost}>
                              Crear tarifa
                            </button>
                          )}
                        </>
                      )}
                    </div>
                    {form.lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => update({ lines: form.lines.filter((l) => l.key !== line.key) })}
                        aria-label={`Quitar servicio ${index + 1}`}
                        className={removeButton}
                      >
                        <Icon name="trash" />
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
          </fieldset>

      <section className={`${card} animate-rise`}>
        <h2 className={`${cardTitle} mb-4`}>Resumen</h2>
        <p className="mb-3 text-sm text-muted">{form.containers.length} contenedor(es).</p>
        {totals.size === 0 ? (
          <p className="text-muted">Elige cliente y servicios para ver los totales.</p>
        ) : (
          [...totals].map(([currency, t]) => (
            <dl key={currency} className="mb-3 grid gap-4 sm:grid-cols-3">
              <div className="rounded-block bg-surface-2 p-4">
                <dt className="text-sm font-bold text-muted">Presupuesto para el proveedor</dt>
                <dd className="font-heading text-2xl font-extrabold">{money(t.cost, currency)}</dd>
              </div>
              <div className="rounded-block bg-surface-2 p-4">
                <dt className="text-sm font-bold text-muted">Ganancia</dt>
                <dd className="font-heading text-2xl font-extrabold">{ready ? money(t.price - t.cost, currency) : '—'}</dd>
              </div>
              <div className="rounded-block bg-tint-blue p-4">
                <dt className="text-sm font-bold text-primary-dark">Precio de venta ({currency === 2 ? 'USD' : 'MXN'})</dt>
                <dd className="font-heading text-2xl font-extrabold text-primary-dark">{money(t.price, currency)}</dd>
              </div>
            </dl>
          ))
        )}
      </section>

        </>
      )}

      {(error ?? prices?.error) && (
        <p role="alert" className="rounded-block bg-danger-tint px-5 py-3 text-sm font-bold text-danger-ink">
          {error ?? prices?.error}
        </p>
      )}

      {!readOnly && (
        <div className="flex flex-wrap items-center justify-end gap-3 px-2 pb-4">
          <Link to="/comercial/solicitudes" className={btnGhost}>
            Cancelar
          </Link>
          {section > 1 && (
            <button type="button" onClick={() => goBack(section - 1)} className={btnGhost}>
              Anterior
            </button>
          )}
          {section !== 2 && (
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? 'Guardando…' : 'Siguiente'}
            </button>
          )}
        </div>
      )}
    </form>
  )
}
