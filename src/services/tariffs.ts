import type { LabelContext } from '../catalogs/types'

/** Valores de los enums de la API. */
export const APPROVAL = { NotRequired: 1, Pending: 2, Approved: 3, Rejected: 4 } as const

export const APPROVAL_LABEL: Record<number, string> = {
  [APPROVAL.NotRequired]: 'Activa',
  [APPROVAL.Pending]: 'Por aprobar',
  [APPROVAL.Approved]: 'Aprobada',
  [APPROVAL.Rejected]: 'Rechazada',
}

export const OPERATION_TYPES = [
  { value: 1, label: 'Importación' },
  { value: 2, label: 'Exportación' },
]

export const PRICE_TIERS = [
  { value: 1, label: 'Bronce' },
  { value: 2, label: 'Plata' },
  { value: 3, label: 'Oro' },
]

export interface Tariff {
  id: number
  clientId: number
  commercialServiceId: number | null
  transportationServiceId: number | null
  containerTypeId: number | null
  operationType: number | null
  weightFrom: number | null
  weightTo: number | null
  priceTier: number | null
  cost: number
  marginPercent: number
  salePrice: number
  currency: number
  startDate: string
  endDate: string | null
  approvalStatus: number
  approvedBy: string | null
  approvedDate: string | null
  rejectionReason: string | null
  previousFeeId: number | null
  createdBy: string | null
  createdDate: string
}

export interface TariffCalculation {
  cost: number
  marginPercent: number
  salePrice: number
  currency: number
  minMargin: number
  requiresApproval: boolean
}

export const isUsable = (t: Tariff) =>
  t.approvalStatus === APPROVAL.NotRequired || t.approvalStatus === APPROVAL.Approved

export const isEditable = (t: Tariff) =>
  t.approvalStatus === APPROVAL.Pending || t.approvalStatus === APPROVAL.Rejected

/** Hoy (AAAA-MM-DD) en la zona del negocio. */
export const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date())

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Mismo día del mes siguiente (o el último día, si ese mes es más corto). */
export function addMonth(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month, Math.min(day, lastDay))).toISOString().slice(0, 10)
}

export type Validity = 'current' | 'future' | 'expired'

export function validity(t: Tariff, today = todayIso()): Validity {
  if (t.startDate > today) return 'future'
  return t.endDate !== null && t.endDate < today ? 'expired' : 'current'
}

export function tariffServices(t: Tariff, ctx: LabelContext): string {
  const names: string[] = []
  if (t.transportationServiceId !== null) names.push(ctx.label('servicios-transporte', t.transportationServiceId))
  if (t.commercialServiceId !== null) names.push(ctx.label('servicios-comerciales', t.commercialServiceId))
  return names.join(' + ')
}

export function weightRange(t: Tariff): string {
  const kg = (n: number) => `${n.toLocaleString('es-MX')} kg`
  if (t.weightFrom !== null && t.weightTo !== null) return `${kg(t.weightFrom)} a ${kg(t.weightTo)}`
  if (t.weightFrom !== null) return `Desde ${kg(t.weightFrom)}`
  return t.weightTo !== null ? `Hasta ${kg(t.weightTo)}` : 'Cualquiera'
}

export const optionName = (options: { value: number; label: string }[], value: number | null, empty: string) =>
  options.find((o) => o.value === value)?.label ?? empty
