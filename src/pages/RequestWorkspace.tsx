import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import ReasonModal from '../components/ReasonModal'
import RequestExtras from '../components/requests/RequestExtras'
import { btnAccent, btnDanger, btnGhost, btnPrimary, card, cardTitle, fieldBase, fieldLabel } from '../components/ui'
import type { LabelContext, Row } from '../catalogs/types'
import { errorMessage, useApi } from '../services/api'
import {
  STATUS,
  STATUS_LABEL,
  CURRENCIES,
  STATUS_TONE,
  containerLabel,
  folio,
  formatAppointment,
  formatDateTime,
  money,
  serviceLabel,
  useLookups,
} from '../services/requests'
import type { OpsRequest } from '../services/requests'
import { LOG_TONE, LOG_TYPES, tripState } from '../services/sourcing'
import type { Quote, Trip } from '../services/sourcing'

interface WorkspaceData {
  request: OpsRequest
  quotes: Quote[]
  trips: Trip[]
  suppliers: Row[]
  units: Row[]
}

const TRIP_STATUSES: number[] = [STATUS.Assigned, STATUS.InTransit]
const SHOW_TRIPS: number[] = [STATUS.Assigned, STATUS.InTransit, STATUS.Delivered, STATUS.Closed, STATUS.Completed]
const LOG_STATUSES: number[] = [STATUS.Assigned, STATUS.InTransit, STATUS.Delivered]

function useWorkspace(id: number) {
  const api = useApi()
  const [data, setData] = useState<WorkspaceData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api<OpsRequest>(`/solicitudes/operaciones/${id}`),
      api<Quote[]>(`/solicitudes/${id}/cotizaciones`),
      api<Trip[]>(`/solicitudes/${id}/viajes`),
      api<Row[]>('/proveedores'),
      api<Row[]>('/unidades'),
    ])
      .then(([request, quotes, trips, suppliers, units]) => {
        if (cancelled) return
        setData({ request, quotes, trips, suppliers, units })
        setError(null)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [api, id, version])

  return { data, error, reload: () => setVersion((v) => v + 1) }
}

/** Pantalla de trabajo de Operaciones: cotizaciones, adjudicación y viajes de una solicitud. */
export default function RequestWorkspace() {
  const { id } = useParams()
  const requestId = Number(id)
  const { data, error, reload } = useWorkspace(requestId)
  const { ctx, lookupError } = useLookups()

  if (!data || !ctx) {
    const message = error ?? lookupError
    return (
      <div className={`${card} text-center`}>
        {message ? (
          <>
            <p role="alert" className="font-bold text-danger-ink">
              {message}
            </p>
            <Link to="/operaciones/solicitudes" className={`${btnGhost} mt-4`}>
              Volver a solicitudes
            </Link>
          </>
        ) : (
          <p className="font-semibold text-muted">Cargando solicitud…</p>
        )}
      </div>
    )
  }

  return <Workspace data={data} ctx={ctx} onReload={reload} />
}

function Workspace({ data, ctx, onReload }: { data: WorkspaceData; ctx: LabelContext; onReload: () => void }) {
  const api = useApi()
  const { request, quotes } = data
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [awarding, setAwarding] = useState<Quote | null>(null)

  /** Ejecuta una acción de la API, muestra su resultado y recarga la pantalla. */
  const act = async (action: () => Promise<unknown>, done: string): Promise<boolean> => {
    setBusy(true)
    setActionError(null)
    try {
      await action()
      setNotice(done)
      return true
    } catch (e) {
      setNotice(null)
      setActionError(errorMessage(e))
      return false
    } finally {
      setBusy(false)
      setAwarding(null)
      onReload()
    }
  }

  const award = (quote: Quote, reason?: string) =>
    act(
      () => api(`/solicitudes/${request.id}/adjudicar`, { method: 'POST', body: { quoteId: quote.id, reason: reason ?? null } }),
      `Solicitud adjudicada a ${quote.supplierName}.`,
    )

  const awarded = quotes.find((q) => q.isSelected)

  return (
    <div className="flex flex-col gap-4">
      <header className="flex animate-rise flex-wrap items-end justify-between gap-4 px-2">
        <div>
          <p className="text-sm font-bold text-primary">Operaciones</p>
          <h1 className="font-heading text-3xl font-extrabold">{folio(request.id)}</h1>
          <p className="text-muted">
            {request.clientName ?? '—'} · cita {formatAppointment(request.appointmentDate)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`inline-flex rounded-full px-4 py-2 font-bold ${STATUS_TONE[request.status]}`}>
            {STATUS_LABEL[request.status]}
          </span>
          <Link to="/operaciones/solicitudes" className={btnGhost}>
            Volver
          </Link>
        </div>
      </header>

      {notice && (
        <p role="status" className="rounded-full bg-ok-tint px-5 py-3 text-sm font-bold text-ok-ink">
          {notice}
        </p>
      )}
      {actionError && (
        <p role="alert" className="rounded-block bg-danger-tint px-5 py-3 text-sm font-bold text-danger-ink">
          {actionError}
        </p>
      )}

      <Summary request={request} ctx={ctx} />

      <QuotesSection
        data={data}
        awarded={awarded}
        busy={busy}
        act={act}
        onAward={(quote) =>
          quotes.some((q) => q.supplierId === quote.supplierId && q.differenceAmount > 0)
            ? setAwarding(quote)
            : void award(quote)
        }
      />

      {SHOW_TRIPS.includes(request.status) && <TripsSection data={data} ctx={ctx} busy={busy} act={act} />}

      <RequestExtras requestId={request.id} status={request.status} currency={request.budgets[0]?.currency ?? 1} containers={request.containers} freightIds={request.lines.flatMap((l) => l.transportationServiceId ?? [])} onChanged={onReload} />

      {awarding && (
        <ReasonModal
          title={`Adjudicar a ${awarding.supplierName}`}
          label="La cotización supera el presupuesto. Motivo"
          confirmLabel="Adjudicar"
          busy={busy}
          onCancel={() => setAwarding(null)}
          onConfirm={(reason) => void award(awarding, reason)}
        />
      )}
    </div>
  )
}

function Summary({ request, ctx }: { request: OpsRequest; ctx: LabelContext }) {
  return (
    <section className={`${card} animate-rise`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className={cardTitle}>Resumen</h2>
        <p className="font-bold">
          Presupuesto para el proveedor:{' '}
          <span className="font-heading text-xl font-extrabold text-primary">
            {request.budgets.map((b) => money(b.amount, b.currency)).join(' + ')}
          </span>
        </p>
      </div>
      <div className="overflow-x-auto rounded-block border border-line">
        <table className="w-full min-w-max text-left text-sm">
          <caption className="sr-only">Servicios de la solicitud</caption>
          <thead className="bg-surface-2 text-muted">
            <tr>
              {['Servicio', 'Cant.', 'Contenedores', 'Presupuesto unitario'].map((h) => (
                <th key={h} scope="col" className="px-3 py-2 font-extrabold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {request.lines.map((line) => (
              <tr key={line.id} className="border-t border-line">
                <td className="max-w-64 px-3 py-2">{serviceLabel(line, ctx)}</td>
                <td className="px-3 py-2">{line.quantity}</td>
                <td className="max-w-72 px-3 py-2">{line.containers.map((c) => containerLabel(c)).join(', ') || '—'}</td>
                <td className="px-3 py-2">{money(line.unitCost, line.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {request.notes && (
        <p className="mt-3 whitespace-pre-line text-sm">
          <span className="font-bold text-muted">Notas de Comercial: </span>
          {request.notes}
        </p>
      )}
    </section>
  )
}

type Act = (action: () => Promise<unknown>, done: string) => Promise<boolean>

const stars = (value: number | null) => (value === null ? '—' : value.toFixed(1))

function QuotesSection({
  data,
  awarded,
  busy,
  act,
  onAward,
}: {
  data: WorkspaceData
  awarded: Quote | undefined
  busy: boolean
  act: Act
  onAward: (quote: Quote) => void
}) {
  const api = useApi()
  const { request, quotes, trips, suppliers } = data
  const sourcing = request.status === STATUS.Sourcing
  const [supplierId, setSupplierId] = useState('')
  const [chosenCurrency, setCurrency] = useState(String(request.budgets[0]?.currency ?? 1))
  // Se cotiza en la moneda que cobra el proveedor; si no es la de la solicitud, la API convierte.
  const supplier = suppliers.find((s) => String(s.id) === supplierId)
  const currencies = CURRENCIES.filter((c) => !supplier || (c.value === 2 ? supplier.chargesInUsd : supplier.chargesInMxn))
  const currency = currencies.some((c) => String(c.value) === chosenCurrency)
    ? chosenCurrency
    : String(currencies[0]?.value ?? chosenCurrency)
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const value = Number(amount)
    if (!supplierId) return setError('Selecciona el proveedor.')
    if (!Number.isFinite(value) || value <= 0) return setError('El monto debe ser mayor a cero.')
    setError(null)
    const ok = await act(
      () =>
        api(`/solicitudes/${request.id}/cotizaciones`, {
          method: 'POST',
          body: { supplierId: Number(supplierId), currency: Number(currency), amount: value, notes: notes.trim() || null },
        }),
      'Cotización registrada.',
    )
    if (ok) {
      setSupplierId('')
      setAmount('')
      setNotes('')
    }
  }

  const unaward = () =>
    act(() => api(`/solicitudes/${request.id}/adjudicacion`, { method: 'DELETE' }), 'Se quitó la adjudicación.')

  return (
    <section className={`${card} animate-rise`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className={cardTitle}>Cotizaciones</h2>
        {request.status === STATUS.Assigned && trips.length === 0 && (
          <button type="button" disabled={busy} onClick={() => void unaward()} className={btnGhost}>
            Quitar adjudicación
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-block border border-line">
        <table className="w-full min-w-max text-left text-sm">
          <caption className="sr-only">Cotizaciones de proveedores</caption>
          <thead className="bg-surface-2 text-muted">
            <tr>
              {['Proveedor', 'Monto', 'Contra presupuesto', 'Calidad', 'Precio', 'Productividad', 'Notas'].map((h) => (
                <th key={h} scope="col" className="px-3 py-2 font-extrabold">
                  {h}
                </th>
              ))}
              <th scope="col" className="px-3 py-2 text-right font-extrabold">
                Acción
              </th>
            </tr>
          </thead>
          <tbody>
            {quotes.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-muted">
                  Aún no hay cotizaciones.
                </td>
              </tr>
            ) : (
              quotes.map((q) => (
                <tr key={q.id} className={`border-t border-line ${q.isSelected ? 'bg-ok-tint' : ''}`}>
                  <td className="max-w-56 px-3 py-2 font-bold">{q.supplierName}</td>
                  <td className="px-3 py-2 font-bold">{money(q.amount, q.currency)}</td>
                  <td className={`px-3 py-2 font-bold ${q.differenceAmount > 0 ? 'text-danger-ink' : 'text-ok-ink'}`}>
                    {q.differenceAmount > 0 ? '+' : ''}
                    {money(q.differenceAmount, q.currency)} ({q.differencePercent}%)
                    {q.exchangeRate !== null && (
                      <span className="block font-normal text-muted">T.C. {q.exchangeRate.toFixed(4)}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {stars(q.qualityAverage)}
                    {q.evaluationCount > 0 && <span className="text-muted"> ({q.evaluationCount})</span>}
                  </td>
                  <td className="px-3 py-2">{stars(q.priceAverage)}</td>
                  <td className="px-3 py-2">{stars(q.productivityAverage)}</td>
                  <td className="max-w-56 px-3 py-2">
                    {q.notes ?? '—'}
                    {q.overBudgetReason && <span className="block text-muted">Motivo: {q.overBudgetReason}</span>}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {q.isSelected ? (
                      <span className="inline-flex rounded-full bg-ok px-3 py-1 font-bold text-white">Adjudicada</span>
                    ) : (
                      sourcing && (
                        <button type="button" disabled={busy} onClick={() => onAward(q)} className={`${btnAccent} !px-5`}>
                          Adjudicar
                        </button>
                      )
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-muted">
        Calidad, precio y productividad son el promedio de las evaluaciones del proveedor (1 a 5); entre paréntesis, cuántas hay.
      </p>

      {sourcing && (
        <form onSubmit={handleSubmit} noValidate className="mt-5 grid gap-4 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <label htmlFor="quote-supplier" className={fieldLabel}>
              Proveedor <span className="text-danger">*</span>
            </label>
            <select
              id="quote-supplier"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className={`${fieldBase} min-h-11 rounded-full`}
            >
              <option value="">Selecciona…</option>
              {suppliers
                .filter((s) => s.isActive !== false)
                .map((s) => ({ id: s.id, name: String(s.legalName ?? `#${s.id}`) }))
                .sort((a, b) => a.name.localeCompare(b.name, 'es'))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="quote-amount" className={fieldLabel}>
              Monto total <span className="text-danger">*</span>
            </label>
            <select
                aria-label="Moneda de la cotización"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className={`${fieldBase} mb-2 min-h-11 rounded-full`}
              >
                {currencies.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            <input
              id="quote-amount"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${fieldBase} min-h-11 rounded-full`}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="quote-notes" className={fieldLabel}>
              Notas
            </label>
            <input
              id="quote-notes"
              type="text"
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={`${fieldBase} min-h-11 rounded-full`}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-6">
            <p role={error ? 'alert' : undefined} className="text-sm font-semibold text-danger-ink">
              {error}
            </p>
            <button type="submit" disabled={busy} className={btnPrimary}>
              Registrar cotización
            </button>
          </div>
          <p className="text-sm text-muted sm:col-span-6">
            Si el proveedor ya cotizó, el nuevo monto reemplaza al anterior.
          </p>
        </form>
      )}
      {awarded && !sourcing && (
        <p className="mt-4 text-sm font-bold">
          Costo acordado con {awarded.supplierName}:{' '}
          {quotes.filter((q) => q.isSelected).map((q) => money(q.amount, q.currency)).join(' + ')}
        </p>
      )}
    </section>
  )
}

function TripsSection({ data, ctx, busy, act }: { data: WorkspaceData; ctx: LabelContext; busy: boolean; act: Act }) {
  const api = useApi()
  const { request, quotes, trips, units } = data
  const supplierId = quotes.find((q) => q.isSelected)?.supplierId
  const canEdit = TRIP_STATUSES.includes(request.status)

  const used = new Set(trips.flatMap((t) => t.containers.map((c) => c.id)))
  // Un tramo por contenedor y flete.
  const pending = request.lines
    .filter((l) => l.transportationServiceId !== null)
    .flatMap((l) =>
      l.containers.map((c) => ({
        id: c.id,
        label: `${containerLabel(c)} · ${ctx.label('servicios-transporte', l.transportationServiceId)}`,
      })),
    )
    .filter((c) => !used.has(c.id))

  const post = (path: string, done: string) => act(() => api(`/solicitudes/${request.id}/viajes${path}`, { method: 'POST' }), done)

  return (
    <section className={`${card} animate-rise`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className={cardTitle}>Viajes</h2>
        <p className="text-sm font-bold text-muted">
          {pending.length === 0
            ? 'Todos los contenedores tienen viaje.'
            : `${pending.length} tramo(s) sin viaje: ${pending.map((c) => c.label).join(', ')}`}
        </p>
      </div>

      {trips.length === 0 ? (
        <p className="rounded-block bg-surface-2 px-5 py-6 text-center text-muted">Aún no hay viajes.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {trips.map((trip) => {
            const state = tripState(trip)
            return (
              <li key={trip.id} className="rounded-block border border-line p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-heading text-lg font-extrabold">
                      Viaje {trip.number} · {trip.unitPlates}
                    </h3>
                    <p className="text-sm text-muted">
                      Operador: {trip.driverName} · {trip.planas} plana(s)
                    </p>
                  </div>
                  <span className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ${state.tone}`}>{state.label}</span>
                </div>
                <p className="mt-2 text-sm">
                  <span className="font-bold text-muted">Contenedores: </span>
                  {[...new Set(trip.containers.map((c) => containerLabel(c)))].join(', ')}
                </p>
                <p className="text-sm text-muted">
                  Inicio: {formatDateTime(trip.startedDate)} · Fin: {formatDateTime(trip.endedDate)}
                </p>

                {canEdit && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {!trip.startedDate && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void post(`/${trip.id}/iniciar`, `Viaje ${trip.number} iniciado.`)}
                          className={`${btnAccent} !px-5`}
                        >
                          Iniciar viaje
                        </button>
                        {trip.logs.length === 0 && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void act(
                                () => api(`/solicitudes/${request.id}/viajes/${trip.id}`, { method: 'DELETE' }),
                                `Viaje ${trip.number} eliminado.`,
                              )
                            }
                            className={`${btnGhost} !px-5 !text-danger`}
                          >
                            Quitar viaje
                          </button>
                        )}
                      </>
                    )}
                    {trip.startedDate && !trip.endedDate && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void post(`/${trip.id}/finalizar`, `Viaje ${trip.number} finalizado.`)}
                        className={`${btnDanger} !px-5`}
                      >
                        Finalizar viaje
                      </button>
                    )}
                  </div>
                )}

                <TripLogBlock
                  requestId={request.id}
                  trip={trip}
                  canAdd={LOG_STATUSES.includes(request.status)}
                  busy={busy}
                  act={act}
                />
              </li>
            )
          })}
        </ul>
      )}

      {canEdit && pending.length > 0 && supplierId !== undefined && (
        <NewTripForm
          key={`${trips.length}-${pending.length}`}
          requestId={request.id}
          supplierId={supplierId}
          units={units}
          pending={pending}
          busy={busy}
          act={act}
        />
      )}
    </section>
  )
}

function TripLogBlock({
  requestId,
  trip,
  canAdd,
  busy,
  act,
}: {
  requestId: number
  trip: Trip
  canAdd: boolean
  busy: boolean
  act: Act
}) {
  const api = useApi()
  const [type, setType] = useState('1')
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!message.trim()) return setError('Escribe el mensaje.')
    setError(null)
    const ok = await act(
      () =>
        api(`/solicitudes/${requestId}/viajes/${trip.id}/bitacora`, {
          method: 'POST',
          body: { type: Number(type), message: message.trim() },
        }),
      'Entrada agregada a la bitácora.',
    )
    if (ok) setMessage('')
  }

  return (
    <div className="mt-4 border-t border-line pt-3">
      <h4 className="mb-2 text-sm font-extrabold">Bitácora</h4>
      {trip.logs.length === 0 ? (
        <p className="text-sm text-muted">Sin entradas.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {trip.logs.map((log) => (
            <li key={log.id} className="flex flex-wrap items-start gap-2 text-sm">
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${LOG_TONE[log.type]}`}>
                {LOG_TYPES.find((t) => t.value === log.type)?.label}
              </span>
              <span className="min-w-0 flex-1 whitespace-pre-line">{log.message}</span>
              <span className="text-muted">
                {log.createdBy} · {formatDateTime(log.createdDate)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {canAdd && (
      <form onSubmit={handleSubmit} noValidate className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={`log-type-${trip.id}`} className={fieldLabel}>
            Tipo
          </label>
          <select
            id={`log-type-${trip.id}`}
            value={type}
            onChange={(e) => setType(e.target.value)}
            className={`${fieldBase} min-h-11 rounded-full`}
          >
            {LOG_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-56 flex-1">
          <label htmlFor={`log-message-${trip.id}`} className={fieldLabel}>
            Nueva entrada
          </label>
          <input
            id={`log-message-${trip.id}`}
            type="text"
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={`${fieldBase} min-h-11 rounded-full`}
          />
        </div>
        <button type="submit" disabled={busy} className={btnGhost}>
          Agregar
        </button>
        {error && (
          <p role="alert" className="w-full text-sm font-semibold text-danger-ink">
            {error}
          </p>
        )}
      </form>
      )}
    </div>
  )
}

function NewTripForm({
  requestId,
  supplierId,
  units,
  pending,
  busy,
  act,
}: {
  requestId: number
  supplierId: number
  units: Row[]
  pending: { id: number; label: string }[]
  busy: boolean
  act: Act
}) {
  const api = useApi()
  const [unitId, setUnitId] = useState('')
  const [driverName, setDriverName] = useState('')
  const [planas, setPlanas] = useState('1')
  const [selected, setSelected] = useState<number[]>([])
  const [error, setError] = useState<string | null>(null)

  const ownUnits = units.filter((u) => u.supplierId === supplierId && u.isActive !== false)

  const toggle = (id: number) =>
    setSelected((current) => (current.includes(id) ? current.filter((c) => c !== id) : [...current, id]))

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!unitId) return setError('Selecciona la unidad.')
    if (!driverName.trim()) return setError('Escribe el nombre del operador.')
    if (selected.length === 0) return setError('Selecciona al menos un contenedor.')
    setError(null)
    await act(
      () =>
        api(`/solicitudes/${requestId}/viajes`, {
          method: 'POST',
          body: { unitId: Number(unitId), driverName: driverName.trim(), planas: Number(planas), containerIds: selected },
        }),
      'Viaje creado.',
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-5 rounded-block bg-surface-2 p-4">
      <h3 className="mb-3 font-heading text-lg font-extrabold">Nuevo viaje</h3>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="trip-planas" className={fieldLabel}>
            Planas <span className="text-danger">*</span>
          </label>
          <select id="trip-planas" value={planas} onChange={(e) => setPlanas(e.target.value)} className={`${fieldBase} min-h-11 rounded-full`}>
            <option value="1">1 plana</option>
            <option value="2">2 planas</option>
          </select>
        </div>
        <div>
          <label htmlFor="trip-unit" className={fieldLabel}>
            Unidad <span className="text-danger">*</span>
          </label>
          <select
            id="trip-unit"
            value={unitId}
            onChange={(e) => setUnitId(e.target.value)}
            className={`${fieldBase} min-h-11 rounded-full`}
          >
            <option value="">Selecciona…</option>
            {ownUnits.map((u) => (
              <option key={u.id} value={u.id}>
                {String(u.plates)} · {String(u.brand ?? '')} {String(u.model ?? '')}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="trip-driver" className={fieldLabel}>
            Operador <span className="text-danger">*</span>
          </label>
          <input
            id="trip-driver"
            type="text"
            maxLength={150}
            value={driverName}
            onChange={(e) => setDriverName(e.target.value)}
            className={`${fieldBase} min-h-11 rounded-full`}
          />
        </div>
      </div>
      {ownUnits.length === 0 && (
        <p className="mt-2 text-sm font-semibold text-warn-ink">
          El proveedor adjudicado necesita al menos una unidad activa en el catálogo.
        </p>
      )}

      <fieldset className="mt-4">
        <legend className={fieldLabel}>Contenedores de este viaje (cada plana: uno de 40' o dos de 20')</legend>
        <div className="flex flex-wrap gap-2">
          {pending.map((c) => (
            <label
              key={c.id}
              className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 font-bold transition ${
                selected.includes(c.id) ? 'border-primary bg-tint-blue text-primary-dark' : 'border-line bg-surface'
              }`}
            >
              <input
                type="checkbox"
                checked={selected.includes(c.id)}
                onChange={() => toggle(c.id)}
                className="size-4 accent-primary"
              />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p role={error ? 'alert' : undefined} className="text-sm font-semibold text-danger-ink">
          {error}
        </p>
        <button type="submit" disabled={busy} className={btnPrimary}>
          Crear viaje
        </button>
      </div>
    </form>
  )
}
