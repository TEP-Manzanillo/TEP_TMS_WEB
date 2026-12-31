import { useEffect, useState } from 'react'
import { errorMessage, useApi } from './api'
import { makeLabelContext } from '../catalogs/logic'
import type { LabelContext, Row } from '../catalogs/types'

/** Estados de la solicitud (mismos valores que el enum de la API). */
export const STATUS = {
  Draft: 1,
  Sent: 3,
  Sourcing: 4,
  Assigned: 5,
  InTransit: 6,
  Delivered: 7,
  Closed: 8,
  Completed: 9,
  Rejected: 10,
  Cancelled: 11,
} as const

export const STATUS_LABEL: Record<number, string> = {
  [STATUS.Draft]: 'Borrador',
  [STATUS.Sent]: 'Enviada',
  [STATUS.Sourcing]: 'Buscando proveedor',
  [STATUS.Assigned]: 'Proveedor asignado',
  [STATUS.InTransit]: 'En tránsito',
  [STATUS.Delivered]: 'Entregada',
  [STATUS.Closed]: 'Cerrada',
  [STATUS.Completed]: 'Completada',
  [STATUS.Rejected]: 'Rechazada',
  [STATUS.Cancelled]: 'Cancelada',
}

export const STATUS_TONE: Record<number, string> = {
  [STATUS.Draft]: 'bg-surface-2 text-muted',
  [STATUS.Sent]: 'bg-tint-blue text-primary-dark',
  [STATUS.Sourcing]: 'bg-tint-purple text-ink',
  [STATUS.Assigned]: 'bg-tint-purple text-ink',
  [STATUS.InTransit]: 'bg-warn-tint text-warn-ink',
  [STATUS.Delivered]: 'bg-ok-tint text-ok-ink',
  [STATUS.Closed]: 'bg-ok-tint text-ok-ink',
  [STATUS.Completed]: 'bg-ok-tint text-ok-ink',
  [STATUS.Rejected]: 'bg-danger-tint text-danger-ink',
  [STATUS.Cancelled]: 'bg-surface-2 text-muted',
}

export const CURRENCIES = [
  { value: 1, label: 'MXN' },
  { value: 2, label: 'USD' },
]

export interface RequestContainer {
  id: number
  number: string | null
  containerTypeId: number | null
  weightKg: number | null
  cargoTypeId: number | null
  isLooseCargo: boolean
  lengthM: number | null
  widthM: number | null
  heightM: number | null
}

/** Contenedor asignado a un servicio; en un flete, `id` es el tramo que se sube a un viaje. */
export interface LineContainer {
  id: number
  containerId: number
  number: string | null
  isLooseCargo: boolean
}

export interface RequestLine {
  id: number
  transportationServiceId: number | null
  commercialServiceId: number | null
  quantity: number
  unitCost: number
  currency: number
  containers: LineContainer[]
  notes: string | null
}

/** Servicio como lo ve Comercial: con la tarifa y el precio pactado. */
export interface PricedLine extends RequestLine {
  containerIndexes: number[]
  clientFeeId: number | null
  unitPrice: number
  marginPercent: number
  lineTotal: number
}

interface RequestHeader {
  id: number
  clientId: number
  operationType: number
  appointmentDate: string | null
  booking: string | null
  billOfLading: string | null
  customsDeclaration: string | null
  notes: string | null
  containers: RequestContainer[]
  status: number
  requestedBy: string | null
  sentDate: string | null
  operationsNotes: string | null
}

/** Solicitud tal como la ve Comercial (incluye margen y precio de venta). */
export interface CommercialRequest extends RequestHeader {
  deliveryAddressId: number | null
  lines: PricedLine[]
  totals: { currency: number; cost: number; price: number }[]
  isActive: boolean
}

/** Solicitud tal como la ve Operaciones: presupuesto para el proveedor, nunca margen ni precio de venta. */
export interface OpsRequest extends RequestHeader {
  clientName: string | null
  deliveryAddress: string | null
  contact: string | null
  lines: RequestLine[]
  budgets: { currency: number; amount: number }[]
}

/** Solicitud cerrada como la ve Finanzas: precio de venta, sin costo ni margen. */
export interface FinanceRequest {
  id: number
  clientId: number
  clientName: string | null
  legalName: string | null
  rfc: string | null
  contact: string | null
  operationType: number
  appointmentDate: string | null
  deliveryAddress: string | null
  booking: string | null
  billOfLading: string | null
  customsDeclaration: string | null
  notes: string | null
  requestedBy: string | null
  containers: { id: number; number: string | null; type: string | null; isLooseCargo: boolean; weightKg: number | null }[]
  lines: {
    id: number
    service: string
    quantity: number
    unitPrice: number
    currency: number
    lineTotal: number
    containers: LineContainer[]
  }[]
  /** A facturar por moneda: servicios más cargos adicionales. */
  totals: { currency: number; amount: number }[]
}

export const folio = (id: number) => `SOL-${String(id).padStart(4, '0')}`

export function money(value: number, currency: number): string {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: currency === 2 ? 'USD' : 'MXN' }).format(value)
}

export const formatDate = (iso: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—')

export function serviceLabel(
  line: { transportationServiceId: number | null; commercialServiceId: number | null },
  ctx: LabelContext,
): string {
  const names: string[] = []
  if (line.transportationServiceId !== null) names.push(ctx.label('servicios-transporte', line.transportationServiceId))
  if (line.commercialServiceId !== null) names.push(ctx.label('servicios-comerciales', line.commercialServiceId))
  return names.join(' + ')
}

export const containerLabel = (c: { number: string | null; isLooseCargo: boolean }) =>
  c.number ?? (c.isLooseCargo ? 'Carga suelta' : 'Sin número')

/** La cita es hora local: se muestra tal cual, sin convertir zonas. */
export const formatAppointment = (iso: string | null) =>
  iso ? `${formatDate(iso)} ${iso.slice(11, 16)}` : '—'

/** Catálogos que se necesitan para mostrar clientes y servicios de una solicitud. */
export const LOOKUP_KEYS = ['clientes', 'servicios-transporte', 'servicios-comerciales', 'lugares', 'tipos-contenedor', 'tipos-carga']

export function useLookups() {
  const api = useApi()
  const [data, setData] = useState<Record<string, Row[]> | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all(LOOKUP_KEYS.map((key) => api<Row[]>(`/${key}`)))
      .then((results) => {
        if (!cancelled) setData(Object.fromEntries(LOOKUP_KEYS.map((key, i) => [key, results[i]])))
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [api])

  return { lookups: data, lookupError: error, ctx: data ? makeLabelContext(data) : null }
}

/** Lista de solicitudes de la API; con refreshMs se vuelve a consultar sola. */
export function useRequestList<T>(path: string, refreshMs?: number) {
  const api = useApi()
  const [rows, setRows] = useState<T[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false

    const load = (silent = false) =>
      api<T[]>(path, { silent })
        .then((result) => {
          if (cancelled) return
          setRows(result)
          setError(null)
        })
        .catch((e: unknown) => {
          if (!cancelled) setError(errorMessage(e))
        })

    void load()
    const timer = refreshMs ? setInterval(() => void load(true), refreshMs) : undefined
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [api, path, refreshMs, version])

  return { rows, error, reload: () => setVersion((v) => v + 1) }
}

const POLL_MS = 30_000

/** Número de solicitudes enviadas que Operaciones aún no atiende (se actualiza solo). */
export function useNewRequestsCount(enabled: boolean): number {
  const api = useApi()
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false

    const load = () =>
      api<OpsRequest[]>('/solicitudes/operaciones', { silent: true })
        .then((rows) => {
          if (!cancelled) setCount(rows.filter((r) => r.status === STATUS.Sent).length)
        })
        .catch(() => {
          // El aviso es secundario: si la API no responde, se conserva el último valor.
        })

    void load()
    const timer = setInterval(() => void load(), POLL_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [api, enabled])

  return count
}

/** Fecha y hora local; la API manda UTC sin zona, por eso se le agrega la Z. */
export function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`)
  return date.toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })
}
