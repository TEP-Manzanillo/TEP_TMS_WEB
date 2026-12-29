import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { btnAccent, btnGhost, card, cardTitle, fieldBase, fieldLabel } from '../components/ui'
import type { LabelContext, Row } from '../catalogs/types'
import { errorMessage, useApi } from '../services/api'
import { CURRENCIES, money, useLookups } from '../services/requests'
import { serviceOptions } from '../services/serviceLines'
import {
  APPROVAL,
  OPERATION_TYPES,
  PRICE_TIERS,
  addDays,
  addMonth,
  isEditable,
  isUsable,
  optionName,
  todayIso,
} from '../services/tariffs'
import type { Tariff, TariffCalculation } from '../services/tariffs'

export type EditorMode = 'create' | 'edit' | 'version'

/** Alta, edición (pendiente o rechazada) y nueva versión de una tarifa. */
export default function TariffEditor({ mode }: { mode: EditorMode }) {
  const { id } = useParams()
  const api = useApi()
  const { lookups, lookupError, ctx } = useLookups()
  const [tariff, setTariff] = useState<Tariff | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (mode === 'create') return
    let cancelled = false
    api<Tariff>(`/tarifas/${id}`)
      .then((result) => {
        if (!cancelled) setTariff(result)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [api, id, mode])

  const allowed = !tariff || (mode === 'edit' ? isEditable(tariff) : isUsable(tariff))
  const message =
    error ?? lookupError ?? (allowed ? null : 'Esta tarifa ya no admite ese cambio por su estatus actual.')

  if (message || !lookups || !ctx || (mode !== 'create' && !tariff)) {
    return (
      <div className={`${card} text-center`}>
        {message ? (
          <>
            <p role="alert" className="font-bold text-danger-ink">
              {message}
            </p>
            <Link to="/tarifas" className={`${btnGhost} mt-4`}>
              Volver
            </Link>
          </>
        ) : (
          <p className="font-semibold text-muted">Cargando…</p>
        )}
      </div>
    )
  }

  return <Form key={`${mode}-${id}`} mode={mode} tariff={tariff} lookups={lookups} ctx={ctx} />
}

const text = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value))
const num = (value: string) => (value === '' ? null : Number(value))

function initialForm(mode: EditorMode, tariff: Tariff | null, prefill: URLSearchParams) {
  let startDate = todayIso()
  if (tariff && mode === 'edit') startDate = tariff.startDate
  // Una versión inicia después de la anterior.
  if (tariff && mode === 'version' && startDate <= tariff.startDate) startDate = addDays(tariff.startDate, 1)

  return {
    clientId: tariff ? text(tariff.clientId) : (prefill.get('clientId') ?? ''),
    transportationServiceId: tariff ? text(tariff.transportationServiceId) : (prefill.get('transportationServiceId') ?? ''),
    commercialServiceId: tariff ? text(tariff.commercialServiceId) : (prefill.get('commercialServiceId') ?? ''),
    containerTypeId: text(tariff?.containerTypeId),
    operationType: text(tariff?.operationType),
    weightFrom: text(tariff?.weightFrom),
    weightTo: text(tariff?.weightTo),
    priceTier: text(tariff?.priceTier),
    /** null = todavía no se captura: se usa el margen por defecto. */
    marginPercent: tariff ? String(tariff.marginPercent) : (null as string | null),
    startDate,
    endDate: mode === 'edit' ? (tariff?.endDate ?? '') : addMonth(startDate),
  }
}

/** Vista previa que calcula el servidor (el front nunca calcula el precio). */
function useCalculation(body: {
  tariffId: number | null
  transportationServiceId: number | null
  commercialServiceId: number | null
  marginPercent: number | null
}) {
  const api = useApi()
  const key = JSON.stringify(body)
  const [result, setResult] = useState<{ key: string; data?: TariffCalculation; error?: string } | null>(null)

  useEffect(() => {
    const request = JSON.parse(key) as typeof body
    if (request.transportationServiceId === null && request.commercialServiceId === null) return
    let cancelled = false
    const timer = setTimeout(() => {
      api<TariffCalculation>('/tarifas/calcular', { method: 'POST', body: request })
        .then((data) => {
          if (!cancelled) setResult({ key, data })
        })
        .catch((e: unknown) => {
          if (!cancelled) setResult({ key, error: errorMessage(e) })
        })
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [api, key])

  return result?.key === key ? result : null
}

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

const input = `${fieldBase} min-h-11 rounded-full`

const TITLES: Record<EditorMode, string> = {
  create: 'Nueva tarifa',
  edit: 'Editar tarifa',
  version: 'Nueva versión',
}

function Form({
  mode,
  tariff,
  lookups,
  ctx,
}: {
  mode: EditorMode
  tariff: Tariff | null
  lookups: Record<string, Row[]>
  ctx: LabelContext
}) {
  const api = useApi()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // Si se llegó desde una solicitud, al guardar se regresa a ella.
  const requestId = params.get('solicitud')
  const [form, setForm] = useState(() => initialForm(mode, tariff, params))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const update = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }))
    setError(null)
  }

  // Una versión (o su edición) conserva cliente, servicios y condiciones.
  const locked = mode === 'version' || (mode === 'edit' && tariff?.previousFeeId !== null)

  const calculation = useCalculation({
    tariffId: mode === 'edit' ? (tariff?.id ?? null) : null,
    transportationServiceId: num(form.transportationServiceId),
    commercialServiceId: num(form.commercialServiceId),
    marginPercent: form.marginPercent === null ? null : num(form.marginPercent),
  })
  const calc = calculation?.data
  const margin = form.marginPercent ?? text(calc?.marginPercent)

  // El flete ya define su tipo de contenedor.
  const freight = lookups['servicios-transporte'].find((s) => s.id === Number(form.transportationServiceId))
  const containers = lookups['tipos-contenedor'].filter((c) =>
    freight ? c.id === freight.containerTypeId : c.isActive !== false,
  )

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!form.clientId) return setError('Elige el cliente.')
    if (!form.transportationServiceId && !form.commercialServiceId) return setError('Elige al menos un servicio.')
    if (!form.startDate) return setError('Captura el inicio de vigencia.')
    if (form.endDate && form.endDate < form.startDate)
      return setError('El fin de vigencia no puede ser anterior al inicio.')
    if (form.weightFrom && form.weightTo && Number(form.weightTo) < Number(form.weightFrom))
      return setError('El peso final no puede ser menor al inicial.')
    if (!calc) return setError(calculation?.error ?? 'Espera a que se calcule el precio.')

    const terms = {
      marginPercent: form.marginPercent === null ? null : num(form.marginPercent),
      priceTier: num(form.priceTier),
      startDate: form.startDate,
      endDate: form.endDate || null,
    }
    const full = {
      ...terms,
      clientId: Number(form.clientId),
      transportationServiceId: num(form.transportationServiceId),
      commercialServiceId: num(form.commercialServiceId),
      containerTypeId: num(form.containerTypeId),
      operationType: num(form.operationType),
      weightFrom: num(form.weightFrom),
      weightTo: num(form.weightTo),
      currency: calc.currency,
    }

    setSaving(true)
    try {
      const saved =
        mode === 'create'
          ? await api<Tariff>('/tarifas', { method: 'POST', body: full })
          : mode === 'edit'
            ? await api<Tariff>(`/tarifas/${tariff!.id}`, { method: 'PUT', body: full })
            : await api<Tariff>(`/tarifas/${tariff!.id}/version`, { method: 'POST', body: terms })
      if (requestId && saved.approvalStatus !== APPROVAL.Pending) return navigate(`/comercial/solicitudes/${requestId}`)
      navigate(`/tarifas/${saved.id}`, {
        state: {
          notice:
            saved.approvalStatus === APPROVAL.Pending
              ? 'Tarifa guardada; queda por aprobar.'
              : 'Tarifa guardada y activa.',
        },
      })
    } catch (e) {
      setError(errorMessage(e))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <header className="flex animate-rise flex-wrap items-end justify-between gap-4 px-2">
        <div>
          <p className="text-sm font-bold text-primary">Tarifas</p>
          <h1 className="font-heading text-3xl font-extrabold">{TITLES[mode]}</h1>
          <p className="text-muted">
            {mode === 'version'
              ? 'La versión anterior termina un día antes de que inicie la nueva.'
              : 'El costo y el precio de venta los calcula el sistema.'}
          </p>
        </div>
        <Link to={tariff ? `/tarifas/${tariff.id}` : '/tarifas'} className={btnGhost}>
          Volver
        </Link>
      </header>

      <section className={`${card} animate-rise`}>
        <h2 className={cardTitle}>Qué se cotiza</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Cliente" required>
            <select value={form.clientId} disabled={locked} onChange={(e) => update({ clientId: e.target.value })} className={input}>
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
          <Field label="Flete">
            <select
              value={form.transportationServiceId}
              disabled={locked}
              // El contenedor elegido puede no corresponder a la nueva ruta.
              onChange={(e) => update({ transportationServiceId: e.target.value, containerTypeId: '' })}
              className={input}
            >
              <option value="">Sin flete</option>
              {serviceOptions('transport', lookups, ctx).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Servicio comercial">
            <select
              value={form.commercialServiceId}
              disabled={locked}
              onChange={(e) => update({ commercialServiceId: e.target.value })}
              className={input}
            >
              <option value="">Sin servicio comercial</option>
              {serviceOptions('commercial', lookups, ctx).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tipo de contenedor">
            <select
              value={form.containerTypeId}
              disabled={locked}
              onChange={(e) => update({ containerTypeId: e.target.value })}
              className={input}
            >
              <option value="">Cualquiera</option>
              {containers.map((c) => (
                <option key={c.id} value={c.id}>
                  {ctx.label('tipos-contenedor', c.id)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tipo de operación">
            <select
              value={form.operationType}
              disabled={locked}
              onChange={(e) => update({ operationType: e.target.value })}
              className={input}
            >
              <option value="">Importación y exportación</option>
              {OPERATION_TYPES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Peso desde (kg)">
              <input type="number" min={0} value={form.weightFrom} disabled={locked} onChange={(e) => update({ weightFrom: e.target.value })} className={input} />
            </Field>
            <Field label="Peso hasta (kg)">
              <input type="number" min={0} value={form.weightTo} disabled={locked} onChange={(e) => update({ weightTo: e.target.value })} className={input} />
            </Field>
          </div>
        </div>
      </section>

      <section className={`${card} animate-rise`}>
        <h2 className={cardTitle}>Precio y vigencia</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Margen (%)">
            <input
              type="number"
              min={0}
              max={999.99}
              step="0.01"
              value={margin}
              placeholder="Por defecto"
              onChange={(e) => update({ marginPercent: e.target.value })}
              className={input}
            />
          </Field>
          <Field label="Nivel (informativo)">
            <select value={form.priceTier} onChange={(e) => update({ priceTier: e.target.value })} className={input}>
              <option value="">Sin nivel</option>
              {PRICE_TIERS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Inicio de vigencia" required>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) =>
                update({ startDate: e.target.value, ...(e.target.value && form.endDate && { endDate: addMonth(e.target.value) }) })
              }
              className={input}
            />
          </Field>
          <Field label="Fin de vigencia (vacío = sin fin)">
            <input type="date" value={form.endDate} onChange={(e) => update({ endDate: e.target.value })} className={input} />
          </Field>
        </div>

        <dl aria-live="polite" className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            ['Costo', calc ? money(calc.cost, calc.currency) : '—'],
            ['Precio de venta', calc ? money(calc.salePrice, calc.currency) : '—'],
            ['Moneda', calc ? optionName(CURRENCIES, calc.currency, '—') : '—'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-block bg-surface-2 px-4 py-3">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="font-heading text-xl font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>

        {calc?.requiresApproval && (
          <p role="status" className="mt-4 rounded-block bg-warn-tint px-5 py-3 font-bold text-warn-ink">
            Margen menor al mínimo ({calc.minMargin} %). Requerirá aprobación de Jeaninne.
          </p>
        )}
        {(error ?? calculation?.error) && (
          <p role="alert" className="mt-4 rounded-block bg-danger-tint px-5 py-3 font-bold text-danger-ink">
            {error ?? calculation?.error}
          </p>
        )}

        <div className="mt-6 flex justify-end">
          <button type="submit" disabled={saving} className={btnAccent}>
            {saving ? 'Guardando…' : 'Guardar tarifa'}
          </button>
        </div>
      </section>
    </form>
  )
}
